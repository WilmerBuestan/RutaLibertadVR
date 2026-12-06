import { useState } from 'react'
import { Text } from '@react-three/drei'
import { FONT_BOLD } from '../fonts.js'
import { useRectRedondeado } from './ui3d.jsx'

// Botón en 3D con esquinas redondeadas. Funciona con rayo del control, mano y mouse.
export default function Boton3D({
  texto,
  ancho = 1.6,
  alto = 0.28,
  size = 0.09,
  color = '#2f5a45',
  colorHover = '#4c8f70',
  disabled = false,
  onClick,
  ...props
}) {
  const [hover, setHover] = useState(false)
  const forma = useRectRedondeado(ancho, alto, alto * 0.35)
  return (
    <group {...props}>
      <mesh
        geometry={forma}
        onClick={(e) => {
          e.stopPropagation()
          if (!disabled && onClick) onClick()
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
        }}
        onPointerOut={() => setHover(false)}
      >
        <meshBasicMaterial color={disabled ? '#444' : hover ? colorHover : color} />
      </mesh>
      <Text
        renderOrder={3}
        position={[0, 0, 0.005]}
        font={FONT_BOLD}
        fontSize={size}
        maxWidth={ancho - 0.1}
        textAlign="center"
        anchorX="center"
        anchorY="middle"
        color={disabled ? '#999' : '#F4F0E6'}
      >
        {texto}
      </Text>
    </group>
  )
}
