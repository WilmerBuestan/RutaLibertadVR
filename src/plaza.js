// La Plaza Grande alrededor del museo, en coordenadas de la escena. Las medidas salen de src/data/plaza.json, que
// escribe scripts/calle-museo.py junto con calle.glb (así el dibujo y lo que se camina nunca se separan):
// hasta dónde se camina, qué no se atraviesa (el monumento, los jardines, la Catedral, los cafés, los frentes) y la
// altura del piso (las gradas de la Catedral se suben).
import { DZ, alturaPiso } from './edificio.js'
import datos from './data/plaza.json'

const CUERPO = 0.25
export { datos as PLAZA_DATOS }
const c = datos.caminar
export const PLAZA = { x0: c.x0, x1: c.x1, z0: c.z0 + DZ, z1: c.z1 + DZ }
export const MONUMENTO = { x: datos.monumento.x, z: datos.monumento.z + DZ }
export const CATEDRAL = datos.catedral

// Aguadores de las dos pilas (Aguadores.jsx). Cada uno se pone alrededor de su pila: `a` en grados (0 = al este,
// 90 = al sur, hacia el paseo) y `r` metros desde el centro. Los que sacan agua miran a la pila y tienen su barril
// a la derecha, donde lo pone la animación.
const [PILA_E, PILA_O] = datos.fuentes
const junto = ([x, z], a, r) => ({ x: x + Math.cos((a * Math.PI) / 180) * r, z: z + Math.sin((a * Math.PI) / 180) * r })
const haciaPila = (a) => Math.atan2(-Math.cos((a * Math.PI) / 180), -Math.sin((a * Math.PI) / 180))
function llenando(pila, a, color, escala) {
  const p = junto(pila, a, 2.42)
  const mira = haciaPila(a)
  // del modelo a la plaza: el barril está a (-0,60, 0,16) de quien lo llena
  const bx = -0.6 * escala
  const bz = 0.16 * escala
  return {
    persona: { ...p, mira, clip: 'llena', color, escala, ver: ['hombre', 'poncho', 'cantaro'] },
    barril: { nombre: 'suelto-barril', x: p.x + bx * Math.cos(mira) + bz * Math.sin(mira), z: p.z - bx * Math.sin(mira) + bz * Math.cos(mira), giro: a },
  }
}
const llenan = [llenando(PILA_E, 70, 'azul', 1), llenando(PILA_E, 170, 'rojo', 0.97), llenando(PILA_O, 105, 'morado', 1.02)]
const Q = datos.paseo
const { x: MX, z: MZ } = datos.monumento
export const AGUADORES = {
  quietos: [
    ...llenan.map((l) => l.persona),
    // esperan su turno conversando
    { ...junto(PILA_E, 118, 3.3), mira: 1.2, clip: 'espera', color: 'rosado', escala: 0.93, ver: ['mujer', 'rebozo', 'pondo'] },
    { ...junto(PILA_E, 92, 3.5), mira: -1.5, clip: 'idle', color: 'morado', escala: 1, ver: ['hombre', 'poncho', 'balde'] },
    { ...junto(PILA_O, 62, 3.2), mira: -2.2, clip: 'espera', color: 'vino', escala: 0.95, ver: ['mujer', 'rebozo', 'pondo'] },
  ],
  cargadores: [
    // de la pila al paseo, por el costado de la Catedral hasta el museo
    { camino: [[PILA_E[0] + 1.6, PILA_E[1] + 3.4], [PILA_E[0] + 2.4, MZ + Q + 0.6], [MX + Q + 0.6, MZ + Q + 0.6], [MX + Q + 0.6, MZ - Q], [6, MZ - Q]], inicio: 4, color: 'azul', escala: 1, ver: ['hombre', 'poncho', 'carga'] },
    // por el lado del Palacio Arzobispal
    { camino: [[PILA_O[0] - 1.4, PILA_O[1] + 3.4], [PILA_O[0] - 2, MZ + Q + 0.6], [MX - Q - 0.6, MZ + Q + 0.6], [MX - Q - 0.6, MZ - Q], [-8, MZ - Q]], inicio: 40, color: 'rojo', escala: 0.98, ver: ['hombre', 'poncho', 'carga-pondo'] },
  ],
  sueltos: [
    ...llenan.map((l) => l.barril),
    { nombre: 'suelto-pondo', ...junto(PILA_E, 40, 2.75) },
    { nombre: 'suelto-jarro', ...junto(PILA_E, 50, 3.1), giro: 1 },
    { nombre: 'suelto-balde', ...junto(PILA_E, 148, 2.7) },
    { nombre: 'suelto-barril', ...junto(PILA_O, 40, 2.7), giro: 2 },
    { nombre: 'suelto-pondo', ...junto(PILA_O, 138, 2.8), giro: 2 },
    { nombre: 'suelto-balde', ...junto(PILA_O, 146, 3.2), giro: 1 },
  ],
}

export const OBSTACULOS_PLAZA = (() => {
  const o = [{ x: MONUMENTO.x, z: MONUMENTO.z, r: datos.monumento.radio + CUERPO }]
  // muros con grosor: corriendo con pocos cuadros por segundo, un paso puede ser de 40 cm y atravesar uno delgado
  const muro = (ax, az, bx, bz, r = 0.3 + CUERPO) => o.push({ ax, az: az + DZ, bx, bz: bz + DZ, r })
  // los ocho jardines en cuña: su contorno (con el bordillo)
  for (const j of datos.jardines) j.forEach(([ax, az], i) => muro(ax, az, ...j[(i + 1) % j.length], 0.15 + CUERPO))
  for (const [x, z] of datos.fuentes) o.push({ x, z: z + DZ, r: 2.0 + CUERPO })
  for (const p of AGUADORES.quietos) o.push({ x: p.x, z: p.z + DZ, r: 0.3 + CUERPO })
  for (const p of AGUADORES.sueltos) o.push({ x: p.x, z: p.z + DZ, r: 0.2 + CUERPO })
  // Catedral: el borde del atrio (menos la escalinata), sus extremos, la fachada, la portada y el campanario
  const C = CATEDRAL
  const abre = C.portada - C.radio + 0.8
  const cierra = C.portada + C.radio - 0.8
  muro(C.atrio, C.z0, C.atrio, abre)
  muro(C.atrio, cierra, C.atrio, C.z1)
  muro(C.atrio, C.z0, C.muro, C.z0)
  muro(C.atrio, C.z1, C.muro, C.z1)
  muro(C.muro, C.z0, C.muro, C.portada - 5)
  muro(C.muro, C.portada + 5, C.muro, C.z1 - 7)
  muro(C.muro - 1, C.z1 - 7, C.muro - 1, C.z1) // campanario
  muro(C.muro - 2, C.portada - 5, C.muro - 2, C.portada + 5) // portada
  muro(C.muro - 2, C.portada - 5, C.muro, C.portada - 5)
  muro(C.muro - 2, C.portada + 5, C.muro, C.portada + 5)
  for (const s of [-1, 1]) muro(C.atrio - 1.2, C.portada + s * (C.radio - 0.1), C.atrio, C.portada + s * (C.radio - 0.1))
  for (const [x, z] of datos.cafes) o.push({ x, z: z + DZ, r: 1.25 + CUERPO })
  for (const [ax, az, bx, bz] of datos.frentes) muro(ax, az, bx, bz)
  return o
})()

// Altura del piso: la del museo y la plaza (edificio.js), más el atrio y la escalinata de la Catedral
const PISO_PLAZA = datos.piso
export function alturaPisoPlaza(x, zEscena) {
  const C = CATEDRAL
  const z = zEscena - DZ
  if (x >= C.atrio && x <= C.muro && z >= C.z0 && z <= C.z1) return PISO_PLAZA + C.alto
  const r = Math.hypot(x - C.atrio, z - C.portada)
  if (x < C.atrio && r < C.radio) {
    const grada = Math.min(C.gradas - 1, Math.floor((C.radio - r) / C.paso))
    return PISO_PLAZA + (C.alto * (grada + 1)) / C.gradas
  }
  return alturaPiso(x, zEscena)
}
