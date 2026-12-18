import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import Avatar from './Avatar.jsx'

// Mayordomo del museo, en el vestíbulo, junto al portón (lado oeste): mira a quien entra y, al acercarse, hace una
// reverencia. Va donde estaba el mostrador con la laptop. Todavía no habla: su texto iría primero en el guion.
const X = -3.2 // en la planta: a 0,8 m de la pared oeste del vestíbulo (x = -4)
const Z = 17.3
const CERCA = 3.6 // metros a los que saluda
const LEJOS = 6 // y a los que se olvida, para volver a saludar
export const OBSTACULO_MAYORDOMO = { x: X, z: Z + DZ, r: 0.3 + 0.25 }
const yo = new THREE.Vector3()

export default function Mayordomo() {
  const cerca = useRef(false)
  const [saludos, setSaludos] = useState(0)
  useFrame((s) => {
    const cam = s.gl.xr.isPresenting ? s.gl.xr.getCamera() : s.camera
    cam.getWorldPosition(yo)
    const d = Math.hypot(yo.x - X, yo.z - Z - DZ)
    if (!cerca.current && d < CERCA) {
      cerca.current = true
      setSaludos((n) => n + 1)
    } else if (cerca.current && d > LEJOS) cerca.current = false
  })
  return (
    <group position={[X, 0, Z + DZ]} rotation={[0, Math.PI / 2, 0]}>
      <Avatar estilo="mayordomo" mirar saludar={saludos} />
    </group>
  )
}
