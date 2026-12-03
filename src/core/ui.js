import gsap from 'gsap';
import { CAPITULOS } from '../config/historia.js';

const $ = (id) => document.getElementById(id);
let tlCapitulo = null;

// Muestra / oculta un panel con GSAP (entra suave, sale rápido; overwrite evita que se enciman)
export function mostrar(el, visible) {
  if (!el) return;
  gsap.to(el, {
    autoAlpha: visible ? 1 : 0,
    y: visible ? 0 : 24,
    duration: visible ? 0.5 : 0.3,
    ease: visible ? 'power2.out' : 'power2.in',
    overwrite: 'auto'
  });
}

// Cambio de capítulo: sale el texto anterior, se reemplaza y entra con stagger
export function mostrarCapitulo(i) {
  const c = CAPITULOS[i];
  const caja = $('historia');
  if (!c || !caja) return;
  if ($('fase-texto')) $('fase-texto').textContent = c.fase;
  tlCapitulo?.kill();
  tlCapitulo = gsap
    .timeline()
    .to(caja, { autoAlpha: 0, x: -20, duration: 0.25, ease: 'power1.in' })
    .add(() => {
      $('hist-kicker').textContent = c.kicker;
      $('hist-titulo').textContent = c.titulo;
      $('hist-texto').textContent = c.texto;
    })
    .fromTo(caja, { x: -30 }, { autoAlpha: 1, x: 0, duration: 0.6, ease: 'power3.out' })
    .from(['#hist-kicker', '#hist-titulo', '#hist-texto'], { y: 14, autoAlpha: 0, duration: 0.5, stagger: 0.12, ease: 'power2.out' }, '<0.1');
}

// Postal -> Entrar: el marco se expande y se desvanece sobre la MISMA escena 3D
export function salirPostal() {
  const postal = $('postal');
  if (!postal) return;
  gsap
    .timeline({ onComplete: () => (postal.style.display = 'none') })
    .to('#postal .postal-marco', { scale: 1.12, duration: 1.1, ease: 'power2.in' })
    .to(postal, { autoAlpha: 0, duration: 0.9, ease: 'power2.inOut' }, '<0.2');
}
