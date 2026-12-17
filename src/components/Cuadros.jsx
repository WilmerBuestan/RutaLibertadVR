import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { FONT_BOLD } from '../fonts.js'

// Contador de cuadros por segundo, pegado a la vista (abajo a la izquierda). Para medir en las gafas: con ?fps.
// Las Quest 2 dibujan a 72 por segundo; por debajo de 60 se nota y puede marear.
export default function Cuadros() {
  const g = useRef()
  const texto = useRef()
  const cuenta = useRef({ n: 0, t: 0, min: 999 })
  useFrame((s, dt) => {
    const c = s.gl.xr.isPresenting ? s.gl.xr.getCamera() : s.camera
    g.current.position.copy(c.getWorldPosition(g.current.position))
    g.current.quaternion.copy(c.getWorldQuaternion(g.current.quaternion))
    const k = cuenta.current
    k.n++
    k.t += dt
    if (dt > 0) k.min = Math.min(k.min, 1 / dt)
    if (k.t >= 1) {
      const fps = Math.round(k.n / k.t)
      texto.current.text = `${fps} cuadros/s (peor: ${Math.round(k.min)})`
      texto.current.color = fps >= 68 ? '#7CFC9A' : fps >= 55 ? '#FFD966' : '#FF7A7A'
      k.n = 0
      k.t = 0
      k.min = 999
    }
  })
  return (
    <group ref={g}>
      <Text ref={texto} font={FONT_BOLD} fontSize={0.03} position={[-0.18, -0.2, -0.6]} anchorX="left" outlineWidth={0.003} outlineColor="#000" renderOrder={10} material-depthTest={false}>
        …
      </Text>
    </group>
  )
}
