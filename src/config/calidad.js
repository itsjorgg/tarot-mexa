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

// Multiplicador del glow por escena 
export const GLOW = {
  rueda: 0.3, // baja el glow en la rueda para que se distingan las portadas
  final: 0.55 // baja el glow en la fase final (objetos + bocinas)
};

export function nivelCalidad() {
  const q = new URLSearchParams(location.search).get('gpu');
  return q === '0' ? 'baja' : q === '1' ? 'media' : 'alta';
}

export function obtenerCalidad(nivel = 'alta') {
  return PRESETS_CALIDAD[nivel] || PRESETS_CALIDAD.alta;
}
