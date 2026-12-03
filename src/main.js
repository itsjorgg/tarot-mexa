import { MixerView } from './views/MixerView.js';

const $ = (id) => document.getElementById(id);
const vista = new MixerView($('canvas-3d'));
const sfx = () => vista.audio.sfxClick();

// Postal -> Entrar
$('btn-entrar')?.addEventListener('click', () => vista.entrar());

// Controles de la mixer
$('btn-play')?.addEventListener('click', () => { sfx(); vista.audio.togglePlay(); });
$('btn-reiniciar')?.addEventListener('click', () => { sfx(); vista.audio.reiniciarDesdeCero(); });
$('btn-reset-fx')?.addEventListener('click', () => {
  sfx();
  vista.audio.limpiarEfectos();
  vista._sincronizarKnobsIniciales();
  const info = $('info-fx');
  if (info) info.textContent = 'EFECTOS REINICIADOS EN LIMPIO';
});

document.querySelectorAll('.pill-fx[data-fx]').forEach((pill) => {
  pill.addEventListener('click', () => { sfx(); vista.seleccionarFX(pill.dataset.fx); });
});

const btnScrollModo = $('btn-scroll-modo');
btnScrollModo?.addEventListener('click', () => {
  sfx();
  vista.ruedaModulaFX = !vista.ruedaModulaFX;
  btnScrollModo.classList.toggle('activa', vista.ruedaModulaFX);
  btnScrollModo.textContent = vista.ruedaModulaFX ? 'RUEDA: CONTROLAR FX' : 'RUEDA: ZOOM CÁMARA';
});

// Rueda de canciones
$('btn-prev')?.addEventListener('click', () => { sfx(); vista.rueda.girar(-1); });
$('btn-next')?.addEventListener('click', () => { sfx(); vista.rueda.girar(1); });
$('btn-elegir')?.addEventListener('click', () => { sfx(); vista.elegirCancion(vista.rueda.indice); });

// Navegación entre fases
$('btn-canciones')?.addEventListener('click', () => { sfx(); vista.irARueda(); });
$('btn-visuales')?.addEventListener('click', () => { sfx(); vista.irAFinal(); });
$('btn-volver-mixer')?.addEventListener('click', () => { sfx(); vista.irAMixer(); });
$('btn-play-final')?.addEventListener('click', () => { sfx(); vista.audio.togglePlay(); });

// Herramientas siempre visibles: mute y glow
const btnMute = $('btn-mute');
btnMute?.addEventListener('click', () => {
  const mudo = vista.audio.alternarMute();
  btnMute.textContent = mudo ? 'SONIDO: OFF [M]' : 'SONIDO: ON [M]';
  btnMute.setAttribute('aria-pressed', String(mudo));
});
$('glow')?.addEventListener('input', (e) => { vista.glowUsuario = e.target.value / 100; });

vista.iniciarLoop();
