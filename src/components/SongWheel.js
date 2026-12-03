import * as THREE from 'three';
import { COLORES_MEXA } from '../config/assets.js';

// Rueda 3D de portadas

export class SongWheel {
  constructor(canciones) {
    this.group = new THREE.Group();
    this.anillo = new THREE.Group();
    this.group.add(this.anillo);
    this.tarjetas = []; // mallas de portada 
    this.grupos = [];
    this.marcos = [];
    this.n = canciones.length;
    this.paso = (Math.PI * 2) / this.n;
    this.objetivo = 0;
    this.rot = 0;
    this.hover = -1; // portada bajo el mouse
    const R = 2.7;
    const cargador = new THREE.TextureLoader();
    const neones = [COLORES_MEXA.rosa, COLORES_MEXA.verde, COLORES_MEXA.azul];

    canciones.forEach((c, i) => {
      const a = i * this.paso;
      const g = new THREE.Group();
      g.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
      g.rotation.y = a;
      const portada = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.MeshBasicMaterial({ map: cargador.load(c.portada), color: 0xdddddd, transparent: true, side: THREE.DoubleSide })
      );
      portada.position.z = 0.06;
      portada.userData = { i };
      const col = neones[i % 3];
      const marco = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.2, 0.08),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.8 })
      );
      g.add(marco, portada);
      this.anillo.add(g);
      this.tarjetas.push(portada);
      this.grupos.push(g);
      this.marcos.push(marco);
    });

    // Aros neón arriba y abajo para forma de rueda
    const cromo = new THREE.MeshStandardMaterial({ color: COLORES_MEXA.cromo, metalness: 0.9, roughness: 0.2 });
    const neon = new THREE.MeshStandardMaterial({ color: COLORES_MEXA.rosa, emissive: COLORES_MEXA.rosa, emissiveIntensity: 1.6 });
    [[-1.45, cromo], [1.45, neon]].forEach(([y, mat]) => {
      const aro = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 12, 80), mat);
      aro.rotation.x = Math.PI / 2;
      aro.position.y = y;
      this.anillo.add(aro);
    });
  }

  get indice() {
    return ((Math.round(-this.objetivo / this.paso) % this.n) + this.n) % this.n;
  }

  girar(dir) {
    this.objetivo -= dir * this.paso;
  }

  irA(i) {
    let d = (i - this.indice + this.n) % this.n;
    if (d > this.n / 2) d -= this.n;
    this.objetivo -= d * this.paso;
  }

  //la rueda se encoge y gira al atravesarla
  actualizar(delta, tiempo, colapso) {
    this.rot += (this.objetivo - this.rot) * (1 - Math.exp(-delta * 7));
    this.anillo.rotation.y = this.rot + colapso * 6;
    this.group.scale.setScalar(Math.max(0.0001, 1 - colapso));
    this.group.visible = colapso < 0.99;
    this.group.position.y = Math.sin(tiempo * 1.4) * 0.08;
    const ind = this.indice;
    this.grupos.forEach((g, i) => {
      const sel = i === ind;
      const hov = i === this.hover;
      g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, hov ? 1.18 : sel ? 1.1 : 0.9, 0.15));
      this.marcos[i].material.emissiveIntensity = hov ? 2.2 : sel ? 1.6 : 0.4;
    });
  }
}
