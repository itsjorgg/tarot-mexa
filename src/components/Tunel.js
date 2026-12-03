import * as THREE from 'three';
import { COLORES_MEXA } from '../config/assets.js';

// Paredes del túnel: rejilla neón 

const VERT = `varying vec3 vP;varying float vD;
void main(){vP=(modelMatrix*vec4(position,1.0)).xyz;vec4 mv=viewMatrix*vec4(vP,1.0);vD=-mv.z;gl_Position=projectionMatrix*mv;}`;
const FRAG = `uniform float uTime,uBass,uHue;uniform vec2 uHalf;varying vec3 vP;varying float vD;
float lin(float x,float w){return smoothstep(w,0.0,abs(fract(x+0.5)-0.5));}
void main(){
  bool lado=abs(abs(vP.x)-uHalf.x)<abs(abs(vP.y)-uHalf.y);
  float u=lado?vP.y:vP.x;
  float anillo=lin(vP.z*0.5,0.05+uBass*0.06);
  float largo=lin(u*0.5,0.035);
  vec3 rosa=vec3(1.0,0.16,0.61),verde=vec3(0.22,1.0,0.08),azul=vec3(0.0,0.94,1.0);
  float pulso=0.5+0.5*sin(vP.z*0.3-uTime*3.0);
  vec3 c=mix(mix(rosa,azul,0.5+0.5*sin(vP.z*0.1+uHue)),verde,pulso*0.35);
  float g=(anillo+largo*0.55)*(1.0+uBass*2.6);
  gl_FragColor=vec4(c*g*1.5*exp(-vD*0.04)+vec3(0.025,0.01,0.05),1.0);
}`;

function crearTramo(w, h, z0, z1, hue, comunes) {
  const geo = new THREE.BoxGeometry(w, h, z0 - z1);
  geo.setIndex(Array.from(geo.index.array).slice(0, 24)); // 4 paredes, sin tapas
  geo.clearGroups();
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...comunes, uHalf: { value: new THREE.Vector2(w / 2, h / 2) }, uHue: { value: hue } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.BackSide
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.z = (z0 + z1) / 2;
  return m;
}

function crearPuerta(w, h, z, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2) });
  [[w + 0.2, 0.12, 0, h / 2], [w + 0.2, 0.12, 0, -h / 2], [0.12, h + 0.2, w / 2, 0], [0.12, h + 0.2, -w / 2, 0]].forEach(([bw, bh, x, y]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.14), mat);
    b.position.set(x, y, 0);
    g.add(b);
  });
  g.position.z = z;
  return g;
}

export class Tunel {
  constructor() {
    this.group = new THREE.Group();
    this.u = { uTime: { value: 0 }, uBass: { value: 0 } };
    this.group.add(
      crearTramo(4.6, 3.8, 2.9, -4.5, 0, this.u), // pasillo angosto
      crearTramo(11, 7, -4.5, -33, 2, this.u), // cámara grande
      crearPuerta(4.6, 3.8, -0.8, COLORES_MEXA.azul),
      crearPuerta(4.6, 3.8, -4.5, COLORES_MEXA.rosa),
      crearPuerta(11, 7, -33, COLORES_MEXA.verde)
    );
  }

  actualizar(tiempo, niveles) {
    this.u.uTime.value = tiempo;
    this.u.uBass.value = niveles.bass;
  }
}
