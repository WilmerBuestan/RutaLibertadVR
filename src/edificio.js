// El edificio del museo: datos de src/data/planta.json (scripts/planta-museo.py).
// Aquí salen las paredes que no se atraviesan (para Jugador.jsx) y la altura del piso (adentro, gradas, plaza).
//
// La planta tiene el centro de la rotonda en (0, 0). El visitante empieza en el origen de la escena, mirando al
// norte (-z), en la rotonda y frente al pedestal: por eso el edificio se corre DZ metros. Todo lo que sale de aquí
// ya está en coordenadas de la escena.
import planta from './data/planta.json'

export { planta }
export const DZ = -4.5 // el centro de la rotonda queda 4,5 m delante del visitante
const CUERPO = 0.25 // el visitante, de radio

// Paredes como segmentos { ax, az, bx, bz, r }: el visitante no puede acercarse a menos de r de la línea.
// Los vanos de paso (2 m de alto o más) quedan libres; las ventanas no se cruzan.
export const OBSTACULOS_EDIFICIO = (() => {
  const o = []
  for (const m of planta.muros) {
    const [x0, z0] = m.de
    const [x1, z1] = m.a
    const L = Math.hypot(x1 - x0, z1 - z0)
    const ux = (x1 - x0) / L
    const uz = (z1 - z0) / L
    const tramo = (a, b) =>
      b - a > 0.01 && o.push({ ax: x0 + ux * a, az: z0 + uz * a + DZ, bx: x0 + ux * b, bz: z0 + uz * b + DZ, r: m.grosor / 2 + CUERPO })
    let corte = 0
    for (const v of [...m.vanos].sort((p, q) => p.d - q.d)) {
      if (v.alto < 2 || v.desde > 0) continue
      tramo(corte, v.d - v.ancho / 2)
      corte = v.d + v.ancho / 2
    }
    tramo(corte, L)
  }
  for (const [x, z] of planta.columnas.puntos) o.push({ x, z: z + DZ, r: planta.columnas.radio + 0.14 + CUERPO })
  o.push({ x: planta.pedestal.x, z: planta.pedestal.z + DZ, r: planta.pedestal.radio + 0.35 + CUERPO })
  return o
})()

// Altura del piso bajo el visitante: el museo está sobre una plataforma; afuera, la plaza está 60 cm más abajo y
// las gradas de la entrada bajan de a poco.
const { gradas: G, vestibulo: VE, galerias: GA, armeria: AR } = planta
const enCaja = (b, x, z, m = 0.6) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m
function sobrePlataforma(x, z) {
  if (Math.hypot(x, z) < planta.rotonda.apotema / Math.cos(Math.PI / 8) + 0.6) return true
  if (Math.abs(x) < VE.x1 + 0.6 && z > 0 && z < VE.z1 + 0.6) return true // vestíbulo y paso sur
  if (enCaja(GA, x, z) || enCaja(AR, x, z)) return true
  if (Math.abs(z) < 2.2 && Math.abs(x) < AR.x0 + 0.6) return true // pasos este y oeste
  return false
}
export function alturaPiso(x, zEscena) {
  const z = zEscena - DZ
  if (Math.abs(x) < G.x1 && z > G.z0 && z < G.z1) return -G.alto * ((z - G.z0) / (G.z1 - G.z0))
  return sobrePlataforma(x, z) && z <= G.z0 ? 0 : -G.alto
}
