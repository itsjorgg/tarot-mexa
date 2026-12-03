import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { COLORES_MEXA, ASSETS } from '../config/assets.js';

const TAU = Math.PI * 2;
// Límites de la "caja" por donde pueden volar los objetos (coordenadas locales del grupo)
const LIM = { x: 9, yMin: -3.8, yMax: 4.4, zMin: -13, zMax: 5.5 };
const _v = new THREE.Vector3();
const _esfera = new THREE.Sphere();
const _plano = new THREE.Plane();
const rnd = () => Math.random() * 2 - 1;

// Fase final: esferas, cubos, icosaedros y toros 

// bocinas .glb y partículas instanciadas,  al ritmo del audio.
export class VisualesFinal {
  constructor(renderer, z, calidad) {
    this.group = new THREE.Group();
    this.group.position.z = z;
    this.items = [];
    this.o = new THREE.Object3D();
    this.tiempo = 0;
    this.golpes = 0;
    this.combo = 0;
    this.ultimoGolpe = -99;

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
      geo.computeBoundingSphere();
      this._registrar({ obj: malla, base: 0.7 + hash(i + 3), y: malla.position.y, fase: hash(i + 1) * 6.28, banda: ['bass', 'mid', 'high'][i % 3], vel: 0.4 + hash(i + 7), k: 1.8 }, geo.boundingSphere.radius * (esCromo ? 1.14 : 1));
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

    // Chispas de explosión (pool reutilizable) para los clics
    const nC = 180;
    this.chispas = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: 0xffffff }), nC);
    this.chispas.frustumCulled = false;
    this.cdata = [];
    this._ci = 0;
    const cero = new THREE.Object3D();
    cero.scale.setScalar(0);
    cero.updateMatrix();
    for (let i = 0; i < nC; i++) {
      this.chispas.setMatrixAt(i, cero.matrix);
      this.chispas.setColorAt(i, col.set(0xffffff));
      this.cdata.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), vida: 0, max: 1 });
    }
    this.group.add(this.chispas);
    this._colores = colores;
  }

  // Estado de física / interacción de cada objeto
  _registrar(it, r0) {
    const o = it.obj;
    Object.assign(it, {
      hx: o.position.x, hz: o.position.z, r0,
      off: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(),
      libre: 0, hov: 0, hovT: 0, golpe: 0, rx: 0, rz: 0
    });
    this.items.push(it);
  }

  // Objeto bajo el rayo (esferas envolventes: barato aunque el .glb sea pesado)
  _pick(raycaster) {
    if (!raycaster) return null;
    let mejor = null;
    let dMin = Infinity;
    this.items.forEach((it) => {
      it.obj.getWorldPosition(_esfera.center);
      _esfera.radius = it.r0 * it.obj.scale.x * 1.1;
      const pt = raycaster.ray.intersectSphere(_esfera, new THREE.Vector3());
      if (!pt) return;
      const d = raycaster.ray.origin.distanceTo(pt);
      if (d < dMin) { dMin = d; mejor = { it, punto: pt }; }
    });
    return mejor;
  }

  hover(raycaster) {
    const h = this._pick(raycaster);
    this.items.forEach((it) => (it.hovT = h && h.it === it ? 1 : 0));
    return !!h;
  }

  _lanzar(it, dir, fuerza) {
    it.v.copy(dir).multiplyScalar(fuerza);
    it.spin.set(rnd(), rnd(), rnd()).multiplyScalar(9 + fuerza * 0.5);
    it.libre = 2.6 + Math.random() * 1.4; // segundos volando antes de regresar a su lugar
    it.golpe = 1;
  }

  _chispazo(pos, color, n = 22) {
    const c = new THREE.Color(color).multiplyScalar(1.4);
    for (let k = 0; k < n; k++) {
      const i = this._ci;
      this._ci = (this._ci + 1) % this.cdata.length;
      const d = this.cdata[i];
      d.p.copy(pos);
      d.v.set(rnd(), rnd(), rnd()).normalize().multiplyScalar(2.5 + Math.random() * 5);
      d.max = d.vida = 0.6 + Math.random() * 0.7;
      this.chispas.setColorAt(i, c);
    }
    this.chispas.instanceColor.needsUpdate = true;
  }

  // Onda expansiva: empuja a los objetos cercanos
  onda(origen, radio, fuerza, excluir) {
    this.items.forEach((it) => {
      if (it === excluir) return;
      _v.copy(it.obj.position).sub(origen);
      const d = _v.length();
      if (d > radio) return;
      if (d < 1e-3) _v.set(rnd(), rnd(), rnd());
      const f = Math.pow(1 - d / radio, 1.4) * fuerza;
      it.v.addScaledVector(_v.normalize(), f);
      it.spin.add(new THREE.Vector3(rnd(), rnd(), rnd()).multiplyScalar(f * 0.6));
      it.libre = Math.max(it.libre, 0.9 + f * 0.12);
      it.golpe = Math.max(it.golpe, (f / fuerza) * 0.6);
    });
  }

  // Clic sobre un objeto: sale volando y empuja a los vecinos. Devuelve {combo, total} o null
  golpear(raycaster) {
    const h = this._pick(raycaster);
    if (!h) return null;
    const it = h.it;
    const origen = this.group.worldToLocal(h.punto.clone());
    const dir = it.obj.position.clone().sub(origen);
    if (dir.lengthSq() < 1e-4) dir.set(rnd(), rnd(), rnd());
    dir.normalize().add(new THREE.Vector3(rnd() * 0.5, 0.35 + rnd() * 0.3, 0.5)).normalize(); // empuja lejos del clic y hacia la cámara
    this._lanzar(it, dir, 11 + Math.random() * 5);
    this.onda(it.obj.position, 6.5, 9, it);
    this._chispazo(it.obj.position, this._colores[Math.floor(Math.random() * 3)], 24);
    this.combo = this.tiempo - this.ultimoGolpe < 1.6 ? this.combo + 1 : 1;
    this.ultimoGolpe = this.tiempo;
    this.golpes++;
    return { combo: this.combo, total: this.golpes };
  }

  // Clic en el vacío: onda expansiva en el centro de la escena
  golpearVacio(raycaster) {
    _plano.set(new THREE.Vector3(0, 0, 1), -(this.group.position.z - 3));
    const pt = raycaster.ray.intersectPlane(_plano, new THREE.Vector3());
    if (!pt) return;
    const origen = this.group.worldToLocal(pt);
    this.onda(origen, 8, 10);
    this._chispazo(origen, this._colores[Math.floor(Math.random() * 3)], 14);
  }

  // Cada 10 golpes: todo sale volando
  fiesta() {
    this.items.forEach((it) => {
      this._lanzar(it, new THREE.Vector3(rnd(), rnd() * 0.6, 0.2 + Math.random() * 0.8).normalize(), 9 + Math.random() * 6);
    });
    this._chispazo(new THREE.Vector3(0, 0, -3), COLORES_MEXA.rosa, 60);
    this._chispazo(new THREE.Vector3(0, 0, -3), COLORES_MEXA.verde, 60);
    this._chispazo(new THREE.Vector3(0, 0, -3), COLORES_MEXA.azul, 60);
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
          this._registrar({ obj: copia, base: tamano, y, fase: i * 1.3, banda: 'bass', vel: 0.35 + (i % 3) * 0.1, k: 0.28, soloY: true }, 0.6);
        });
      },
      undefined,
      () => console.warn('No se pudo cargar el modelo', url)
    );
  }

  actualizar(delta, tiempo, niveles, visible) {
    this.group.visible = visible;
    if (!visible) return;
    this.tiempo = tiempo;
    this.items.forEach((it) => {
      const l = Math.min(1, niveles[it.banda] * (it.banda === 'bass' ? 1.2 : 2.4));
      const o = it.obj;

      // Física: vuelo libre con rebotes; al terminar, un resorte lo regresa a su lugar
      if (it.libre > 0) {
        it.libre -= delta;
        it.v.multiplyScalar(Math.exp(-delta * 0.5));
      } else {
        it.v.addScaledVector(it.off, -16 * delta);
        it.v.multiplyScalar(Math.exp(-delta * 4.5));
      }
      it.off.addScaledVector(it.v, delta);
      const rebote = (eje, home, min, max) => {
        const a = home + it.off[eje];
        if (a < min || a > max) {
          it.off[eje] = (a < min ? min : max) - home;
          if ((a < min && it.v[eje] < 0) || (a > max && it.v[eje] > 0)) {
            it.v[eje] *= -0.75;
            it.spin.x += rnd() * 5;
            it.spin.z += rnd() * 5;
          }
        }
      };
      rebote('x', it.hx, -LIM.x, LIM.x);
      rebote('y', it.y, LIM.yMin, LIM.yMax);
      rebote('z', it.hz, LIM.zMin, LIM.zMax);

      // Giro: el del ritmo + el del golpe
      it.spin.multiplyScalar(Math.exp(-delta * (it.libre > 0 ? 0.5 : 2.5)));
      o.rotation.y += delta * (0.4 + l * 4) * it.vel + it.spin.y * delta;
      if (it.soloY) {
        // las bocinas giran libres al volar y se vuelven a enderezar al regresar
        it.rx += it.spin.x * delta;
        it.rz += it.spin.z * delta;
        if (it.libre <= 0) {
          const k = 1 - Math.exp(-delta * 5);
          it.rx += (Math.round(it.rx / TAU) * TAU - it.rx) * k;
          it.rz += (Math.round(it.rz / TAU) * TAU - it.rz) * k;
        }
        o.rotation.x = it.rx;
        o.rotation.z = it.rz;
      } else {
        o.rotation.x += delta * (0.3 + l * 5) * it.vel + it.spin.x * delta;
        o.rotation.z += it.spin.z * delta;
      }

      // Escala: bajo + hover + "pop" del golpe
      it.hov += (it.hovT - it.hov) * (1 - Math.exp(-delta * 12));
      it.golpe *= Math.exp(-delta * 5);
      const objetivo = it.base * (1 + l * it.k) * (1 + it.hov * 0.15 + it.golpe * 0.4);
      o.scale.setScalar(THREE.MathUtils.lerp(o.scale.x, objetivo, 0.25));

      o.position.set(
        it.hx + it.off.x,
        it.y + it.off.y + Math.sin(tiempo * it.vel * 2 + it.fase) * 0.3 + l * (it.soloY ? 0.25 : 0.9),
        it.hz + it.off.z
      );
    });

    // Chispas de las explosiones
    const oc = this.o;
    this.cdata.forEach((d, i) => {
      if (d.vida > 0) {
        d.vida -= delta;
        d.p.addScaledVector(d.v, delta);
        d.v.multiplyScalar(Math.exp(-delta * 1.8));
      }
      oc.position.copy(d.p);
      oc.rotation.set(tiempo * 6 + i, tiempo * 4, 0);
      oc.scale.setScalar(d.vida > 0 ? d.vida / d.max : 0);
      oc.updateMatrix();
      this.chispas.setMatrixAt(i, oc.matrix);
    });
    this.chispas.instanceMatrix.needsUpdate = true;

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