import { Component, Suspense, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Text, useGLTF } from '@react-three/drei'
import { useStore } from '../store.js'
import { FONT } from '../fonts.js'
import Avatar from './Avatar.jsx'
import { MarcoCuadro } from './Cuadro.jsx'
import { useExiste } from '../existe.js'

// Posición en el piso: az grados (0 = al frente), r metros, y altura.
export const polar = (az, r, y = 0) => {
  const a = THREE.MathUtils.degToRad(az)
  return [r * Math.sin(a), y, -r * Math.cos(a)]
}
const mirarAlCentro = (az) => [0, -THREE.MathUtils.degToRad(az), 0]

function texturaMadera() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  const tonos = ['#7a5230', '#6e4a2b', '#835a36', '#74502f']
  const ancho = 64
  for (let i = 0; i < 8; i++) {
    g.fillStyle = tonos[i % tonos.length]
    g.fillRect(i * ancho, 0, ancho, 512)
    g.strokeStyle = 'rgba(0,0,0,0.35)'
    g.strokeRect(i * ancho, 0, ancho, 512)
    g.strokeStyle = 'rgba(0,0,0,0.12)'
    for (let y = 20; y < 512; y += 38) {
      g.beginPath()
      g.moveTo(i * ancho + 6, y + (i % 3) * 5)
      g.lineTo(i * ancho + ancho - 6, y + (i % 3) * 5 + 3)
      g.stroke()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 3)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Cuadro({ sitioId, item }) {
  const abrirInfo = useStore((s) => s.abrirInfo)
  const [hover, setHover] = useState(false)
  const y = item.y ?? 1.35
  return (
    <group position={polar(item.az, item.r)} rotation={mirarAlCentro(item.az)}>
      {/* Caballete */}
      <mesh position={[-0.35, 0.65, -0.12]} rotation={[0.18, 0, 0.05]}>
        <cylinderGeometry args={[0.025, 0.025, 1.35, 8]} />
        <meshStandardMaterial color="#4a3320" />
      </mesh>
      <mesh position={[0.35, 0.65, -0.12]} rotation={[0.18, 0, -0.05]}>
        <cylinderGeometry args={[0.025, 0.025, 1.35, 8]} />
        <meshStandardMaterial color="#4a3320" />
      </mesh>
      <mesh position={[0, 0.6, -0.3]} rotation={[-0.35, 0, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 1.25, 8]} />
        <meshStandardMaterial color="#4a3320" />
      </mesh>
      <mesh position={[0, y - 0.47, -0.02]}>
        <boxGeometry args={[0.95, 0.04, 0.08]} />
        <meshStandardMaterial color="#4a3320" />
      </mesh>
      <group
        position={[0, y, 0]}
        rotation={[-0.06, 0, 0]}
        scale={hover ? 1.04 : 1}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
        }}
        onPointerOut={() => setHover(false)}
      >
        <MarcoCuadro
          archivo={item.archivo}
          titulo={item.titulo}
          alto={0.62}
          lampara={false}
          placa={false}
          hover={hover}
          onClick={() => abrirInfo(sitioId, item.id)}
        />
      </group>
    </group>
  )
}

// Mueble u objeto en glTF: public/modelos/<archivo>. Si falta, no dibuja nada.
function ModeloGLB({ archivo, escala = 1 }) {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}modelos/${archivo}`, false, true)
  const copia = useMemo(() => scene.clone(), [scene])
  return <primitive object={copia} scale={escala} />
}

function ItemModelo({ item }) {
  const hay = useExiste(`${import.meta.env.BASE_URL}modelos/${item.archivo}`)
  if (!hay) return null
  return (
    <group position={polar(item.az, item.r, item.y ?? 0)} rotation={[0, -THREE.MathUtils.degToRad(item.az + (item.giro ?? 0)), 0]}>
      <SinErrores>
        <Suspense fallback={null}>
          <ModeloGLB archivo={item.archivo} escala={item.escala} />
        </Suspense>
      </SinErrores>
    </group>
  )
}

class SinErrores extends Component {
  state = { fallo: false }
  static getDerivedStateFromError() {
    return { fallo: true }
  }
  componentDidCatch() {}
  render() {
    return this.state.fallo ? null : this.props.children
  }
}

function Mesa({ az = 0, r = 1.9 }) {
  const pata = (x, z) => (
    <mesh position={[x, 0.4, z]}>
      <boxGeometry args={[0.07, 0.8, 0.07]} />
      <meshStandardMaterial color="#4a3320" />
    </mesh>
  )
  return (
    <group position={polar(az, r)}>
      <mesh position={[0, 0.82, 0]}>
        <boxGeometry args={[1.7, 0.06, 0.85]} />
        <meshStandardMaterial color="#6e4a2b" />
      </mesh>
      {pata(-0.78, -0.36)}
      {pata(0.78, -0.36)}
      {pata(-0.78, 0.36)}
      {pata(0.78, 0.36)}
      {/* Maqueta provisional: loma, camino y fichas de los dos bandos */}
      <mesh position={[0, 0.98, 0]}>
        <coneGeometry args={[0.38, 0.26, 24]} />
        <meshStandardMaterial color="#6b5a3a" />
      </mesh>
      <mesh position={[0.1, 0.86, 0.28]} rotation={[-0.5, 0.3, 0]}>
        <boxGeometry args={[0.08, 0.01, 0.45]} />
        <meshStandardMaterial color="#c9b98a" />
      </mesh>
      {[-0.55, -0.45, -0.35].map((x) => (
        <mesh key={x} position={[x, 0.89, 0.2]}>
          <boxGeometry args={[0.06, 0.06, 0.06]} />
          <meshStandardMaterial color="#2a5aa8" />
        </mesh>
      ))}
      {[0.35, 0.45, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.89, -0.05]}>
          <boxGeometry args={[0.06, 0.06, 0.06]} />
          <meshStandardMaterial color="#b83a3a" />
        </mesh>
      ))}
      <Text font={FONT} fontSize={0.07} position={[0, 1.4, 0]} color="#F4F0E6" outlineWidth={0.005} outlineColor="#000" anchorX="center">
        Maqueta de la batalla (provisional)
      </Text>
    </group>
  )
}

function Farol({ az, r }) {
  return (
    <group position={polar(az, r)}>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.03, 0.04, 1.2, 8]} />
        <meshStandardMaterial color="#2b2b2b" />
      </mesh>
      <mesh position={[0, 1.25, 0]}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={2} />
      </mesh>
    </group>
  )
}

function Planta({ az, r }) {
  return (
    <group position={polar(az, r)}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.22, 0.17, 0.4, 16]} />
        <meshStandardMaterial color="#8a4b32" />
      </mesh>
      <mesh position={[0, 0.65, 0]}>
        <sphereGeometry args={[0.32, 16, 16]} />
        <meshStandardMaterial color="#2f6b3a" />
      </mesh>
    </group>
  )
}

function Baranda({ radio = 4.1 }) {
  const postes = useMemo(() => Array.from({ length: 32 }, (_, i) => (i / 32) * Math.PI * 2), [])
  return (
    <group>
      {postes.map((a) => (
        <mesh key={a} position={[Math.sin(a) * radio, 0.5, Math.cos(a) * radio]}>
          <cylinderGeometry args={[0.03, 0.03, 1.0, 6]} />
          <meshStandardMaterial color="#4a3320" />
        </mesh>
      ))}
      <mesh position={[0, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radio, 0.035, 8, 96]} />
        <meshStandardMaterial color="#5a3d26" />
      </mesh>
      <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radio, 0.02, 8, 96]} />
        <meshStandardMaterial color="#5a3d26" />
      </mesh>
    </group>
  )
}

// Salón mirador: terraza de madera alrededor del visitante, con la foto 360° de fondo.
export default function Escenario({ sitio }) {
  const abrirInfo = useStore((s) => s.abrirInfo)
  const madera = useMemo(() => texturaMadera(), [])
  const items = sitio.escenario?.items ?? []
  return (
    <group>
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 5, 2]} intensity={1.2} color="#ffd9a8" />

      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4.2, 64]} />
        <meshStandardMaterial map={madera} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[1.7, 48]} />
        <meshStandardMaterial color="#6e2a2a" />
      </mesh>

      <Baranda />
      <Mesa az={0} r={2.0} />
      <Farol az={-28} r={3.9} />
      <Farol az={28} r={3.9} />
      <Farol az={152} r={3.9} />
      <Farol az={-152} r={3.9} />
      <Planta az={-100} r={3.5} />
      <Planta az={100} r={3.5} />

      {items.map((it) =>
        it.tipo === 'cuadro' ? (
          <Cuadro key={it.id} sitioId={sitio.id} item={it} />
        ) : it.tipo === 'modelo' ? (
          <ItemModelo key={it.id} item={it} />
        ) : (
          <Avatar
            key={it.id}
            estilo={it.estilo ?? 'soldado'}
            nombre={it.nombre}
            voz={it.voz}
            mirar
            position={polar(it.az, it.r)}
            rotation={mirarAlCentro(it.az)}
            onClick={() => abrirInfo(sitio.id, it.id)}
          />
        )
      )}
    </group>
  )
}
