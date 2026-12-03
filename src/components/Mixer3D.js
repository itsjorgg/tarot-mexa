import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { COLORES_MEXA, ASSETS } from '../config/assets.js';

export class Mixer3D {
  constructor() {
    this.group = new THREE.Group();
    this.group.position.set(0, -0.22, 0);

    this.interactivos = [];
    this.knobs = {};
    this.jogWheels = [];
    this.slotGLB = new THREE.Group();
    this.group.add(this.slotGLB);

    this._construirMixerProcedural();

    if (ASSETS.modeloMixerGLB) {
      this.cargarModeloGLB(ASSETS.modeloMixerGLB);
    }
  }

  _construirMixerProcedural() {
    this.proceduralGroup = new THREE.Group();
    this.group.add(this.proceduralGroup);

    const chasis = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 2.75, 0.52),
      new THREE.MeshStandardMaterial({
        color: 0x0d0917,
        metalness: 0.82,
        roughness: 0.25
      })
    );
    this.proceduralGroup.add(chasis);

    // Tiras neón superior e inferior
    const matRosa = new THREE.MeshStandardMaterial({
      color: COLORES_MEXA.rosa,
      emissive: COLORES_MEXA.rosa,
      emissiveIntensity: 1.6
    });
    const tiraSup = new THREE.Mesh(new THREE.BoxGeometry(4.54, 0.06, 0.56), matRosa);
    tiraSup.position.y = 1.38;
    const tiraInf = new THREE.Mesh(new THREE.BoxGeometry(4.54, 0.06, 0.56), matRosa);
    tiraInf.position.y = -1.38;
    this.proceduralGroup.add(tiraSup, tiraInf);

    // Pantalla de visuales sincronizados (Shader GLSL)
    this.uniformsVisual = {
      uTime: { value: 0 },
      uBass: { value: 0 },
      uHigh: { value: 0 },
      uDistortion: { value: 0 }
    };

    const shaderVisual = new THREE.ShaderMaterial({
      uniforms: this.uniformsVisual,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uHigh;
        uniform float uDistortion;
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv * 2.0 - 1.0;
          float onda = sin(uv.x * (8.0 + uDistortion * 0.25) + uTime * 6.5) * (0.24 + uBass * 0.65);
          onda += cos(uv.x * 18.0 - uTime * 9.0) * (0.08 + uHigh * 0.35);
          float trazo = smoothstep(0.085, 0.0, abs(uv.y - onda));

          vec3 fondo = vec3(0.03, 0.01, 0.07);
          vec3 rosa = vec3(1.0, 0.16, 0.61);
          vec3 verde = vec3(0.22, 1.0, 0.08);
          vec3 azul = vec3(0.0, 0.94, 1.0);

          vec3 colorOnda = mix(verde, rosa, vUv.x + uBass * 0.45);
          colorOnda = mix(colorOnda, azul, trazo * 0.5);

          float grid = step(0.95, fract(vUv.x * 16.0)) + step(0.92, fract(vUv.y * 6.0));
          vec3 finalCol = fondo + grid * vec3(0.07, 0.16, 0.22) + trazo * colorOnda * 1.9;
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `
    });

    const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 0.72), shaderVisual);
    pantalla.position.set(0, 0.84, 0.28);
    this.proceduralGroup.add(pantalla);

    // Platos giratorios DJ
    [-1.44, 1.44].forEach((xPos, idx) => {
      const platoGroup = new THREE.Group();
      platoGroup.position.set(xPos, -0.32, 0.29);

      const disco = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.72, 0.12, 36),
        new THREE.MeshStandardMaterial({ color: 0x171724, metalness: 0.9, roughness: 0.2 })
      );
      disco.rotation.x = Math.PI / 2;

      const colorAro = idx === 0 ? COLORES_MEXA.rosa : COLORES_MEXA.azul;
      const aro = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.032, 12, 36),
        new THREE.MeshStandardMaterial({
          color: colorAro,
          emissive: colorAro,
          emissiveIntensity: 1.8
        })
      );
      aro.position.z = 0.06;

      const aguja = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.45, 0.04),
        new THREE.MeshStandardMaterial({
          color: COLORES_MEXA.verde,
          emissive: COLORES_MEXA.verde,
          emissiveIntensity: 1.8
        })
      );
      aguja.position.set(0, 0.25, 0.07);

      platoGroup.add(disco, aro, aguja);
      this.proceduralGroup.add(platoGroup);
      this.jogWheels.push(platoGroup);
    });

    // 6 Knobs interactivos
    const listaKnobs = [
      { id: 'speed', x: -0.38, y: 0.14, color: COLORES_MEXA.verde },
      { id: 'distortion', x: 0.38, y: 0.14, color: COLORES_MEXA.rosa },
      { id: 'echo', x: -0.38, y: -0.32, color: COLORES_MEXA.azul },
      { id: 'wah', x: 0.38, y: -0.32, color: COLORES_MEXA.verde },
      { id: 'tremolo', x: -0.38, y: -0.78, color: COLORES_MEXA.rosa },
      { id: 'pan', x: 0.38, y: -0.78, color: COLORES_MEXA.azul }
    ];

    listaKnobs.forEach((cfg) => {
      const knobGroup = new THREE.Group();
      knobGroup.position.set(cfg.x, cfg.y, 0.31);

      const perilla = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.17, 0.18, 24),
        new THREE.MeshStandardMaterial({ color: 0x241c38, metalness: 0.72, roughness: 0.25 })
      );
      perilla.rotation.x = Math.PI / 2;
      perilla.userData = { tipo: 'knob', fx: cfg.id };

      const indicador = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.13, 0.04),
        new THREE.MeshStandardMaterial({
          color: cfg.color,
          emissive: cfg.color,
          emissiveIntensity: 2.0
        })
      );
      indicador.position.set(0, 0.06, 0.09);

      knobGroup.add(perilla, indicador);
      this.proceduralGroup.add(knobGroup);
      this.interactivos.push(perilla);
      this.knobs[cfg.id] = knobGroup;
    });

    // Botón 3D Play / Pause
    this.botonPlay3D = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.24, 0.14),
      new THREE.MeshStandardMaterial({
        color: COLORES_MEXA.verde,
        emissive: COLORES_MEXA.verde,
        emissiveIntensity: 1.6
      })
    );
    this.botonPlay3D.position.set(0, -1.12, 0.29);
    this.botonPlay3D.userData = { tipo: 'play' };
    this.proceduralGroup.add(this.botonPlay3D);
    this.interactivos.push(this.botonPlay3D);
  }

  cargarModeloGLB(url) {
    const loader = new GLTFLoader();
    loader.load(url, (gltf) => {
      this.proceduralGroup.visible = false;
      this.slotGLB.add(gltf.scene);
    });
  }

  actualizarKnobVisual(fx, valorNormalizado) {
    const knob = this.knobs[fx];
    if (!knob) return;
    knob.rotation.z = THREE.MathUtils.lerp(2.35, -2.35, valorNormalizado);
  }

  // Feedback de hover: agranda el knob (o el botón play) bajo el mouse
  resaltar(id) {
    Object.entries(this.knobs).forEach(([fx, g]) => g.scale.setScalar(fx === id ? 1.25 : 1));
    this.botonPlay3D.scale.setScalar(id === 'play' ? 1.15 : 1);
  }

  actualizar(tiempo, delta, niveles, speed, distortion, reproduciendo) {
    if (reproduciendo) {
      this.jogWheels.forEach((wheel, idx) => {
        wheel.rotation.z += delta * 2.3 * speed * (idx === 0 ? -1 : 1);
      });
    }

    this.uniformsVisual.uTime.value = tiempo;
    this.uniformsVisual.uBass.value = niveles.bass;
    this.uniformsVisual.uHigh.value = niveles.high;
    this.uniformsVisual.uDistortion.value = distortion;

    this.botonPlay3D.material.emissiveIntensity = reproduciendo
      ? 1.5 + niveles.bass * 1.9
      : 0.7;
  }
}
