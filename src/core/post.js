import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const ShaderSenalY2K = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uBass: { value: 0 },
    uGrano: { value: 1.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uBass;
    uniform float uGrano;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      float shift = 0.0014 + uBass * 0.0035;
      float r = texture2D(tDiffuse, vUv + vec2(shift, 0.0)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - vec2(shift, 0.0)).b;
      vec3 col = vec3(r, g, b);

      // Líneas de señal CRT
      float scan = sin(vUv.y * 740.0 + uTime * 8.0) * 0.032;
      col -= scan;

      // Grano
      if (uGrano > 0.5) {
        col += (rand(vUv + fract(uTime)) - 0.5) * 0.05;
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

export class PostProcesado {
  constructor(renderer, scene, camera, calidad) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      calidad.bloomStrength,
      calidad.bloomRadius,
      calidad.bloomThreshold
    );
    this.composer.addPass(this.bloomPass);

    this.senalPass = new ShaderPass(ShaderSenalY2K);
    this.senalPass.uniforms.uGrano.value = calidad.granoActivo ? 1.0 : 0.0;
    this.composer.addPass(this.senalPass);
  }

  resize(w, h) {
    this.composer.setSize(w, h);
  }

  render(tiempo, bass) {
    this.senalPass.uniforms.uTime.value = tiempo;
    this.senalPass.uniforms.uBass.value = bass;
    this.composer.render();
  }
}