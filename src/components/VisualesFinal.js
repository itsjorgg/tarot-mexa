import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { COLORES_MEXA, ASSETS } from '../config/assets.js';

// Fase final: esferas, cubos, icosaedros y toros 

// bocinas .glb y partículas instanciadas,  al ritmo del audio.
export class VisualesFinal {
  constructor(renderer, z, calidad) {
    this.group = new THREE.Group();
    this.group.position.z = z;
    this.items = [];
    this.o = new THREE.Object3D();

    // Entorno con paneles de colores para que el cromo refleje rosa / verde / azul
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x050354);
    [[COLORES_MEXA.rosa, -7, 3, 0], [COLORES_MEXA.azul, 7, 3, 0], [COLORES_MEXA.verde, 0, -7, 0], [0xffffff, 0, 7, 5]].forEach(([c, x, y, zz]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), side: THREE.DoubleSide }));
      m.position.set(x, y, zz);
      m.lookAt(0, 0, 0);
      env.add(m);
    });
    this.envMap = new THREE.PMREMGenerator(renderer).fromScene(env, 0.03).texture;

    const cromo = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.08, envMap: this.envMap, envMapIntensity: 1.1 });
    const colores = [COLORES_MEXA.rosa, COLORES_MEXA.verde, COLORES_MEXA.azul];
    const neones = colores.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.0 }));
    const alambres = colores.map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.1), wireframe: true }));
    const geos = [
      new THREE.SphereGeometry(0.55, 32, 24),
      new THREE.BoxGeometry(0.9, 0.9, 0.9),
      new THREE.IcosahedronGeometry(0.6, 0),
      new THREE.TorusGeometry(0.5, 0.18, 16, 32)
    ];
    const hash = (i) => {
      const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };

    for (let i = 0; i < calidad.objetos; i++) {
      const geo = geos[i % geos.length];
      const esCromo = i % 2 === 0;
      const malla = new THREE.Mesh(geo, esCromo ? cromo : neones[i % 3]);
      if (esCromo) {
        const jaula = new THREE.Mesh(geo, alambres[i % 3]);
        jaula.scale.setScalar(1.14);
        malla.add(jaula);
      }
      malla.position.set((hash(i) - 0.5) * 13, (hash(i + 9) - 0.5) * 6.4, 3 - hash(i + 5) * 14);
      this.group.add(malla);
      this.items.push({ obj: malla, base: 0.7 + hash(i + 3), y: malla.position.y, fase: hash(i + 1) * 6.28, banda: ['bass', 'mid', 'high'][i % 3], vel: 0.4 + hash(i + 7), k: 1.8 });
    }

    // Partículas

    const nP = calidad.particulas;
    this.particulas = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xffffff }), nP);
    const col = new THREE.Color();
    this.pdata = [];
    for (let i = 0; i < nP; i++) {
      col.set(colores[i % 3]).multiplyScalar(0.9);
      this.particulas.setColorAt(i, col);
      this.pdata.push({ x: (hash(i + 50) - 0.5) * 20, y: (hash(i + 80) - 0.5) * 11, z: 4 - hash(i + 110) * 20, v: 0.15 + hash(i + 140) * 0.5 });
    }
    this.group.add(this.particulas);
  }

  // Se llama al presionar ENTRAR 
  cargarModelos() {
    if (this._cargado) return;
    this._cargado = true;
    (ASSETS.modelosFinal || []).forEach((cfg) => this.cargarModelo(cfg));
  }

  cargarModelo({ url, copias = [[0, 0, 0, 1]] }) {
    new GLTFLoader().load(
      url,
      (gltf) => {
        const modelo = gltf.scene;
        // Centrar y normalizar a 1 unidad 
        const caja = new THREE.Box3().setFromObject(modelo);
        const tam = caja.getSize(new THREE.Vector3());
        modelo.position.sub(caja.getCenter(new THREE.Vector3()));
        const base = new THREE.Group();
        base.add(modelo);
        base.scale.setScalar(1 / Math.max(tam.x, tam.y, tam.z));
        // Material integrado al mundo neón: reflejos de colores 
        modelo.traverse((m) => {
          if (!m.isMesh) return;
          const mat = m.material;
          mat.envMap = this.envMap;
          mat.envMapIntensity = 0.9;
          if (mat.map) {
            mat.emissive = new THREE.Color(0xffffff);
            mat.emissiveMap = mat.map;
            mat.emissiveIntensity = 0.35;
          }
          mat.needsUpdate = true;
        });
        copias.forEach(([x, y, zz, tamano], i) => {
          const copia = new THREE.Group(); 
          const c = base.clone(true);
          copia.add(c);
          copia.position.set(x, y, zz);
          copia.scale.setScalar(tamano);
          copia.rotation.y = i * 0.9;
          this.group.add(copia);
          this.items.push({ obj: copia, base: tamano, y, fase: i * 1.3, banda: 'bass', vel: 0.35 + (i % 3) * 0.1, k: 0.28, soloY: true });
        });
      },
      undefined,
      () => console.warn('No se pudo cargar el modelo', url)
    );
  }

  actualizar(delta, tiempo, niveles, visible) {
    this.group.visible = visible;
    if (!visible) return;
    this.items.forEach((it) => {
      const l = Math.min(1, niveles[it.banda] * (it.banda === 'bass' ? 1.2 : 2.4));
      const o = it.obj;
      o.scale.setScalar(THREE.MathUtils.lerp(o.scale.x, it.base * (1 + l * it.k), 0.25));
      o.rotation.y += delta * (0.4 + l * 4) * it.vel;
      if (!it.soloY) o.rotation.x += delta * (0.3 + l * 5) * it.vel;
      o.position.y = it.y + Math.sin(tiempo * it.vel * 2 + it.fase) * 0.3 + l * (it.soloY ? 0.25 : 0.9);
    });

    const alta = Math.min(1, niveles.high * 2.4);
    const o = this.o;
    this.pdata.forEach((d, i) => {
      d.y += delta * d.v * (1 + alta * 3);
      if (d.y > 5.5) d.y = -5.5;
      o.position.set(d.x, d.y, d.z);
      o.rotation.set(tiempo * d.v, tiempo * d.v * 1.3, 0);
      o.scale.setScalar(1 + alta * 2);
      o.updateMatrix();
      this.particulas.setMatrixAt(i, o.matrix);
    });
    this.particulas.instanceMatrix.needsUpdate = true;
    this.group.rotation.y = Math.sin(tiempo * 0.15) * 0.15;
  }
}
