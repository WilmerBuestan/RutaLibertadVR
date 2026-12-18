// La Plaza Grande alrededor del museo (scripts/calle-museo.py → public/modelos/calle.glb), en coordenadas de la
// escena: hasta dónde se camina, qué no se atraviesa (el monumento, los setos, la Catedral, los cafés) y la altura
// del piso (las gradas de la Catedral se suben).
import { DZ, alturaPiso } from './edificio.js'

const CUERPO = 0.25
// De casa a casa (x) y del museo a la terraza del Palacio de Carondelet (z = 67 en la planta)
export const PLAZA = { x0: -38.2, x1: 38.2, z0: -28.2 + DZ, z1: 66.6 + DZ }
export const MONUMENTO = { x: 0, z: 47 + DZ }
// Catedral (en la planta): atrio de x = 34 a 40, z 17..65, 2,2 m sobre la plaza; escalinata redonda de 8 gradas
// frente a la portada (z = 33), de 6,2 m de radio; la portada sobresale hasta x = 38 (z 28..38).
export const CATEDRAL = { portada: 33, atrio: 34, muro: 40, z0: 17, z1: 65, alto: 2.2, radio: 6.2, gradas: 8, paso: 0.42 }
const PISO_PLAZA = -0.6
// Cafés frente al Palacio Arzobispal (scripts/calle-museo.py, CAFES)
const CAFES = [22, 26.5, 31, 54, 58.5, 63].map((z) => [-34.6, z])

export const OBSTACULOS_PLAZA = (() => {
  const o = [{ x: MONUMENTO.x, z: MONUMENTO.z, r: 8 + CUERPO }] // gradas de 15 m (el círculo corta un poco las esquinas)
  // los cuatro jardines (x 10,5..25 y z ±4,5..17 alrededor del monumento), con su seto
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [x0, x1] = [sx * 10.5, sx * 25].sort((a, b) => a - b)
      const [z0, z1] = [MONUMENTO.z + sz * 4.5, MONUMENTO.z + sz * 17].sort((a, b) => a - b)
      const esq = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
      esq.forEach(([ax, az], i) => {
        const [bx, bz] = esq[(i + 1) % 4]
        o.push({ ax, az, bx, bz, r: 0.2 + CUERPO })
      })
    }
  // Catedral: el borde del atrio (menos la escalinata), sus extremos, la fachada y la portada
  const C = CATEDRAL
  const muro = (ax, az, bx, bz) => o.push({ ax, az: az + DZ, bx, bz: bz + DZ, r: CUERPO })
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
  // los costados de la escalinata, donde se junta con el atrio
  for (const s of [-1, 1]) muro(C.atrio - 1.2, C.portada + s * (C.radio - 0.1), C.atrio, C.portada + s * (C.radio - 0.1))
  for (const [x, z] of CAFES) o.push({ x, z: z + DZ, r: 1.25 + CUERPO })
  return o
})()

// Altura del piso: la del museo y la plaza (edificio.js), más el atrio y la escalinata de la Catedral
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
