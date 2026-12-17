// La Plaza Grande alrededor del museo (scripts/calle-museo.py → public/modelos/calle.glb), en coordenadas de la
// escena: hasta dónde se camina y qué no se atraviesa (el monumento y los setos de los jardines).
import { DZ } from './edificio.js'

const CUERPO = 0.25
// De casa a casa (x) y del museo a la terraza del Palacio de Carondelet (z = 67 en la planta)
export const PLAZA = { x0: -38.2, x1: 38.2, z0: -28.2 + DZ, z1: 66.6 + DZ }
export const MONUMENTO = { x: 0, z: 47 + DZ }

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
  return o
})()
