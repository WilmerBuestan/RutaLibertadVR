import { useMemo } from 'react'
import * as THREE from 'three'

// Piezas de interfaz en 3D con esquinas redondeadas (paneles, botones, tarjetas).
// Son planos (ShapeGeometry): baratos de dibujar en las gafas.

// Rectángulo de ancho × alto centrado en (0,0), con esquinas de radio r
export function rectRedondeado(ancho, alto, r) {
  r = Math.min(r, ancho / 2, alto / 2)
  const x = -ancho / 2
  const y = -alto / 2
  const s = new THREE.Shape()
  s.moveTo(x + r, y)
  s.lineTo(x + ancho - r, y)
  s.quadraticCurveTo(x + ancho, y, x + ancho, y + r)
  s.lineTo(x + ancho, y + alto - r)
  s.quadraticCurveTo(x + ancho, y + alto, x + ancho - r, y + alto)
  s.lineTo(x + r, y + alto)
  s.quadraticCurveTo(x, y + alto, x, y + alto - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  const g = new THREE.ShapeGeometry(s, 6)
  // UV de 0 a 1 en todo el rectángulo, para poder ponerle una imagen
  const pos = g.attributes.position
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - x) / ancho
    uv[i * 2 + 1] = (pos.getY(i) - y) / alto
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

export function useRectRedondeado(ancho, alto, r) {
  const g = useMemo(() => rectRedondeado(ancho, alto, r), [ancho, alto, r])
  return g
}

/**
 * Panel de vidrio oscuro con borde fino dorado. Centrado en (0,0) y mirando a +Z.
 * Lo de encima debe ir en z > 0.004.
 */
export function Panel({ ancho, alto, radio = 0.06, color = '#1c1712', opacidad = 0.86, borde = '#c9a45a', ...props }) {
  const fondo = useRectRedondeado(ancho, alto, radio)
  const marco = useRectRedondeado(ancho + 0.012, alto + 0.012, radio + 0.006)
  return (
    <group {...props}>
      {borde && (
        <mesh geometry={marco} position={[0, 0, -0.002]}>
          <meshBasicMaterial color={borde} transparent opacity={0.7} depthWrite={false} />
        </mesh>
      )}
      <mesh geometry={fondo}>
        <meshBasicMaterial color={color} transparent opacity={opacidad} depthWrite={false} />
      </mesh>
    </group>
  )
}
