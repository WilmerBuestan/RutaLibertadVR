// El edificio del museo (etapa 1, en bloques): datos de src/data/planta.json (scripts/planta-museo.py).
// Aquí salen las paredes que no se atraviesan, para Jugador.jsx.
import planta from './data/planta.json'

export { planta }
const CUERPO = 0.25 // el visitante, de radio

// Paredes como segmentos { ax, az, bx, bz, r }: el visitante no puede acercarse a menos de r de la línea.
// Los vanos de paso (2 m de alto o más) quedan libres.
export const OBSTACULOS_EDIFICIO = (() => {
  const o = []
  for (const m of planta.muros) {
    const [x0, z0] = m.de
    const [x1, z1] = m.a
    const L = Math.hypot(x1 - x0, z1 - z0)
    const ux = (x1 - x0) / L
    const uz = (z1 - z0) / L
    const tramo = (a, b) => b - a > 0.01 && o.push({ ax: x0 + ux * a, az: z0 + uz * a, bx: x0 + ux * b, bz: z0 + uz * b, r: m.grosor / 2 + CUERPO })
    let corte = 0
    for (const v of [...m.vanos].sort((p, q) => p.d - q.d)) {
      if (v.alto < 2 || v.desde > 0) continue // las ventanas no se cruzan
      tramo(corte, v.d - v.ancho / 2)
      corte = v.d + v.ancho / 2
    }
    tramo(corte, L)
  }
  for (const [x, z] of planta.columnas.puntos) o.push({ x, z, r: planta.columnas.radio + CUERPO })
  o.push({ x: planta.pedestal.x, z: planta.pedestal.z, r: planta.pedestal.radio + CUERPO })
  return o
})()
