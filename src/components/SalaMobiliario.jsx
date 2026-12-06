import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { Text } from '@react-three/drei'
import { MUSEO_CUADROS, SUCRE_MUSEO } from '../data/sitios.js'
import { loc } from '../data/locuciones.js'
import { useStore } from '../store.js'
import { hablar, callar } from '../voz.js'
import { FONT, FONT_BOLD } from '../fonts.js'
import { MarcoCuadro } from './Cuadro.jsx'
import Boton3D from './Boton3D.jsx'
import { Panel } from './ui3d.jsx'
import { SucreMuseo, MarianaMuseo, BolivarMuseo } from './Anfitrion.jsx'
import { AZ_ZONA, R_ZONA } from './ZonaTest.jsx'

// Mobiliario de la Sala de la Libertad: zócalo, cornisa, columnas, lámpara, galería de cuadros,
// bancas y vitrinas. Todo con primitivas y sin luces extra (rendimiento en las gafas).
// Para cambiar los cuadros: MUSEO_CUADROS en src/data/sitios.js y las imágenes en public/cuadros/.

export const RADIO_SALA = 6
const rad = THREE.MathUtils.degToRad
// Posición sobre el piso a az grados (0 = al frente, positivo a la derecha) y r metros
const polar = (az, r, y = 0) => [r * Math.sin(rad(az)), y, -r * Math.cos(rad(az))]
const haciaCentro = (az) => [0, -rad(az), 0]

// Dónde va el mobiliario (az en grados, r en metros). Lo usan el dibujo y las colisiones.
const COLUMNAS = [-80, -48, -16, 16, 48, 80, 98, -98]
const BANCAS = [
  { az: 155, r: 3.9 },
  { az: 205, r: 3.9 },
]
const VITRINAS = [
  { az: 95, r: 4.7 },
  { az: 196, r: 2.6 },
]

// Colisiones de la sala: círculos en el piso { x, z, r } que el visitante no puede atravesar (Jugador.jsx).
// El radio ya incluye el cuerpo del visitante (unos 25 cm). Los personajes no van aquí: ellos se hacen a un lado.
const CUERPO = 0.25
export const OBSTACULOS_MUSEO = (() => {
  const o = []
  const circulo = (az, r, radio, lado = 0) => {
    // lado: corrimiento a lo largo de la pared (tangente), en metros
    const a = rad(az)
    o.push({ x: r * Math.sin(a) + lado * Math.cos(a), z: -r * Math.cos(a) + lado * Math.sin(a), r: radio + CUERPO })
  }
  COLUMNAS.forEach((az) => circulo(az, RADIO_SALA - 0.22, 0.22))
  BANCAS.forEach(({ az, r }) => [-0.5, 0, 0.5].forEach((l) => circulo(az, r, 0.24, l)))
  VITRINAS.forEach(({ az, r }) => circulo(az, r, 0.42))
  // Zona de test: pedestal y atril del pasaporte (a la izquierda del pedestal, ver ZonaTest.jsx)
  circulo(AZ_ZONA, R_ZONA, 0.3)
  circulo(AZ_ZONA, R_ZONA - 0.2, 0.42, -1.0)
  // Panel del guía, al frente (Museo.jsx): 1,3 m de ancho a la altura de la cintura
  ;[-0.45, 0, 0.45].forEach((x) => o.push({ x, z: -1.75, r: 0.22 + CUERPO }))
  return o
})()

const CREMA = '#e9dfc9'
const MADERA = '#4a3320'
const MADERA_CLARA = '#6e4a2b'

function texturaPared() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#cdbd9f'
  g.fillRect(0, 0, 1024, 256)
  // Damasco sencillo: rombos tenues
  g.strokeStyle = 'rgba(120,95,60,0.18)'
  g.lineWidth = 2
  for (let x = 0; x < 1024; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      g.beginPath()
      g.moveTo(x + 32, y + 6)
      g.lineTo(x + 58, y + 32)
      g.lineTo(x + 32, y + 58)
      g.lineTo(x + 6, y + 32)
      g.closePath()
      g.stroke()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(6, 3)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function texturaPiso() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  // Baldosas en damero, tono barro y crema (piso colonial). Poco contraste y junta fina para que no
  // "vibre" a la distancia; cada baldosa con una variación leve de tono, como el barro cocido.
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453
      const k = (v - Math.floor(v) - 0.5) * 10
      g.fillStyle = (i + j) % 2 ? `rgb(${168 + k},${122 + k},${90 + k})` : `rgb(${214 + k},${196 + k},${164 + k})`
      g.fillRect(i * 64, j * 64, 64, 64)
    }
  }
  g.strokeStyle = 'rgba(70,45,25,0.18)'
  g.lineWidth = 1.5
  for (let i = 0; i <= 8; i++) {
    g.beginPath()
    g.moveTo(i * 64, 0)
    g.lineTo(i * 64, 512)
    g.moveTo(0, i * 64)
    g.lineTo(512, i * 64)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(6, 6)
  t.anisotropy = 8 // sin esto el damero se ve "serruchado" a lo lejos
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function ParedesYPiso() {
  const pared = useMemo(texturaPared, [])
  const piso = useMemo(texturaPiso, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[RADIO_SALA, 64]} />
        <meshStandardMaterial map={piso} roughness={0.7} />
      </mesh>
      {/* Pared con papel tapiz */}
      <mesh position={[0, 2, 0]}>
        <cylinderGeometry args={[RADIO_SALA, RADIO_SALA, 4, 64, 1, true]} />
        <meshStandardMaterial map={pared} side={THREE.BackSide} />
      </mesh>
      {/* Zócalo de madera y moldura */}
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[RADIO_SALA - 0.03, RADIO_SALA - 0.03, 0.9, 64, 1, true]} />
        <meshStandardMaterial color={MADERA_CLARA} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, 0.92, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RADIO_SALA - 0.04, 0.03, 6, 96]} />
        <meshStandardMaterial color={MADERA} />
      </mesh>
      {/* Cornisa */}
      <mesh position={[0, 3.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RADIO_SALA - 0.06, 0.09, 6, 96]} />
        <meshStandardMaterial color={CREMA} />
      </mesh>
      {/* Techo */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 4, 0]}>
        <circleGeometry args={[RADIO_SALA, 64]} />
        <meshStandardMaterial color="#e6dcc8" side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

function Columna({ az }) {
  return (
    <group position={polar(az, RADIO_SALA - 0.22)}>
      <mesh position={[0, 0.1, 0]}>
        <boxGeometry args={[0.42, 0.2, 0.42]} />
        <meshStandardMaterial color={CREMA} />
      </mesh>
      <mesh position={[0, 1.95, 0]}>
        <cylinderGeometry args={[0.13, 0.15, 3.5, 16]} />
        <meshStandardMaterial color={CREMA} roughness={0.7} />
      </mesh>
      <mesh position={[0, 3.75, 0]}>
        <boxGeometry args={[0.4, 0.16, 0.4]} />
        <meshStandardMaterial color={CREMA} />
      </mesh>
    </group>
  )
}

function Lampara() {
  const brazos = [0, 60, 120, 180, 240, 300]
  return (
    <group position={[0, 3.35, 0]}>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.6, 6]} />
        <meshStandardMaterial color="#2a2a2a" />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.55, 0.025, 8, 48]} />
        <meshStandardMaterial color="#b8913f" metalness={0.6} roughness={0.35} />
      </mesh>
      {brazos.map((a) => (
        <group key={a} position={polar(a, 0.55, 0.06)}>
          <mesh>
            <cylinderGeometry args={[0.02, 0.02, 0.12, 8]} />
            <meshStandardMaterial color="#f3ead6" />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <sphereGeometry args={[0.035, 10, 10]} />
            <meshBasicMaterial color="#ffe2a0" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Banca({ az, r }) {
  return (
    <group position={polar(az, r)} rotation={haciaCentro(az + 180)}>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[1.5, 0.07, 0.42]} />
        <meshStandardMaterial color={MADERA_CLARA} />
      </mesh>
      {[-0.65, 0.65].map((x) => (
        <mesh key={x} position={[x, 0.22, 0]}>
          <boxGeometry args={[0.08, 0.44, 0.38]} />
          <meshStandardMaterial color={MADERA} />
        </mesh>
      ))}
    </group>
  )
}

// Vitrina: pedestal, vidrio y un objeto dentro (réplica genérica, sin afirmar que sea pieza original)
function Vitrina({ az, r, titulo, children }) {
  return (
    <group position={polar(az, r)} rotation={haciaCentro(az)}>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[0.7, 1.0, 0.5]} />
        <meshStandardMaterial color={MADERA} />
      </mesh>
      <mesh position={[0, 1.01, 0]}>
        <boxGeometry args={[0.74, 0.03, 0.54]} />
        <meshStandardMaterial color="#b8913f" metalness={0.5} roughness={0.4} />
      </mesh>
      <group position={[0, 1.02, 0]}>{children}</group>
      <mesh position={[0, 1.27, 0]}>
        <boxGeometry args={[0.68, 0.5, 0.48]} />
        <meshStandardMaterial color="#cfe6ee" transparent opacity={0.18} roughness={0.05} depthWrite={false} />
      </mesh>
      <Text font={FONT} fontSize={0.045} maxWidth={0.65} textAlign="center" position={[0, 0.82, 0.26]} color="#F4F0E6" anchorX="center" anchorY="middle">
        {titulo}
      </Text>
    </group>
  )
}

function Sable() {
  return (
    <group rotation={[0, 0, Math.PI / 2]} position={[0, 0.06, 0]}>
      <mesh position={[0, 0.08, 0]} rotation={[0, 0, 0.04]}>
        <boxGeometry args={[0.025, 0.5, 0.005]} />
        <meshStandardMaterial color="#d8dde2" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, -0.18, 0]}>
        <boxGeometry args={[0.1, 0.02, 0.02]} />
        <meshStandardMaterial color="#b8913f" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.25, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.12, 8]} />
        <meshStandardMaterial color="#2a1a10" />
      </mesh>
    </group>
  )
}

function Quepis() {
  return (
    <group position={[0, 0.09, 0]}>
      <mesh>
        <cylinderGeometry args={[0.09, 0.1, 0.16, 20]} />
        <meshStandardMaterial color="#1f3a6b" />
      </mesh>
      <mesh position={[0, -0.075, 0.07]} rotation={[0.25, 0, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.01, 20, 1, false, -Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[0, 0.02, 0.1]}>
        <circleGeometry args={[0.025, 16]} />
        <meshStandardMaterial color="#d4af37" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  )
}

function CuadroGaleria({ c }) {
  const abrir = useStore((s) => s.abrirInfoMuseo)
  const [hover, setHover] = useState(false)
  return (
    <group position={polar(c.az, RADIO_SALA - 0.08, 1.85)} rotation={haciaCentro(c.az)}>
      <group
        scale={hover ? 1.03 : 1}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
        }}
        onPointerOut={() => setHover(false)}
      >
        <MarcoCuadro
          archivo={c.archivo}
          titulo={c.titulo}
          subtitulo={c.subtitulo}
          alto={0.8}
          hover={hover}
          onClick={() => {
            abrir(c.id)
            hablar(loc.item(c))
          }}
        />
      </group>
    </group>
  )
}

// Ficha del cuadro: un atril bajo, delante del cuadro y a 1 m de la pared, inclinado como una mesa de lectura.
// No sale frente al visitante: se lee al acercarse al cuadro (y la voz lo lee de todos modos).
const ANCHO_FICHA = 1.15
const LETRA_FICHA = 0.042
function PanelCuadro() {
  const id = useStore((s) => s.infoMuseo)
  const cerrar = useStore((s) => s.cerrarInfoMuseo)
  const c = MUSEO_CUADROS.find((x) => x.id === id)
  if (!c) return null
  // alto según el largo del texto (unos 44 caracteres por línea con esta letra)
  const lineas = Math.ceil((c.texto?.length ?? 0) / 44) + 1
  const alto = 0.28 + lineas * LETRA_FICHA * 1.3 + 0.14
  const izq = -ANCHO_FICHA / 2 + 0.06
  return (
    <group position={polar(c.az, RADIO_SALA - 1.0, 1.3)} rotation={haciaCentro(c.az)}>
      <group rotation={[-0.45, 0, 0]}>
        <group position={[0, -alto / 2, 0]}>
          <Panel ancho={ANCHO_FICHA} alto={alto} radio={0.05} position={[0, 0, -0.01]} />
          <Text renderOrder={2} font={FONT_BOLD} fontSize={0.055} maxWidth={ANCHO_FICHA - 0.12} position={[izq, alto / 2 - 0.05, 0]} anchorX="left" anchorY="top" color="#E8B84A">
            {c.titulo}
          </Text>
          <Text renderOrder={2} font={FONT} fontSize={0.036} maxWidth={ANCHO_FICHA - 0.12} position={[izq, alto / 2 - 0.13, 0]} anchorX="left" anchorY="top" color="#c9bfa8">
            {c.subtitulo}
          </Text>
          <Text renderOrder={2} font={FONT} fontSize={LETRA_FICHA} maxWidth={ANCHO_FICHA - 0.12} lineHeight={1.3} position={[izq, alto / 2 - 0.2, 0]} anchorX="left" anchorY="top" color="#F4F0E6">
            {c.texto}
          </Text>
          <Boton3D texto="Escuchar" ancho={0.34} alto={0.09} size={0.036} position={[-0.2, -alto / 2 + 0.08, 0.005]} onClick={() => hablar(loc.item(c))} />
          <Boton3D
            texto="Cerrar"
            ancho={0.34}
            alto={0.09}
            size={0.036}
            color="#7a3b3b"
            colorHover="#a85555"
            position={[0.2, -alto / 2 + 0.08, 0.005]}
            onClick={() => {
              callar()
              cerrar()
            }}
          />
        </group>
      </group>
    </group>
  )
}

export default function SalaMobiliario() {
  return (
    <group>
      <ParedesYPiso />
      {/* Columnas entre puertas y a los lados de la galería */}
      {COLUMNAS.map((az) => (
        <Columna key={az} az={az} />
      ))}
      <Lampara />

      {MUSEO_CUADROS.map((c) => (
        <CuadroGaleria key={c.id} c={c} />
      ))}
      <PanelCuadro />
      <mesh position={polar(180, RADIO_SALA - 0.2, 3.35)} rotation={haciaCentro(180)}>
        <planeGeometry args={[3.2, 0.3]} />
        <meshBasicMaterial color="#3a2a1c" />
      </mesh>
      <Text font={FONT_BOLD} fontSize={0.17} position={polar(180, RADIO_SALA - 0.21, 3.35)} rotation={haciaCentro(180)} color="#E8B84A" anchorX="center" anchorY="middle">
        Galería de la Independencia
      </Text>

      {/* Sucre de pie a un lado de su retrato (az 161,5): cuando te acercas, te saluda */}
      <SucreMuseo position={polar(171, 4.9)} rotation={haciaCentro(171)} onClick={() => hablar(loc.item(SUCRE_MUSEO))} />

      {/* Bolívar a un lado de su retrato (az 124,5), hacia su carta a Sucre; al tocarlo, la ficha de su cuadro */}
      <BolivarMuseo
        position={polar(133.5, 4.9)}
        rotation={haciaCentro(133.5)}
        onClick={() => {
          const c = MUSEO_CUADROS.find((x) => x.id === 'museo-bolivar')
          useStore.getState().abrirInfoMuseo(c.id)
          hablar(loc.item(c))
        }}
      />

      {/* Mariana Carcelén a la derecha de su retrato (az 198,5), mirando desde el centro. Todos los personajes de la
          galería van a la derecha de su cuadro: Sucre (161,5 → 171), Bolívar (124,5 → 133,5), Mariana (→ 208) */}
      <MarianaMuseo position={polar(208, 4.9)} rotation={haciaCentro(208)} />

      {BANCAS.map((b) => (
        <Banca key={b.az} {...b} />
      ))}

      <Vitrina {...VITRINAS[0]} titulo="Sable de oficial (réplica)">
        <Sable />
      </Vitrina>
      {/* A la izquierda está la puerta dorada del bonus: la vitrina del quepis va al fondo, entre las bancas */}
      <Vitrina {...VITRINAS[1]} titulo="Quepis de combate (réplica)">
        <Quepis />
      </Vitrina>
    </group>
  )
}
