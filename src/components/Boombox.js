import * as THREE from 'three';
import { COLORES_MEXA } from '../config/assets.js';

export class Boombox {
  constructor() {
    this.group = new THREE.Group();
    this.woofers = [];
    this._construir();
  }

  _construir() {
    const matCromo = new THREE.MeshStandardMaterial({
      color: COLORES_MEXA.cromo,
      metalness: 0.9,
      roughness: 0.2
    });

    const matOscuro = new THREE.MeshStandardMaterial({
      color: 0x0e0a18,
      metalness: 0.7,
      roughness: 0.35
    });

    const matNeonRosa = new THREE.MeshStandardMaterial({
      color: COLORES_MEXA.rosa,
      emissive: COLORES_MEXA.rosa,
      emissiveIntensity: 1.7
    });

    const matNeonAzul = new THREE.MeshStandardMaterial({
      color: COLORES_MEXA.azul,
      emissive: COLORES_MEXA.azul,
      emissiveIntensity: 1.6
    });

    // Marco perimetral abierto en el centro para poder entrar con el scroll
    const barraSup = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.85, 1.8), matCromo);
    barraSup.position.set(0, 2.35, 3.8);

    const barraInf = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.95, 1.8), matCromo);
    barraInf.position.set(0, -2.35, 3.8);

    const cajaIzq = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.85, 1.8), matCromo);
    cajaIzq.position.set(-3.25, 0, 3.8);

    const cajaDer = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.85, 1.8), matCromo);
    cajaDer.position.set(3.25, 0, 3.8);

    // Asa superior de la Boombox (Storyboard cuadro 1)
    const asaTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 0.35), matCromo);
    asaTop.position.set(0, 3.35, 3.8);
    const posteIzq = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.35), matCromo);
    posteIzq.position.set(-2.05, 3.0, 3.8);
    const posteDer = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.35), matCromo);
    posteDer.position.set(2.05, 3.0, 3.8);

    // Bocinas laterales 
    [-3.25, 3.25].forEach((xPos, i) => {
      const bocinaGroup = new THREE.Group();
      bocinaGroup.position.set(xPos, 0, 4.72);

      const cono = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.32, 0.22, 32),
        matOscuro
      );
      cono.rotation.x = Math.PI / 2;

      const aro = new THREE.Mesh(
        new THREE.TorusGeometry(0.78, 0.045, 12, 36),
        i === 0 ? matNeonRosa : matNeonAzul
      );

      const domo = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 20, 20),
        i === 0 ? matNeonAzul : matNeonRosa
      );
      domo.position.z = 0.06;

      bocinaGroup.add(cono, aro, domo);
      this.group.add(bocinaGroup);
      this.woofers.push(bocinaGroup);
    });

    // Cristal translúcido frontal 
    this.matCristal = new THREE.MeshPhysicalMaterial({
      color: 0x160929,
      transparent: true,
      opacity: 0.38,
      roughness: 0.1,
      metalness: 0.1
    });
    const cristal = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.8), this.matCristal);
    cristal.position.set(0, 0, 4.68);

    // Borde neón de la ventana central
    const marcoVentana = new THREE.Mesh(
      new THREE.TorusGeometry(2.65, 0.055, 10, 4),
      matNeonRosa
    );
    marcoVentana.rotation.z = Math.PI / 4;
    marcoVentana.scale.set(1.22, 0.98, 1);
    marcoVentana.position.set(0, 0, 4.72);

    this.group.add(
      barraSup,
      barraInf,
      cajaIzq,
      cajaDer,
      asaTop,
      posteIzq,
      posteDer,
      cristal,
      marcoVentana
    );
  }

  actualizar(bass, progresoZoom) {
    // Vibración de bocinas 
    const escala = 1 + bass * 0.14;
    this.woofers.forEach((w) => w.scale.set(escala, escala, 1));

    // Desvanecer el vidrio al entrar
    this.matCristal.opacity = THREE.MathUtils.clamp(0.38 * (1 - progresoZoom * 1.4), 0, 0.38);
  }
}
