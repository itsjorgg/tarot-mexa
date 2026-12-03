// Calidad gráfica. Equipo lento: agrega ?gpu=0 a la URL (baja) o ?gpu=1 (media).
// GLOW (bloom): bloomStrength = intensidad, bloomRadius = qué tanto se esparce,
// bloomThreshold = desde qué brillo empieza a brillar (más alto = menos cosas brillan).
export const PRESETS_CALIDAD = {
  alta: {
    pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
    bloomStrength: 0.7,
    bloomRadius: 0.4,
    bloomThreshold: 0.35,
    estrellas: 14,
    objetos: 30,
    particulas: 240,
    granoActivo: true
  },
  media: {
    pixelRatio: 1.25,
    bloomStrength: 0.5,
    bloomRadius: 0.35,
    bloomThreshold: 0.4,
    estrellas: 8,
    objetos: 22,
    particulas: 150,
    granoActivo: true
  },
  baja: {
    pixelRatio: 1,
    bloomStrength: 0.35,
    bloomRadius: 0.25,
    bloomThreshold: 0.45,
    estrellas: 4,
    objetos: 14,
    particulas: 60,
    granoActivo: false
  }
};

// GLOW POR ESCENA: el glow ya no depende del usuario, depende de dónde va la cámara en el riel.
// Cada fila es [progreso del riel (0 a 1), multiplicador del glow]. Entre filas se suaviza solo.
//   0 = sin glow · 1 = el glow normal del preset de calidad · 1.4 = más intenso
// Progreso del riel (ver P en MixerView): 0 inicio · 0.12 boombox · 0.3 rueda · 0.55 mixer · 1 final
export const CURVA_GLOW = [
  [0.0, 1.0], //   inicio / boombox: con glow
  [0.12, 1.1], //  sale del boombox
  [0.2, 1.5], //   pasillo angosto: glow fuerte
  [0.27, 1.2],
  [0.29, 0.3], //  llega a la rueda: baja para que se vean las portadas
  [0.315, 0.3],
  [0.37, 1.2], //  sale de la rueda y entra a la cámara grande del túnel
  [0.43, 1.5], //  túnel hacia la mixer: glow fuerte
  [0.49, 0.6], //  se acerca a la mixer: va apagando
  [0.52, 0.0], //  MIXER: sin glow
  [0.58, 0.0], //  (se mantiene apagado mientras la mixer está en pantalla)
  [0.65, 1.4], //  sale de la mixer: el glow regresa con fuerza en el túnel final
  [0.77, 1.3],
  [0.86, 0.5], //  escena final: sube, pero moderado (objetos + bocinas)
  [1.0, 0.5]
];

// Extra de glow mientras la cámara se mueve rápido (sensación de velocidad). 0 = desactivado.
export const GLOW_VELOCIDAD = 0.6;
export const GLOW_VELOCIDAD_MAX = 0.35; // tope del extra (35 %)

const suave = (t) => t * t * (3 - 2 * t);

// Devuelve el multiplicador de glow para un progreso p del riel.
export function glowPorEscena(p) {
  const c = CURVA_GLOW;
  if (p <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    if (p <= c[i][0]) {
      const [a, va] = c[i - 1];
      const [b, vb] = c[i];
      return va + (vb - va) * suave((p - a) / (b - a));
    }
  }
  return c[c.length - 1][1];
}

export function nivelCalidad() {
  const q = new URLSearchParams(location.search).get('gpu');
  return q === '0' ? 'baja' : q === '1' ? 'media' : 'alta';
}

export function obtenerCalidad(nivel = 'alta') {
  return PRESETS_CALIDAD[nivel] || PRESETS_CALIDAD.alta;
}
