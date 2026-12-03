import * as THREE from 'three';

const TRAZOS_LETRAS = {
  M: [
    [-0.34, -0.36, -0.34, 0.36],
    [-0.34, 0.36, 0.0, -0.06],
    [0.0, -0.06, 0.34, 0.36],
    [0.34, 0.36, 0.34, -0.36]
  ],
  E: [
    [-0.25, -0.36, -0.25, 0.36],
    [-0.25, 0.36, 0.25, 0.36],
    [-0.25, 0.0, 0.18, 0.0],
    [-0.25, -0.36, 0.25, -0.36]
  ],
  X: [
    [-0.26, 0.36, 0.26, -0.36],
    [0.26, 0.36, -0.26, -0.36]
  ],
  A: [
    [-0.28, -0.36, 0.0, 0.36],
    [0.0, 0.36, 0.28, -0.36],
    [-0.18, -0.06, 0.18, -0.06]
  ]
};

export function crearTexto3DInflado(palabra = 'MEXA', opciones = {}) {
  const {
    color = 0x39ff14,
    emissive = 0x166806,
    grosor = 0.155,
    espaciado = 0.85
  } = opciones;

  const grupoTexto = new THREE.Group();

  const materialInflado = new THREE.MeshPhysicalMaterial({
    color,
    emissive,
    emissiveIntensity: 0.7,
    roughness: 0.20,
    metalness: 0.20,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });

  const letras = palabra.toUpperCase().split('');
  const anchoTotal = (letras.length - 1) * espaciado;

  letras.forEach((char, idx) => {
    const trazos = TRAZOS_LETRAS[char];
    if (!trazos) return;

    const grupoLetra = new THREE.Group();
    grupoLetra.position.x = idx * espaciado - anchoTotal * 0.5;

    trazos.forEach(([x1, y1, x2, y2]) => {
      const p1 = new THREE.Vector3(x1, y1, 0);
      const p2 = new THREE.Vector3(x2, y2, 0);
      const largo = p1.distanceTo(p2);

      const geo = new THREE.CapsuleGeometry(grosor, largo, 10, 16);
      const malla = new THREE.Mesh(geo, materialInflado);
      malla.position.copy(p1).add(p2).multiplyScalar(0.5);
      malla.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        p2.clone().sub(p1).normalize()
      );
      grupoLetra.add(malla);
    });

    grupoTexto.add(grupoLetra);
  });

  return grupoTexto;
}