import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { Text } from '@react-three/drei'
import { FONT_BOLD } from '../fonts.js'
import { useStore } from '../store.js'
import { alternar, idDe } from '../voz.js'
import { useRectRedondeado } from './ui3d.jsx'

// Botón de reproducir: ▶ Escuchar / ■ Detener. Nada suena solo en la app; todo empieza con uno de estos botones.
// Con `redondo` es solo el círculo con el dibujo (para poner junto a un cuadro). El tamaño lo da `alto`, en metros.
// Los dibujos son geometría, no letras: la fuente no trae ▶ ni ■.
const VERDE = '#2f7a55'
const ROJO = '#a3403a'

export default function BotonPlay({ locuciones, redondo = false, alto = 0.09, texto = 'Escuchar', largo = 3.9, ...props }) {
  const id = idDe(locuciones)
  const sonando = useStore((s) => s.sonando === id)
  const [hover, setHover] = useState(false)
  const ancho = redondo ? alto : alto * largo
  const pildora = useRectRedondeado(ancho, alto, alto / 2)
  const forma = useMemo(() => (redondo ? new THREE.CircleGeometry(alto / 2, 40) : pildora), [redondo, alto, pildora])
  const triangulo = useMemo(() => {
    const k = alto * 0.24
    const s = new THREE.Shape()
    s.moveTo(-k * 0.7, k)
    s.lineTo(k * 1.1, 0)
    s.lineTo(-k * 0.7, -k)
    return new THREE.ShapeGeometry(s)
  }, [alto])
  const x = redondo ? 0 : -ancho / 2 + alto * 0.58
  const color = sonando ? ROJO : VERDE
  return (
    <group {...props}>
      <mesh
        geometry={forma}
        onClick={(e) => {
          e.stopPropagation()
          alternar(locuciones)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
        }}
        onPointerOut={() => setHover(false)}
      >
        <meshBasicMaterial color={hover ? '#e0a93a' : color} />
      </mesh>
      {sonando ? (
        <mesh position={[x, 0, 0.004]} raycast={() => null}>
          <planeGeometry args={[alto * 0.38, alto * 0.38]} />
          <meshBasicMaterial color="#fff" />
        </mesh>
      ) : (
        <mesh position={[x, 0, 0.004]} geometry={triangulo} raycast={() => null}>
          <meshBasicMaterial color="#fff" />
        </mesh>
      )}
      {!redondo && (
        <Text renderOrder={3} font={FONT_BOLD} fontSize={alto * 0.42} position={[alto * 0.4, 0, 0.005]} color="#fff" anchorX="center" anchorY="middle" raycast={() => null}>
          {sonando ? 'Detener' : texto}
        </Text>
      )}
    </group>
  )
}
