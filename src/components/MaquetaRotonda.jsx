import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { DZ } from '../edificio.js'
import { preparar } from '../mate.js'
import { alternar } from '../voz.js'
import { loc } from '../data/locuciones.js'
import { MAQUETA_ROTONDA } from '../data/sitios.js'
import { Ficha } from './EspadaBolivar.jsx'

// Maqueta del Hemiciclo de la Rotonda de Guayaquil (encuentro de Bolívar y San Martín), en el vestíbulo, junto a la
// pared este y entre las dos puertas de servicio. Mira al oeste, hacia quien entra.
// Modelo de Jzero_95 (CC BY) recortado con scripts/maqueta-rotonda.py: mide 1,05 m de ancho.
const RUTA = `${import.meta.env.BASE_URL}modelos/maqueta-rotonda.glb`
const X = 3.75 // en la planta: el vestíbulo llega a x = 4,75
const Z = 15.1
const ALTO = 0.8 // tapa del pedestal
const FICHA = { lado: 1.05, frente: 0.45 } // a la derecha de la maqueta, vista de frente
export const OBSTACULOS_MAQUETA = [
  { ax: X, az: Z - 0.25 + DZ, bx: X, bz: Z + 0.25 + DZ, r: 0.65 + 0.25 },
  { x: X - FICHA.frente, z: Z + FICHA.lado + DZ, r: 0.2 + 0.25 },
]

export default function MaquetaRotonda() {
  const { scene } = useGLTF(RUTA)
  const modelo = useMemo(() => {
    const c = scene.clone(true)
    preparar(c, 0.3) // poca luz propia: con más, el mármol se quemaba y perdía el relieve
    return c
  }, [scene])
  return (
    <group position={[X, 0, Z + DZ]} rotation={[0, -Math.PI / 2, 0]}>
      <group
        onClick={(e) => {
          e.stopPropagation()
          alternar(loc.item(MAQUETA_ROTONDA))
        }}
      >
        <mesh position={[0, ALTO / 2 - 0.02, 0]}>
          <boxGeometry args={[1.15, ALTO - 0.04, 1.25]} />
          <meshStandardMaterial color="#6a4528" roughness={0.7} />
        </mesh>
        <mesh position={[0, ALTO - 0.02, 0]}>
          <boxGeometry args={[1.25, 0.04, 1.35]} />
          <meshStandardMaterial color="#3a2414" roughness={0.5} />
        </mesh>
      </group>
      <primitive object={modelo} position={[0, ALTO, 0]} />
      <Ficha it={MAQUETA_ROTONDA} position={[FICHA.lado, 1.0, FICHA.frente]} rotation={[0, -0.3, 0]} />
    </group>
  )
}
