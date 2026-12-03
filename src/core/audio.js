export class MotorAudioMexa {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;

    this.reproduciendo = false;
    this.usarDembowInterno = true;
    this.bufferAudio = null;
    this.sourceNode = null;
    this.tiempoInicio = 0;
    this.offsetPausa = 0;
    this.timerDembow = null;
    this.paso = 0;
    this.silenciado = false;

    // Valores limpios por defecto hasta que el usuario mueva un control
    this.params = {
      speed: 1.0,
      distortion: 0.0,
      echo: 0.0,
      wah: 0.0,
      tremolo: 0.0,
      pan: 0.0
    };
  }

  inicializar() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.88;

    // Distorsión WaveShaper
    this.distorsionNode = this.ctx.createWaveShaper();
    this.distorsionNode.oversample = '4x';
    this.distorsionNode.curve = this._crearCurvaDistorsion(0);

    // Wah Filter
    this.wahFilter = this.ctx.createBiquadFilter();
    this.wahFilter.type = 'lowpass';
    this.wahFilter.frequency.value = 18000;
    this.wahFilter.Q.value = 1.0;

    // Echo / Delay
    this.delay = this.ctx.createDelay(1.0);
    this.delay.delayTime.value = 0.28;
    this.feedback = this.ctx.createGain();
    this.feedback.gain.value = 0.36;
    this.delayWet = this.ctx.createGain();
    this.delayWet.gain.value = 0.0;

    this.delay.connect(this.feedback);
    this.feedback.connect(this.delay);
    this.delay.connect(this.delayWet);

    // Tremolo
    this.tremoloGain = this.ctx.createGain();
    this.tremoloGain.gain.value = 1.0;
    this.tremoloOsc = this.ctx.createOscillator();
    this.tremoloOsc.frequency.value = 7.5;
    this.tremoloDepth = this.ctx.createGain();
    this.tremoloDepth.gain.value = 0.0;
    this.tremoloOsc.connect(this.tremoloDepth);
    this.tremoloDepth.connect(this.tremoloGain.gain);
    this.tremoloOsc.start();

    // Stereo Pan
    this.panner = this.ctx.createStereoPanner();
    this.panner.pan.value = 0.0;

    // Analyser para sincronizar visuales 3D
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    // Enrutamiento
    this.distorsionNode.connect(this.wahFilter);
    this.wahFilter.connect(this.tremoloGain);
    this.wahFilter.connect(this.delay);
    this.delayWet.connect(this.tremoloGain);
    this.tremoloGain.connect(this.panner);
    this.panner.connect(this.master);
    this.master.connect(this.analyser);
    // Salida única: música y SFX pasan por aquí, así el mute silencia todo
    this.salida = this.ctx.createGain();
    this.salida.gain.value = this.silenciado ? 0 : 1;
    this.analyser.connect(this.salida);
    this.salida.connect(this.ctx.destination);
  }

  _crearCurvaDistorsion(cantidad) {
    const n = 44100;
    const curva = new Float32Array(n);
    if (cantidad <= 0.01) {
      for (let i = 0; i < n; i++) {
        curva[i] = (i * 2) / n - 1;
      }
      return curva;
    }
    const k = cantidad * 3.8;
    const deg = Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curva[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curva;
  }

  // Mute con rampa corta para evitar clicks
  alternarMute() {
    this.silenciado = !this.silenciado;
    if (this.salida) this.salida.gain.setTargetAtTime(this.silenciado ? 0 : 1, this.ctx.currentTime, 0.03);
    return this.silenciado;
  }

  // SFX suave al pasar el mouse sobre algo interactivo
  sfxHover() {
    if (!this.ctx || this.silenciado) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(900, t + 0.035);
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g);
    g.connect(this.salida);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  // SFX al hacer clic en botones/knobs 3D
  sfxClick() {
    this.inicializar();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const ahora = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(950, ahora);
    osc.frequency.exponentialRampToValueAtTime(220, ahora + 0.055);
    gain.gain.setValueAtTime(0.22, ahora);
    gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.06);
    osc.connect(gain);
    gain.connect(this.salida);
    osc.start(ahora);
    osc.stop(ahora + 0.065);
  }

  // SFX al encender / entrar a la Mixer
  sfxEncenderMixer() {
    this.inicializar();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const ahora = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, ahora);
    osc.frequency.exponentialRampToValueAtTime(640, ahora + 0.36);
    gain.gain.setValueAtTime(0.01, ahora);
    gain.gain.linearRampToValueAtTime(0.16, ahora + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.42);
    osc.connect(gain);
    gain.connect(this.salida);
    osc.start(ahora);
    osc.stop(ahora + 0.44);
  }

  async cargarArchivo(file) {
    this.inicializar();
    const estabaSonando = this.reproduciendo;
    this.pausar();
    const arrayBuffer = await file.arrayBuffer();
    this.bufferAudio = await this.ctx.decodeAudioData(arrayBuffer);
    this.usarDembowInterno = false;
    this.offsetPausa = 0;
    if (estabaSonando) this.play();
  }

  async cargarURL(url) {
    if (!url) return;
    this.inicializar();
    const res = await fetch(url);
    const arrayBuffer = await res.arrayBuffer();
    this.bufferAudio = await this.ctx.decodeAudioData(arrayBuffer);
    this.usarDembowInterno = false;
    this.offsetPausa = 0;
  }

  play() {
    this.inicializar();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.reproduciendo) return;
    this.reproduciendo = true;

    if (!this.usarDembowInterno && this.bufferAudio) {
      this.sourceNode = this.ctx.createBufferSource();
      this.sourceNode.buffer = this.bufferAudio;
      this.sourceNode.loop = true;
      this.sourceNode.playbackRate.value = this.params.speed;
      this.sourceNode.connect(this.distorsionNode);
      const offset = this.offsetPausa % this.bufferAudio.duration;
      this.sourceNode.start(0, offset);
      this.tiempoInicio = this.ctx.currentTime - offset / this.params.speed;
    } else {
      this._iniciarDembow();
    }
  }

  pausar() {
    if (!this.reproduciendo) return;
    this.reproduciendo = false;

    if (!this.usarDembowInterno && this.sourceNode) {
      this.offsetPausa = (this.ctx.currentTime - this.tiempoInicio) * this.params.speed;
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch (_) {}
      this.sourceNode = null;
    } else {
      clearTimeout(this.timerDembow);
    }
  }

  togglePlay() {
    if (this.reproduciendo) this.pausar();
    else this.play();
    return this.reproduciendo;
  }

  reiniciarDesdeCero() {
    const estabaSonando = this.reproduciendo;
    this.pausar();
    this.offsetPausa = 0;
    this.paso = 0;
    if (estabaSonando) this.play();
  }

  _iniciarDembow() {
    const loop = () => {
      if (!this.reproduciendo || !this.usarDembowInterno) return;
      const s = this.paso % 16;
      const t = this.ctx.currentTime;

      if (s % 4 === 0) this._kick(t);
      if (s === 3 || s === 6 || s === 11 || s === 14) this._snare(t, s === 6 || s === 14);
      if (s === 0 || s === 6 || s === 8 || s === 14) this._subBass(t, s >= 8 ? 55 : 65.41);

      this.paso++;
      const ms = ((60 / 96) / 4 / this.params.speed) * 1000;
      this.timerDembow = setTimeout(loop, ms);
    };
    loop();
  }

  _kick(t) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.95, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.distorsionNode);
    osc.start(t);
    osc.stop(t + 0.23);
  }

  _snare(t, acento) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(acento ? 310 : 250, t);
    osc.frequency.exponentialRampToValueAtTime(115, t + 0.09);
    g.gain.setValueAtTime(acento ? 0.65 : 0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.distorsionNode);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  _subBass(t, freq) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(g);
    g.connect(this.distorsionNode);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  // Cambia de canción precargada (con caché) y la reproduce desde 0
  async cambiarPista(url) {
    this.inicializar();
    this.pausar();
    this.offsetPausa = 0;
    if (!this.cache) this.cache = new Map();
    let buf = this.cache.get(url);
    if (!buf) {
      const res = await fetch(url);
      buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
      this.cache.set(url, buf);
    }
    this.bufferAudio = buf;
    this.usarDembowInterno = false;
    this.play();
  }

  aplicarEfecto(nombre, valor) {
    this.inicializar();
    this.params[nombre] = valor;

    if (nombre === 'speed' && this.sourceNode) {
      this.sourceNode.playbackRate.setTargetAtTime(valor, this.ctx.currentTime, 0.03);
    } else if (nombre === 'distortion') {
      this.distorsionNode.curve = this._crearCurvaDistorsion(valor);
    } else if (nombre === 'echo') {
      this.delayWet.gain.setTargetAtTime(valor, this.ctx.currentTime, 0.03);
    } else if (nombre === 'wah') {
      const freq = 18000 * Math.pow(260 / 18000, valor);
      this.wahFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.03);
      this.wahFilter.Q.setTargetAtTime(1 + valor * 11, this.ctx.currentTime, 0.03);
    } else if (nombre === 'tremolo') {
      this.tremoloDepth.gain.setTargetAtTime(valor * 0.65, this.ctx.currentTime, 0.03);
    } else if (nombre === 'pan') {
      this.panner.pan.setTargetAtTime(valor, this.ctx.currentTime, 0.03);
    }
  }

  limpiarEfectos() {
    this.aplicarEfecto('speed', 1.0);
    this.aplicarEfecto('distortion', 0.0);
    this.aplicarEfecto('echo', 0.0);
    this.aplicarEfecto('wah', 0.0);
    this.aplicarEfecto('tremolo', 0.0);
    this.aplicarEfecto('pan', 0.0);
  }

  obtenerNiveles() {
    if (!this.analyser || !this.reproduciendo) {
      return { bass: 0, mid: 0, high: 0 };
    }
    this.analyser.getByteFrequencyData(this.freqData);

    let bass = 0;
    for (let i = 0; i < 10; i++) bass += this.freqData[i];
    bass /= 10 * 255;

    let mid = 0;
    for (let i = 10; i < 45; i++) mid += this.freqData[i];
    mid /= 35 * 255;

    let high = 0;
    for (let i = 45; i < 100; i++) high += this.freqData[i];
    high /= 55 * 255;

    return { bass, mid, high };
  }
}