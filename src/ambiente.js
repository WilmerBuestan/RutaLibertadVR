// Hora del día del museo (src/data/ambiente.json): el mismo sol con que se horneó la luz del edificio
// (scripts/edificio-museo.py) ilumina el cielo, la calle y los personajes.
import ambiente from './data/ambiente.json'

const [x, y, z] = ambiente.sol // dirección hacia el sol: x al este, y arriba, z al sur
export const SOL = (distancia, v = [x, y, z]) => v.map((c) => c * distancia)
export const LUZ = ambiente.app
export default ambiente
