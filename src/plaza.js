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

export const OBSTACULOS_PLAZA = (() => {
  const o = [{ x: MONUMENTO.x, z: MONUMENTO.z, r: datos.monumento.radio + CUERPO }]
  // muros con grosor: corriendo con pocos cuadros por segundo, un paso puede ser de 40 cm y atravesar uno delgado
  const muro = (ax, az, bx, bz, r = 0.3 + CUERPO) => o.push({ ax, az: az + DZ, bx, bz: bz + DZ, r })
  // los ocho jardines en cuña: su contorno (con el bordillo)
  for (const j of datos.jardines) j.forEach(([ax, az], i) => muro(ax, az, ...j[(i + 1) % j.length], 0.15 + CUERPO))
  for (const [x, z] of datos.fuentes) o.push({ x, z: z + DZ, r: 2.0 + CUERPO })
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
