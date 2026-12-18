import { useMemo } from 'react'
import { Text, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../store.js'
import { FONT, FONT_BOLD } from '../fonts.js'
import Boton3D from './Boton3D.jsx'
import { Panel } from './ui3d.jsx'
import datos from '../data/salon.json'

// Salón de época: escaneo 3D del salón de Caspar Herman Storm en Ladegården (Tidvis, CC BY 4.0), un salón
// neoclásico con molduras doradas, puertas dobles, lámpara de cristal, estufa de hierro, sillas, sofá y retratos.
// Se entra por la puerta «Salón de época» del vestíbulo. El escaneo ya trae su luz (es una foto), así que se dibuja
// sin luces (MeshBasicMaterial): se ve igual que la foto y es lo más barato para las gafas.
// Medidas, caja para caminar y muebles: src/data/salon.json (scripts/salon.py).
const RUTA = `${import.meta.env.BASE_URL}modelos/salon.glb`
const CUERPO = 0.25

export const SALON = {
  caja: datos.caja,
  // cada celda de la grilla con un mueble es un círculo que no se atraviesa
  obstaculos: datos.obstaculos.map(([x, z]) => ({ x, z, r: datos.paso * 0.6 + CUERPO })),
}

export default function Salon() {
  const { scene } = useGLTF(RUTA)
  const ir = useStore((s) => s.ir)
  useMemo(
    () =>
      scene.traverse((o) => {
        if (!o.isMesh) return
        const map = o.material.map
        o.material.dispose()
        o.material = new THREE.MeshBasicMaterial({ map, toneMapped: false })
        o.raycast = () => null
      }),
    [scene],
  )
  const [mx, my, mz] = datos.modelo
  const norte = datos.caja.z0 - 0.2
  return (
    <group>
      <group position={[mx, my, mz]}>
        <primitive object={scene} rotation={[0, datos.giro, 0]} />
      </group>
      {/* luz suave para los botones y letreros (el salón no la necesita) */}
      <ambientLight intensity={1.2} />
      {/* letrero al llegar, a la izquierda */}
      <group position={[-0.85, 1.55, -1.6]} rotation={[0, 0.35, 0]}>
        <Panel ancho={1.1} alto={0.5} />
        <Text font={FONT_BOLD} fontSize={0.065} position={[0, 0.16, 0.01]} color="#f1dca6" anchorX="center">
          Salón de época
        </Text>
        <Text
          font={FONT}
          fontSize={0.036}
          maxWidth={0.98}
          lineHeight={1.3}
          position={[0, 0.07, 0.01]}
          color="#f4efe3"
          anchorX="center"
          anchorY="top"
          textAlign="center"
        >
          Un salón neoclásico como los que conocieron los próceres: molduras doradas, puertas dobles, lámpara de
          cristal, estufa de hierro y retratos. Escaneo 3D del salón de Caspar Herman Storm, Ladegården (Tidvis).
        </Text>
      </group>
      {/* para volver: detrás de donde se llega y en la pared del fondo */}
      <Boton3D texto="Volver al museo" ancho={0.62} alto={0.14} size={0.045} position={[0, 1.35, datos.caja.z1 + 0.2]} rotation={[0, Math.PI, 0]} onClick={() => ir('museo')} />
      <Boton3D texto="Volver al museo" ancho={0.62} alto={0.14} size={0.045} position={[0, 1.35, norte]} onClick={() => ir('museo')} />
    </group>
  )
}

// sin preload: pesa 8 MB y se baja recién al entrar, para no demorar el museo
