import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Text, useGLTF } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MUSEO_CUADROS, SUCRE_MUSEO, CRANEO_SUCRE } from '../data/sitios.js'
import { loc } from '../data/locuciones.js'
import { useStore } from '../store.js'
import { alternar, detener, hablar } from '../voz.js'
import { FONT, FONT_BOLD } from '../fonts.js'
import { MarcoReal } from './Cuadro.jsx'
import Boton3D from './Boton3D.jsx'
import BotonPlay from './BotonPlay.jsx'
import { Panel } from './ui3d.jsx'
import { SucreMuseo, MarianaMuseo, BolivarMuseo, ManuelaMuseo } from './Anfitrion.jsx'
import { AZ_ZONA, R_ZONA } from './ZonaTest.jsx'
import Armeria, { OBSTACULOS_ARMERIA } from './Armeria.jsx'
import { planta, DZ, OBSTACULOS_EDIFICIO } from '../edificio.js'
import { OBSTACULOS_PLAZA } from '../plaza.js'
import { OBSTACULO_MOSTRADOR } from './Mostrador.jsx'
import { BANCAS, LETREROS, LUGAR_ESPADA, NICHOS, PEDESTAL, TITULO_GALERIAS, VITRINA_CRANEO, enPared, lugarCuadro, matrizEnPared } from '../sala.js'
import EspadaBolivar, { Ficha } from './EspadaBolivar.jsx'

// Lo que hay dentro del edificio del museo (planta y lugares en src/sala.js): los cuadros de las Galerías de la
// Memoria con sus personajes, las vitrinas de la armería, el mapa del pedestal, las lámparas y los letreros.
// Sin luces extra (rendimiento en las gafas): el edificio trae su luz horneada.
// Para cambiar los cuadros: MUSEO_CUADROS en src/data/sitios.js y las imágenes en public/cuadros/.

const MADERA = '#4a3320'
const MADERA_CLARA = '#6e4a2b'
const ALMAGRE_OSCURO = '#6e3327'
const FICHA_LADO = 1.15 // m: atril de la ficha, a la izquierda de la vitrina

// Colisiones: paredes y columnas del edificio, y círculos en el piso { x, z, r } que el visitante no puede atravesar
// (Jugador.jsx). El radio ya incluye el cuerpo del visitante (unos 25 cm). Los personajes no van aquí: ellos se
// hacen a un lado.
const CUERPO = 0.25
export const OBSTACULOS_MUSEO = (() => {
  const o = [...OBSTACULOS_EDIFICIO, ...OBSTACULOS_ARMERIA, ...OBSTACULOS_PLAZA, OBSTACULO_MOSTRADOR]
  const en = (position, rotation, radio, lado = 0) => {
    // lado: corrimiento a lo largo del objeto (su X local), en metros
    const g = rotation[1]
    o.push({ x: position[0] + lado * Math.cos(g), z: position[2] - lado * Math.sin(g), r: radio + CUERPO })
  }
  BANCAS.forEach((b) => [-0.5, 0, 0.5].forEach((l) => en(b.position, b.rotation, 0.24, l)))
  const v = enPared(VITRINA_CRANEO.pared, VITRINA_CRANEO.s, VITRINA_CRANEO.dentro)
  en(v.position, v.rotation, 0.55)
  en(v.position, v.rotation, 0.25, -FICHA_LADO)
  // Vitrina de la espada: 1,5 m de ancho con sus cordones; se puede llegar hasta casi tocar el vidrio
  const rotEspada = [0, LUGAR_ESPADA.giro, 0]
  ;[-0.45, 0, 0.45].forEach((l) => en(LUGAR_ESPADA.position, rotEspada, 0.42, l))
  en(LUGAR_ESPADA.position, rotEspada, 0.25, 1.25) // atril de la ficha, a su derecha
  // Zona de test: pedestal y atril del pasaporte (a la izquierda del pedestal, ver ZonaTest.jsx)
  const circulo = (az, r, radio, lado = 0) => {
    const a = THREE.MathUtils.degToRad(az)
    o.push({ x: r * Math.sin(a) + lado * Math.cos(a), z: -r * Math.cos(a) + lado * Math.sin(a), r: radio + CUERPO })
  }
  circulo(AZ_ZONA, R_ZONA, 0.3)
  circulo(AZ_ZONA, R_ZONA - 0.2, 0.42, -1.0)
  // Panel del guía, al frente (Museo.jsx): 1,3 m de ancho a la altura de la cintura
  ;[-0.45, 0, 0.45].forEach((x) => o.push({ x, z: -1.75, r: 0.22 + CUERPO }))
  return o
})()

// ---- Molduras de pared (modelo de Wilmer, scripts/molduras-pared.py) ----
// Detrás de cada cuadro de la galería, un panel alto con moldura y filete, y uno bajo sobre el zócalo.
// Los paneles se agrandan moviendo los lados (el perfil de la moldura no se estira).
const MOLDURA = { ancho: 1.6242, alto: 1.2242 } // medidas del modelo
const FILETE = { ancho: 1.4038, alto: 1.0038 }
const SEP_FILETE = (MOLDURA.ancho - FILETE.ancho) / 2 // entre la moldura y el filete
const PANEL_ALTO = { y: 1.97, ancho: 1.7, alto: 1.95 } // enmarca el cuadro, su lámpara y su placa
const PANEL_BAJO = { y: 0.46, ancho: 1.7, alto: 0.66 } // bajo el pasamanos del zócalo (0,92 m)

// Copia de la geometría con otro tamaño: los vértices de cada lado se corren, sin estirar el perfil
function redimensionar(geo, base, ancho, alto) {
  const g = geo.clone()
  const p = g.attributes.position
  const dx = (ancho - base.ancho) / 2
  const dy = (alto - base.alto) / 2
  for (let i = 0; i < p.count; i++) {
    p.setX(i, p.getX(i) + Math.sign(p.getX(i)) * dx)
    p.setY(i, p.getY(i) + Math.sign(p.getY(i)) * dy)
  }
  return g
}

function Molduras() {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}modelos/molduras-pared.glb`)
  const [alta, baja] = useMemo(() => {
    const geo = (n) => scene.getObjectByName(n).geometry
    const fila = ({ y, ancho, alto }, dentro) =>
      mergeGeometries(
        MUSEO_CUADROS.flatMap((c, i) => {
          const { pared, s } = lugarCuadro(c.id)
          const m = matrizEnPared(pared, s, dentro, y)
          return [
            redimensionar(geo('moldura'), MOLDURA, ancho, alto),
            redimensionar(geo('filete'), FILETE, ancho - 2 * SEP_FILETE, alto - 2 * SEP_FILETE),
          ].map((g) => g.applyMatrix4(m))
        })
      )
    // el panel bajo va sobre el zócalo, que sale 2 cm de la pared
    return [fila(PANEL_ALTO, 0.002), fila(PANEL_BAJO, 0.022)]
  }, [scene])
  useEffect(() => () => [alta, baja].forEach((g) => g.dispose()), [alta, baja])
  return (
    <group>
      <mesh geometry={alta} raycast={() => null}>
        <meshStandardMaterial color="#f4ecdc" roughness={0.6} />
      </mesh>
      <mesh geometry={baja} raycast={() => null}>
        <meshStandardMaterial color={ALMAGRE_OSCURO} roughness={0.7} />
      </mesh>
    </group>
  )
}

// ---- Lámparas (modelos de Wilmer, scripts/museo-columna-luces.py) ----
// Las copias de cada modelo van unidas en una sola malla por material, para no recargar las gafas.
const MODELOS = `${import.meta.env.BASE_URL}modelos/`
// Plafones donde el plano eléctrico pone las lámparas de las salas (las de la rotonda son la araña del centro)
const ALTO_PLAFON = planta.altoSala - 0.26
const M_PLAFONES = planta.lamparas
  .filter(([, h]) => h < 5)
  .map(([x, , z]) => new THREE.Matrix4().makeTranslation(x, ALTO_PLAFON, z + DZ))
// Focos de riel: uno por cuadro, a 1,5 m de la pared, apuntando al cuadro.
// El foco del modelo apunta a +X, a lo largo del riel: un cuarto de vuelta, y apunta a la pared
const CUARTO = new THREE.Matrix4().makeRotationY(Math.PI / 2)
const M_FOCOS = MUSEO_CUADROS.map((c) => {
  const { pared, s } = lugarCuadro(c.id)
  return matrizEnPared(pared, s, 1.5, ALTO_PLAFON - 0.1).multiply(CUARTO)
})

const MATERIAL_LUZ = new THREE.MeshBasicMaterial({ color: '#fff3d6', toneMapped: false })

/** Copias de un modelo, una por matriz. El material 'luz' se ve encendido (no es una luz real). */
function Copias({ archivo, matrices }) {
  const { scene } = useGLTF(MODELOS + archivo)
  const mallas = useMemo(() => {
    const porMaterial = new Map()
    scene.updateMatrixWorld(true)
    scene.traverse((m) => {
      if (!m.isMesh) return
      const geos = matrices.map((x) => m.geometry.clone().applyMatrix4(m.matrixWorld).applyMatrix4(x))
      const mat = m.material.name === 'luz' ? MATERIAL_LUZ : m.material
      porMaterial.set(mat, [...(porMaterial.get(mat) ?? []), ...geos])
    })
    return [...porMaterial].map(([material, geos]) => ({ material, geometry: mergeGeometries(geos) }))
  }, [scene, matrices])
  useEffect(() => () => mallas.forEach((m) => m.geometry.dispose()), [mallas])
  return mallas.map((m, i) => <mesh key={i} geometry={m.geometry} material={m.material} raycast={() => null} />)
}

function Luces() {
  return (
    <group>
      <Copias archivo="luz-techo.glb" matrices={M_PLAFONES} />
      <Copias archivo="foco-riel.glb" matrices={M_FOCOS} />
    </group>
  )
}

// Araña de hierro colgada de la linterna, sobre el pedestal: un aro con ocho velas
const HIERRO = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.5, metalness: 0.6 })
const VELA = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.8 })
function Arana() {
  const y = 5.3
  const alto = planta.rotonda.tambor + planta.rotonda.cupula - y
  return (
    <group position={[PEDESTAL.x, y, PEDESTAL.z]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={HIERRO}>
        <torusGeometry args={[1.0, 0.035, 8, 48]} />
      </mesh>
      <mesh position={[0, alto / 2, 0]} material={HIERRO}>
        <cylinderGeometry args={[0.02, 0.02, alto, 6]} />
      </mesh>
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} position={[0, 0.35, 0]} rotation={[0, (k * Math.PI) / 4, Math.PI / 2 - 0.33]} material={HIERRO}>
          <cylinderGeometry args={[0.015, 0.015, 2.1, 5]} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, k) => {
        const a = (k * Math.PI) / 4
        return (
          <group key={k} position={[Math.cos(a), 0, Math.sin(a)]}>
            <mesh position={[0, 0.02, 0]} material={HIERRO}>
              <cylinderGeometry args={[0.06, 0.04, 0.05, 8]} />
            </mesh>
            <mesh position={[0, 0.13, 0]} material={VELA}>
              <cylinderGeometry args={[0.025, 0.025, 0.18, 8]} />
            </mesh>
            <mesh position={[0, 0.25, 0]} material={MATERIAL_LUZ}>
              <sphereGeometry args={[0.03, 8, 6]} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

// Mapa de la ruta sobre el pedestal de la rotonda (dibujado: no es un mapa a escala)
const LUGARES_MAPA = [
  // [x, y] en un lienzo de 1024; el norte arriba, como el edificio
  { n: 1, nombre: 'Museo de Cera', p: [700, 600] },
  { n: 2, nombre: 'Casa de Sucre', p: [770, 470] },
  { n: 3, nombre: 'Templo de la Patria', p: [470, 420] },
  { n: 4, nombre: 'Cima de la Libertad', p: [420, 560] },
  { n: 5, nombre: 'Rucu Pichincha', p: [210, 330] },
]
function texturaMapa() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')
  const fondo = g.createRadialGradient(512, 512, 100, 512, 512, 560)
  fondo.addColorStop(0, '#efe2c2')
  fondo.addColorStop(1, '#c9b48a')
  g.fillStyle = fondo
  g.fillRect(0, 0, 1024, 1024)
  // el Pichincha al oeste
  g.fillStyle = '#9a8a66'
  for (const [x, y, s] of [[150, 380, 190], [300, 300, 150], [330, 520, 160], [180, 600, 120]]) {
    g.beginPath()
    g.moveTo(x - s, y + s * 0.6)
    g.lineTo(x, y - s * 0.6)
    g.lineTo(x + s, y + s * 0.6)
    g.closePath()
    g.fill()
  }
  // la ciudad al este: una cuadrícula
  g.strokeStyle = 'rgba(90,60,30,0.35)'
  g.lineWidth = 3
  for (let i = 0; i < 9; i++) {
    g.beginPath()
    g.moveTo(600 + i * 40, 330)
    g.lineTo(600 + i * 40, 760)
    g.stroke()
    g.beginPath()
    g.moveTo(600, 330 + i * 50)
    g.lineTo(920, 330 + i * 50)
    g.stroke()
  }
  // la ruta
  g.strokeStyle = '#7a2a1c'
  g.lineWidth = 7
  g.setLineDash([22, 14])
  g.beginPath()
  LUGARES_MAPA.forEach((l, i) => (i ? g.lineTo(...l.p) : g.moveTo(...l.p)))
  g.stroke()
  g.setLineDash([])
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (const l of LUGARES_MAPA) {
    g.fillStyle = '#c9a45a'
    g.beginPath()
    g.arc(l.p[0], l.p[1], 34, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#3a2a12'
    g.lineWidth = 4
    g.stroke()
    g.fillStyle = '#2a1f12'
    g.font = 'bold 40px sans-serif'
    g.fillText(String(l.n), l.p[0], l.p[1] + 2)
    g.font = 'bold 30px sans-serif'
    g.fillText(l.nombre, l.p[0], l.p[1] + 62)
  }
  g.font = 'bold 52px serif'
  g.fillStyle = '#3a2a12'
  g.fillText('Ruta de la Libertad', 512, 150)
  g.font = 'italic 28px serif'
  g.fillText('Quito · mapa ilustrativo', 512, 205)
  g.fillText('N ↑', 512, 900)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function MapaPedestal() {
  const mapa = useMemo(texturaMapa, [])
  useEffect(() => () => mapa.dispose(), [mapa])
  return (
    <mesh position={[PEDESTAL.x, PEDESTAL.alto + 0.004, PEDESTAL.z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <circleGeometry args={[PEDESTAL.radio - 0.04, 8]} />
      <meshBasicMaterial map={mapa} color="#d8cfbe" />
    </mesh>
  )
}

// Letrero de madera sobre un arco, con letras doradas
function Letrero({ texto, ancho = 3.0, ...props }) {
  return (
    <group {...props}>
      <mesh>
        <boxGeometry args={[ancho, 0.36, 0.05]} />
        <meshStandardMaterial color="#3a2a1c" roughness={0.7} />
      </mesh>
      <Text font={FONT_BOLD} fontSize={0.19} position={[0, 0, 0.03]} color="#E8B84A" anchorX="center" anchorY="middle">
        {texto}
      </Text>
    </group>
  )
}

function Banca({ position, rotation }) {
  return (
    <group position={position} rotation={rotation}>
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

const IDENTIDAD = [new THREE.Matrix4()]
// Medidas de la mesa (las imprime el script), en metros
const MESA = { tapa: 0.995, abajo: 0.757, arriba: 1.675, ancho: 0.868, frente: 0.48 }

// Vitrina: la mesa de exhibición, vidrio y un objeto dentro (réplica, sin afirmar que sea pieza original). Al tocarla, habla.
function Vitrina({ pared, s, dentro, titulo, onClick, ficha, children }) {
  return (
    <group {...enPared(pared, s, dentro)}>
      {ficha && <Ficha it={ficha} position={[-FICHA_LADO, 1.0, 0.15]} rotation={[0, 0.35, 0]} />}
      <group
        onClick={(e) => {
          if (!onClick) return
          e.stopPropagation()
          onClick()
        }}
      >
        <Copias archivo="mesa-exhibicion.glb" matrices={IDENTIDAD} />
        <group position={[0, MESA.tapa, 0]}>{children}</group>
        {/* El vidrio también recibe los clics */}
        <mesh position={[0, (MESA.abajo + MESA.arriba) / 2, 0]}>
          <boxGeometry args={[MESA.ancho, MESA.arriba - MESA.abajo, MESA.ancho]} />
          <meshStandardMaterial color="#cfe6ee" transparent opacity={0.08} roughness={0.05} depthWrite={false} />
        </mesh>
        <Text font={FONT} fontSize={0.045} maxWidth={0.65} textAlign="center" position={[0, 0.5, MESA.frente]} color="#F4F0E6" anchorX="center" anchorY="middle">
          {titulo}
        </Text>
      </group>
    </group>
  )
}

// Cráneo de Sucre (modelo de Wilmer, scripts/craneo-sucre.py) sobre una base forrada. Va 1,6 veces más grande que el
// real, para que se vea bien a través del vidrio. Se mece entre el frente y el lado del balazo, sin dar la espalda.
function Craneo() {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}modelos/craneo-sucre.glb`)
  const modelo = useMemo(() => {
    const o = scene.clone()
    o.traverse((m) => {
      if (m.isMesh) m.raycast = () => null // el clic lo recibe el vidrio, no 40 mil caras
    })
    return o
  }, [scene])
  const g = useRef()
  useFrame(({ clock }) => {
    // la cara del modelo mira a +X: con -90° mira al visitante, con 0° se ve de perfil, con el balazo al frente
    if (g.current) g.current.rotation.y = -0.65 + Math.sin(clock.elapsedTime * 0.35) * 0.6
  })
  return (
    <group>
      <mesh position={[0, 0.025, 0]}>
        <cylinderGeometry args={[0.125, 0.14, 0.05, 40]} />
        <meshStandardMaterial color="#5a1a1f" roughness={0.95} />
      </mesh>
      <group ref={g} position={[0, 0.05, 0]} scale={1.6}>
        <primitive object={modelo} />
      </group>
    </group>
  )
}

function CuadroGaleria({ c, i }) {
  const abrir = useStore((s) => s.abrirInfoMuseo)
  const [hover, setHover] = useState(false)
  const { pared, s } = lugarCuadro(c.id)
  return (
    <group {...enPared(pared, s, 0.07, 1.85)}>
      <group
        scale={hover ? 1.03 : 1}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
        }}
        onPointerOut={() => setHover(false)}
      >
        <MarcoReal
          archivo={c.archivo}
          titulo={c.titulo}
          subtitulo={c.subtitulo}
          alto={0.8}
          onClick={() => {
            abrir(c.id)
            hablar(loc.item(c))
          }}
        >
          <BotonPlay redondo locuciones={loc.item(c)} alto={0.15} />
        </MarcoReal>
      </group>
    </group>
  )
}

// Ficha del cuadro: un atril bajo, delante del cuadro y a 1 m de la pared, inclinado como una mesa de lectura.
// No sale frente al visitante: se lee al acercarse al cuadro (al tocar el cuadro, el relator lo lee).
const ANCHO_FICHA = 1.15
const LETRA_FICHA = 0.042
function PanelCuadro() {
  const id = useStore((s) => s.infoMuseo)
  const cerrar = useStore((s) => s.cerrarInfoMuseo)
  const i = MUSEO_CUADROS.findIndex((x) => x.id === id)
  const c = MUSEO_CUADROS[i]
  if (!c) return null
  const { pared, s } = lugarCuadro(c.id)
  // alto según el largo del texto (unos 44 caracteres por línea con esta letra)
  const lineas = Math.ceil((c.texto?.length ?? 0) / 44) + 1
  const alto = 0.28 + lineas * LETRA_FICHA * 1.3 + 0.14
  const izq = -ANCHO_FICHA / 2 + 0.06
  return (
    <group {...enPared(pared, s, 1.0, 1.3)}>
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
          <BotonPlay locuciones={loc.item(c)} alto={0.09} position={[-0.2, -alto / 2 + 0.08, 0.005]} />
          <Boton3D
            texto="Cerrar"
            ancho={0.34}
            alto={0.09}
            size={0.036}
            color="#7a3b3b"
            colorHover="#a85555"
            position={[0.2, -alto / 2 + 0.08, 0.005]}
            onClick={() => {
              detener(loc.item(c))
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
      <Luces />
      <Arana />
      <MapaPedestal />
      {LETREROS.map((l) => (
        <Letrero key={l.pared} texto={l.texto} {...enPared(l.pared, 0, 0.06, 4.15)} />
      ))}
      <Letrero texto="Galerías de la Memoria" ancho={3.6} {...enPared(TITULO_GALERIAS.pared, TITULO_GALERIAS.s, 0.06, TITULO_GALERIAS.y)} />

      <Molduras />
      {MUSEO_CUADROS.map((c) => (
        <CuadroGaleria key={c.id} c={c} />
      ))}
      <PanelCuadro />

      {/* En sus nichos, de norte a sur: Bolívar y Manuela, Sucre y Mariana. Cuando te acercas, te saludan o te
          cuentan. */}
      <BolivarMuseo {...enPared(NICHOS.bolivar.pared, NICHOS.bolivar.s, NICHOS.bolivar.dentro)} dice={loc.item(MUSEO_CUADROS.find((x) => x.id === 'museo-bolivar'))} />
      <ManuelaMuseo {...enPared(NICHOS.manuela.pared, NICHOS.manuela.s, NICHOS.manuela.dentro)} />
      <SucreMuseo {...enPared(NICHOS.sucre.pared, NICHOS.sucre.s, NICHOS.sucre.dentro)} dice={loc.item(SUCRE_MUSEO)} />
      <MarianaMuseo {...enPared(NICHOS.mariana.pared, NICHOS.mariana.s, NICHOS.mariana.dentro)} />

      {BANCAS.map((b, i) => (
        <Banca key={i} {...b} />
      ))}

      <Armeria />
      {/* En la bóveda de la armería */}
      <Vitrina {...VITRINA_CRANEO} titulo="El cráneo de Sucre (representación)" ficha={CRANEO_SUCRE} onClick={() => alternar(loc.item(CRANEO_SUCRE))}>
        <Craneo />
      </Vitrina>
      {/* La espada de Bolívar, en el centro de la armería y de frente a la entrada: se puede tomar con la mano */}
      <EspadaBolivar />
    </group>
  )
}

useGLTF.preload(MODELOS + 'luz-techo.glb')
useGLTF.preload(MODELOS + 'foco-riel.glb')
useGLTF.preload(MODELOS + 'mesa-exhibicion.glb')
