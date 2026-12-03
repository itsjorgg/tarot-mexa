export const COLORES_MEXA = {
  negro: 0x0028b3,
  rosa: 0xff2a9d,
  verde: 0x39ff14,
  azul: 0x00f0ff,
  cromo: 0xe2e6f3
};

export const ASSETS = {
  audioInicial: null,

 
  modeloMixerGLB: null,
  texturaPortada: null,

  // Rueda 3D de canciones (mp3)
  canciones: [
    { titulo: '2012', mp3: '/audio/2012.mp3', portada: '/textures/2012.png' },
    { titulo: 'Faltosear', mp3: '/audio/faltosear.mp3', portada: '/textures/faltosear.png' },
    { titulo: 'Mami', mp3: '/audio/mami.mp3', portada: '/textures/mami.png' },
    { titulo: 'Marrana', mp3: '/audio/marrana.mp3', portada: '/textures/marrana.png' },
    { titulo: 'tu eres lo q pido', mp3: '/audio/tu.mp3', portada: '/textures/tu.png' }
  ],

  // Fase final: modelos 3D reaccionan al bajo.
  
  
  modelosFinal: [
    {
      url: '/models/bocina.glb',
      copias: [
        [0, -0.4, -2, 3.2], // protagonista, al centro
        [-5.4, -1.8, -1, 1.7],
        [5.4, -1.4, -3, 1.7],
        [-3.4, 2.3, -6, 1.4],
        [3.6, 2.5, -5, 1.4],
        [-6.2, 0.8, -9, 1.2],
        [6.2, 0.6, -10, 1.2]
      ]
    }
  ]
};
