import * as THREE from 'three';
import gsap from 'gsap';
import { obtenerCalidad, nivelCalidad, glowPorEscena, GLOW_VELOCIDAD, GLOW_VELOCIDAD_MAX } from '../config/calidad.js';
import { COLORES_MEXA, ASSETS } from '../config/assets.js';
import { crearTexto3DInflado } from '../core/texto.js';
import { MotorAudioMexa } from '../core/audio.js';
import { PostProcesado } from '../core/post.js';
import { Boombox } from '../components/Boombox.js';
import { Mixer3D } from '../components/Mixer3D.js';
import { Tunel } from '../components/Tunel.js';
import { SongWheel } from '../components/SongWheel.js';
import { VisualesFinal } from '../components/VisualesFinal.js';
import { mostrar, mostrarCapitulo, salirPostal } from '../core/ui.js';

// Riel de la cámara
const P = { BOOMBOX: 0.12, RUEDA: 0.3, MIXER: 0.55, FINAL: 1 };
const ZM = -20; // mixer
const ZR = -9; // rueda de canciones
const ZF = -48; // centro de la fase final
const DIST_MIXER = 4.8; // qué tan lejos queda la cámara de la mixer (más grande = más lejos; antes 2.7)
const RIEL = [[0, 10.2], [P.BOOMBOX, 2.7], [0.29, -2.5], [0.31, -2.5], [0.53, ZM + DIST_MIXER], [0.57, ZM + DIST_MIXER], [0.78, -31], [1, -38]];
const S = THREE.MathUtils.smoothstep;

export class MixerView {
  constructor(canvas) {
    this.canvas = canvas;
    this.calidad = obtenerCalidad(nivelCalidad());

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORES_MEXA.negro);
    this.scene.fog = new THREE.FogExp2(COLORES_MEXA.negro, 0.05);

    this.camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 0.25, 10.2);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(this.calidad.pixelRatio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.audio = new MotorAudioMexa();
    if (ASSETS.audioInicial) {
      this.audio.cargarURL(ASSETS.audioInicial);
    }

    this.boombox = new Boombox();
    this.mixer3D = new Mixer3D();
    this.textoMexa = crearTexto3DInflado('MEXA');
    this.textoMexa.position.set(0, 1.38, 2.5);

    this.mixer3D.group.position.z = ZM;
    this.tunel = new Tunel();
    this.rueda = new SongWheel(ASSETS.canciones);
    this.rueda.group.position.z = ZR;
    this.visuales = new VisualesFinal(this.renderer, ZF, this.calidad);

    this.scene.add(
      this.boombox.group,
      this.mixer3D.group,
      this.textoMexa,
      this.tunel.group,
      this.rueda.group,
      this.visuales.group
    );

    this.post = new PostProcesado(this.renderer, this.scene, this.camera, this.calidad);

    // Estado de navegación
    this.progresoZoom = 0;
    this.zoomSuave = 0;
    this.dentroDeMixer = false;
    this.ruedaModulaFX = true;
    this.p = 0; // progreso actual en el riel
    this.pt = 0; // progreso objetivo
    this.cancionElegida = false;
    this.entrado = false; // false = postal; true = ya presionó ENTRAR
    this.glowActual = 1; // glow suavizado que se aplica al bloom (lo controla la escena)
    this.glowImpulso = 1; // pulso de glow (GSAP) al elegir canción
    this._frames = 0;
    this._acum = 0;
    this.fxActivo = 'speed';

    this.rangosFX = {
      speed: { min: 0.5, max: 1.6, step: 0.04, etiqueta: 'VELOCIDAD / PITCH' },
      distortion: { min: 0, max: 100, step: 5, etiqueta: 'DISTORSIÓN' },
      echo: { min: 0, max: 0.75, step: 0.04, etiqueta: 'ECHO' },
      wah: { min: 0, max: 1, step: 0.05, etiqueta: 'WAH FILTER' },
      tremolo: { min: 0, max: 1, step: 0.05, etiqueta: 'TREMOLO' },
      pan: { min: -1, max: 1, step: 0.08, etiqueta: '3D PAN' }
    };

    this.mouseObjetivo = new THREE.Vector2(0, 0);
    this.ptr = new THREE.Vector2(9, 9); // mouse en coordenadas normalizadas 
    this.raycaster = new THREE.Raycaster();
    this.estrellas = [];
    this.clock = new THREE.Clock();

    this.textoInfoFinal = 'CLIC EN LOS OBJETOS Y BOCINAS PARA LANZARLOS · CADA 10 GOLPES, PERREO TOTAL';
    const infoFinal = document.getElementById('info-final');
    if (infoFinal) infoFinal.textContent = this.textoInfoFinal;

    this._configurarLuces();
    this._crearEstrellasY2K();
    this._sincronizarKnobsIniciales();
    this._enlazarEventos();
  }

  _configurarLuces() {
    this.scene.add(new THREE.AmbientLight(0x2d184a, 1.8));

    const luzRosa = new THREE.PointLight(COLORES_MEXA.rosa, 20, 24);
    luzRosa.position.set(-4.8, 4.0, 6.8);
    this.scene.add(luzRosa);

    const luzVerde = new THREE.PointLight(COLORES_MEXA.verde, 18, 24);
    luzVerde.position.set(4.8, -2.6, 6.4);
    this.scene.add(luzVerde);

    const luzAzul = new THREE.PointLight(COLORES_MEXA.azul, 16, 20);
    luzAzul.position.set(0, 3.6, 2.8);
    this.scene.add(luzAzul);

    // Luces que acompañan a la cámara por el riel
    this.lucesRiel = new THREE.Group();
    this.lucesRielBase = [
      [COLORES_MEXA.rosa, -4.8, 4.0, 4.1, 20],
      [COLORES_MEXA.verde, 4.8, -2.6, 3.7, 18],
      [COLORES_MEXA.azul, 0, 3.6, 0.1, 16]
    ].map(([c, x, y, z, i]) => {
      const l = new THREE.PointLight(c, 0, 24);
      l.position.set(x, y, z);
      this.lucesRiel.add(l);
      return [l, i];
    });
    this.scene.add(this.lucesRiel);
  }

  _crearEstrellasY2K() {
    const shape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 0.34 : 0.08;
      const a = (i * Math.PI) / 4;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2
    });
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.95,
      roughness: 0.1
    });

    for (let i = 0; i < this.calidad.estrellas; i++) {
      const malla = new THREE.Mesh(geo, mat);
      const angulo = (i / this.calidad.estrellas) * Math.PI * 2;
      malla.position.set(
        Math.cos(angulo) * (4.6 + (i % 3) * 0.7),
        Math.sin(angulo) * (3.1 + (i % 2) * 0.6),
        1.5 + (i % 4)
      );
      malla.scale.setScalar(0.65 + (i % 3) * 0.3);
      this.scene.add(malla);
      this.estrellas.push(malla);
    }
  }

  _sincronizarKnobsIniciales() {
    Object.keys(this.rangosFX).forEach((fx) => {
      const r = this.rangosFX[fx];
      const norm = (this.audio.params[fx] - r.min) / (r.max - r.min);
      this.mixer3D.actualizarKnobVisual(fx, norm);
    });
  }

  _enlazarEventos() {
    // Paneo ligero de cámara con el mouse
    window.addEventListener('mousemove', (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      this.mouseObjetivo.set(nx * 0.36, ny * 0.22);
      this.ptr.set(nx, ny);
    });

    // Navegación: rueda del mouse, deslizar (touch) o flechas ↑↓. En la mixer, con
    // "RUEDA: CONTROLAR FX", el mismo gesto modula el efecto activo.
    
    window.addEventListener('wheel', (e) => { e.preventDefault(); this._navegar(e.deltaY); }, { passive: false });
    let toqueY = null;
    window.addEventListener('touchstart', (e) => { toqueY = e.touches[0].clientY; }, { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (toqueY === null) return;
      const y = e.touches[0].clientY;
      this._navegar((toqueY - y) * 2.2);
      toqueY = y;
    }, { passive: true });
    window.addEventListener('touchend', () => { toqueY = null; });

    // Teclado: Espacio entra / elige canción / Play y Pausa · ← → rueda · ↑ ↓ navegar · M mute
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') { document.getElementById('btn-mute')?.click(); return; }
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        if (this._enRueda()) { this.audio.sfxClick(); this.rueda.girar(e.code === 'ArrowRight' ? 1 : -1); }
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
        this._navegar(e.code === 'ArrowDown' ? 160 : -160);
        return;
      }
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (e.repeat) return;
      if (!this.entrado) { this.entrar(); return; }
      this.audio.sfxClick();
      if (this._enRueda()) this.elegirCancion(this.rueda.indice);
      else if (this.p < P.RUEDA - 0.04) this.irA(P.RUEDA);
      else this.audio.togglePlay();
    });

    // Clic: portadas de la rueda, y knobs / botón Play 3D de la mixer
    this.canvas.addEventListener('click', (e) => {
      if (!this.entrado) return;
      const ptr = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      this.raycaster.setFromCamera(ptr, this.camera);
      if (this._enRueda()) {
        const hit = this.raycaster.intersectObjects(this.rueda.tarjetas, false)[0];
        if (!hit) return;
        const i = hit.object.userData.i;
        this.audio.sfxClick();
        if (i === this.rueda.indice) this.elegirCancion(i);
        else this.rueda.irA(i);
        return;
      }
      if (this.p > 0.9) {
        this._clicFinal();
        return;
      }
      if (!this.dentroDeMixer) return;
      const hits = this.raycaster.intersectObjects(this.mixer3D.interactivos, false);
      if (hits.length > 0) {
        const data = hits[0].object.userData;
        this.audio.sfxClick();
        if (data.tipo === 'play') this.audio.togglePlay();
        else if (data.tipo === 'knob') this.seleccionarFX(data.fx);
      }
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.post.resize(window.innerWidth, window.innerHeight);
    });
  }

  // Fase final: clic en un objeto/bocina = sale volando; clic en el vacío = onda expansiva
  _clicFinal() {
    const r = this.visuales.golpear(this.raycaster);
    if (!r) {
      this.visuales.golpearVacio(this.raycaster);
      return;
    }
    this.audio.sfxClick();
    gsap.fromTo(this, { glowImpulso: 1.5 }, { glowImpulso: 1, duration: 0.6, ease: 'expo.out', overwrite: 'auto' });
    const info = document.getElementById('info-final');
    const fiesta = r.total % 10 === 0;
    if (fiesta) {
      this.visuales.fiesta();
      gsap.fromTo(this, { glowImpulso: 2.3 }, { glowImpulso: 1, duration: 1.6, ease: 'expo.out', overwrite: 'auto' });
    }
    if (info) {
      info.textContent = fiesta ? '¡PERREO TOTAL!' : `COMBO x${r.combo} · ${r.total} GOLPES`;
      clearTimeout(this._tInfo);
      this._tInfo = setTimeout(() => (info.textContent = this.textoInfoFinal), 3000);
    }
  }

  _pMax() {
    if (!this.entrado) return 0; // en la postal no se avanza
    return this.cancionElegida ? P.FINAL : P.RUEDA; // sin canción elegida no se pasa de la rueda
  }

  // dy > 0 avanza; < 0 regresa. Dentro de la mixer (modo FX) modula el efecto activo.
  _navegar(dy) {
    if (!this.entrado) return;
    if (this.dentroDeMixer && this.ruedaModulaFX) {
      const r = this.rangosFX[this.fxActivo];
      const dir = dy < 0 ? 1 : -1;
      const paso = r.step * Math.min(1, Math.abs(dy) / 100);
      const nuevoValor = THREE.MathUtils.clamp(this.audio.params[this.fxActivo] + dir * paso, r.min, r.max);
      this.audio.aplicarEfecto(this.fxActivo, nuevoValor);
      this.mixer3D.actualizarKnobVisual(this.fxActivo, (nuevoValor - r.min) / (r.max - r.min));
      const info = document.getElementById('info-fx');
      if (info) info.textContent = `${r.etiqueta}: ${nuevoValor.toFixed(2)} (MUEVE SCROLL PARA AJUSTAR)`;
      return;
    }
    gsap.killTweensOf(this, 'pt');
    this.pt = THREE.MathUtils.clamp(this.pt + dy * 0.0006, 0, this._pMax());
  }

  _enRueda() {
    return Math.abs(this.p - P.RUEDA) < 0.05;
  }

  _camZ(p) {
    for (let i = 1; i < RIEL.length; i++) {
      if (p <= RIEL[i][0]) {
        const [a, za] = RIEL[i - 1];
        const [b, zb] = RIEL[i];
        return za + (zb - za) * ((p - a) / (b - a));
      }
    }
    return RIEL[RIEL.length - 1][1];
  }

  irA(p, dur = 3.2) {
    gsap.killTweensOf(this, 'pt');
    gsap.to(this, { pt: Math.min(p, this._pMax()), duration: dur, ease: 'power2.inOut' });
  }

  // Postal -> Entrar: desbloquea el audio, arranca el dembow de fondo y viaja a la rueda (misma escena)
  entrar() {
    if (this.entrado) return;
    this.entrado = true;
    this.audio.inicializar();
    this.audio.sfxEncenderMixer();
    this.audio.play(); // dembow interno hasta que elijas una canción
    this.visuales.cargarModelos();
    salirPostal();
    mostrar(document.querySelector('.hud-header'), true);
    this.irA(P.RUEDA, 4.2);
  }
  irARueda() { this.irA(P.RUEDA); }
  irAMixer() { this.irA(P.MIXER); }
  irAFinal() { this.irA(P.FINAL, 4); }

  async elegirCancion(i) {
    const c = ASSETS.canciones[i];
    this.cancionElegida = true;
    const et = document.getElementById('nombre-pista');
    if (et) et.textContent = c.titulo.toUpperCase();
    this.audio.sfxEncenderMixer();
    gsap.fromTo(this, { glowImpulso: 1.9 }, { glowImpulso: 1, duration: 1.4, ease: 'expo.out' });
    this.irA(P.MIXER);
    try {
      await this.audio.cambiarPista(c.mp3);
    } catch (err) {
      console.error('No se pudo cargar', c.mp3, err);
    }
  }

  _actualizarUI(p) {
    const fase = !this.entrado ? 0 : p < 0.17 ? 1 : p < 0.45 ? 2 : p < 0.64 ? 3 : 4;
    const enRueda = this.entrado && this._enRueda();
    const estado = [enRueda, this.dentroDeMixer, p > 0.9, fase].join();
    if (estado === this._estadoUI) return;
    this._estadoUI = estado;
    const $ = (id) => document.getElementById(id);
    mostrar($('cancion-panel'), enRueda);
    mostrar($('mixer-panel'), this.dentroDeMixer);
    mostrar($('final-panel'), p > 0.9);
    if (fase !== this._faseUI) {
      this._faseUI = fase;
      if (fase > 0) mostrarCapitulo(fase - 1);
    }
  }

  // Hover: cursor, resaltado de portadas / knobs y sonido suave
  _hover() {
    let cursor = 'default';
    this.rueda.hover = -1;
    let id = null;
    const enFinal = this.entrado && this.p > 0.9;
    if (!enFinal) this.visuales.hover(null);
    if (this.entrado && (this._enRueda() || this.dentroDeMixer || enFinal)) {
      this.raycaster.setFromCamera(this.ptr, this.camera);
      if (enFinal) {
        if (this.visuales.hover(this.raycaster)) cursor = 'pointer';
      } else if (this._enRueda()) {
        const h = this.raycaster.intersectObjects(this.rueda.tarjetas, false)[0];
        if (h) { this.rueda.hover = h.object.userData.i; cursor = 'pointer'; }
      } else {
        const h = this.raycaster.intersectObjects(this.mixer3D.interactivos, false)[0];
        if (h) { id = h.object.userData.tipo === 'play' ? 'play' : h.object.userData.fx; cursor = 'pointer'; }
      }
    }
    this.mixer3D.resaltar(id);
    const clave = cursor + this.rueda.hover + id;
    if (clave !== this._claveHover) {
      this._claveHover = clave;
      this.canvas.style.cursor = cursor;
      if (cursor === 'pointer') this.audio.sfxHover();
    }
  }

  // Si el equipo no llega a ~42 fps tras entrar, baja la resolución sola
  _bajarCalidad() {
    this.renderer.setPixelRatio(1);
    this.post.composer.setPixelRatio(1);
    this.post.resize(window.innerWidth, window.innerHeight);
    this.calidad = { ...this.calidad, bloomStrength: this.calidad.bloomStrength * 0.8 };
  }

  seleccionarFX(fx) {
    this.fxActivo = fx;
    document.querySelectorAll('.pill-fx[data-fx]').forEach((el) => {
      el.classList.toggle('activa', el.dataset.fx === fx);
    });
    const r = this.rangosFX[fx];
    const info = document.getElementById('info-fx');
    if (info) {
      info.textContent = `KNOB ACTIVO: ${r.etiqueta} (${this.audio.params[fx].toFixed(2)}) — USA SCROLL`;
    }
  }

  iniciarLoop() {
    const lerp = THREE.MathUtils.lerp;
    const animar = () => {
      requestAnimationFrame(animar);
      const delta = Math.min(this.clock.getDelta(), 0.05);
      const tiempo = this.clock.getElapsedTime();
      if (this.entrado && this._frames < 150) {
        this._acum += delta;
        if (++this._frames === 150 && this._acum / 150 > 0.024) this._bajarCalidad();
      }

      this.p += (this.pt - this.p) * (1 - Math.exp(-delta * 6));
      const p = this.p;
      const zoomBoombox = Math.min(1, p / P.BOOMBOX);
      const camZ = this._camZ(p);
      this.dentroDeMixer = p >= 0.52 && p <= 0.58;

      this.camera.position.z = camZ;
      this.camera.position.x = lerp(this.camera.position.x, this.mouseObjetivo.x, 0.06);
      this.camera.position.y = lerp(
        this.camera.position.y,
        lerp(0.25, -0.2, zoomBoombox) + this.mouseObjetivo.y,
        0.06
      );
      this.camera.lookAt(0, lerp(0.2, -0.22, zoomBoombox), Math.min(0, camZ - 6));

      // Flotación suave del título 3D MEXA
      this.textoMexa.position.y = 1.38 + Math.sin(tiempo * 2.2) * 0.06;

      this.estrellas.forEach((s, idx) => {
        s.rotation.z = tiempo * (0.45 + idx * 0.05);
      });

      const niveles = this.audio.obtenerNiveles();
      this.boombox.actualizar(niveles.bass, zoomBoombox);
      this.tunel.actualizar(tiempo, niveles);
      this.rueda.actualizar(delta, tiempo, S(p, 0.315, 0.36));

      // La mixer cae fuera del camino cuando la cámara avanza hacia los visuales
      const salida = S(p, 0.57, 0.6);
      this.mixer3D.group.position.y = -0.22 - salida * 7;
      this.mixer3D.group.rotation.x = salida * 0.9;
      this.mixer3D.group.visible = salida < 0.99;
      this.mixer3D.actualizar(
        tiempo,
        delta,
        niveles,
        this.audio.params.speed,
        this.audio.params.distortion,
        this.audio.reproduciendo
      );

      this.visuales.actualizar(delta, tiempo, niveles, p > 0.6);

      this.lucesRiel.position.z = camZ;
      const fLuz = S(p, 0.1, 0.2);
      this.lucesRielBase.forEach(([l, i]) => (l.intensity = i * fLuz));

      const idx = this.rueda.indice;
      if (idx !== this._idxUI) {
        this._idxUI = idx;
        const tt = document.getElementById('cancion-titulo');
        if (tt) tt.textContent = ASSETS.canciones[idx].titulo.toUpperCase();
      }
      this._hover();
      this._actualizarUI(p);

      // Glow automático: lo decide la posición de la cámara en el riel (ver CURVA_GLOW en calidad.js).
      // Extra por velocidad: mientras la cámara viaja (pt va adelante de p) el glow sube un poco.
      const velocidad = Math.min(Math.abs(this.pt - this.p) * GLOW_VELOCIDAD, GLOW_VELOCIDAD_MAX);
      const glowObjetivo = glowPorEscena(p) * (1 + velocidad);
      this.glowActual += (glowObjetivo - this.glowActual) * (1 - Math.exp(-delta * 8));
      const fuerza = this.calidad.bloomStrength * this.glowActual * this.glowImpulso;
      this.post.bloomPass.strength = fuerza;
      this.post.bloomPass.enabled = fuerza > 0.01; // sin glow (mixer) se apaga el pase y ahorra GPU

      this.post.render(tiempo, niveles.bass);
    };

    animar();
  }
}