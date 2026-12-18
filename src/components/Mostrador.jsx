import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'

// Mostrador de informes en el vestíbulo, junto al portón (lado oeste), con la laptop del museo
// (recursos-fuente/modelos/plaza grande/laptop → scripts/laptop.py → public/modelos/laptop.glb).
const LAPTOP = `${import.meta.env.BASE_URL}modelos/laptop.glb`
const X = -3.25 // en la planta: a 0,75 m de la pared oeste del vestíbulo (x = -4)
const Z = 17.3
const LARGO = 1.5
export const OBSTACULO_MOSTRADOR = { ax: X, az: Z - LARGO / 2 + DZ, bx: X, bz: Z + LARGO / 2 + DZ, r: 0.3 + 0.25 }

function Laptop(props) {
  const { scene } = useGLTF(LAPTOP)
  // la textura de la pantalla que trae el modelo es la de la carcasa: se cambia por una pantalla encendida
  const copia = useMemo(() => {
    const c = scene.clone()
    c.traverse((o) => {
      if (o.isMesh && o.material.name.startsWith('Lowpoly_Screen')) o.material = new THREE.MeshBasicMaterial({ color: '#3d6fa8' })
    })
    return c
  }, [scene])
  return <primitive object={copia} {...props} />
}

export default function Mostrador() {
  return (
    <group position={[X, 0, Z + DZ]}>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[0.55, 1.0, LARGO]} />
        <meshStandardMaterial color="#6a4528" roughness={0.7} />
      </mesh>
      <mesh position={[0.02, 1.02, 0]}>
        <boxGeometry args={[0.65, 0.04, LARGO + 0.08]} />
        <meshStandardMaterial color="#3a2414" roughness={0.5} />
      </mesh>
      {/* la pantalla mira al visitante que entra (al este) */}
      <Laptop position={[0, 1.04, -0.25]} rotation={[0, Math.PI, 0]} />
    </group>
  )
}

useGLTF.preload(LAPTOP)
