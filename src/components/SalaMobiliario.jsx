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
import { usePisoMadera } from './pisoMadera.js'
import { SucreMuseo, MarianaMuseo, BolivarMuseo } from './Anfitrion.jsx'
import { AZ_ZONA, R_ZONA } from './ZonaTest.jsx'
import { RADIO_SALA, TECHO } from '../escala.js'
import EspadaBolivar, { Ficha, AZ_ESPADA, R_ESPADA } from './EspadaBolivar.jsx'

// Mobiliario de la Sala de la Libertad: zócalo, cornisa, columnas, lámpara, galería de cuadros,
// bancas y vitrinas. Sin luces extra (rendimiento en las gafas).
// Para cambiar los cuadros: MUSEO_CUADROS en src/data/sitios.js y las imágenes en public/cuadros/.

export { RADIO_SALA }
const rad = THREE.MathUtils.degToRad
// Posición sobre el piso a az grados (0 = al frente, positivo a la derecha) y r metros
const polar = (az, r, y = 0) => [r * Math.sin(rad(az)), y, -r * Math.cos(rad(az))]
const haciaCentro = (az) => [0, -rad(az), 0]

// Dónde va el mobiliario (az en grados, r en metros). Lo usan el dibujo y las colisiones.
// Entre las puertas del frente hay ventanas (VENTANAS); las columnas quedan a los lados de la puerta bonus y de la salida
const COLUMNAS = [-80, 80, 98, -98]
export const VENTANAS = [-48, -16, 16, 48]
export const AZ_SALIDA = 89
const BANCAS = [
  { az: 155, r: RADIO_SALA - 2.4 },
  { az: 205, r: RADIO_SALA - 2.4 },
]
// Vitrina del cráneo de Sucre; la espada de Bolívar va en la suya, en el centro de la galería (EspadaBolivar.jsx)
const VITRINAS = [{ az: 93, r: RADIO_SALA - 1.5 }]
const FICHA_LADO = 1.15 // m: atril de la ficha, a la izquierda de la vitrina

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
  COLUMNAS.forEach((az) => circulo(az, RADIO_SALA - 0.34, 0.24))
  BANCAS.forEach(({ az, r }) => [-0.5, 0, 0.5].forEach((l) => circulo(az, r, 0.24, l)))
  VITRINAS.forEach(({ az, r }) => {
    circulo(az, r, 0.55)
    circulo(az, r, 0.25, -FICHA_LADO)
  })
  // Vitrina de la espada: 1,5 m de ancho con sus cordones; se puede llegar hasta casi tocar el vidrio
  ;[-0.45, 0, 0.45].forEach((l) => circulo(AZ_ESPADA, R_ESPADA, 0.42, l))
  circulo(AZ_ESPADA, R_ESPADA, 0.25, 1.25) // atril de la ficha, a su derecha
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

// Pared pintada, lisa, con un grano muy leve de yeso (antes papel tapiz con rombos: con las molduras se veía cargado)
function texturaPared() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#d9cbb0'
  g.fillRect(0, 0, 256, 256)
  for (let k = 0; k < 2600; k++) {
    const v = Math.sin(k * 12.9898) * 43758.5453
    const r = v - Math.floor(v)
    g.fillStyle = r > 0.5 ? 'rgba(255,250,240,0.05)' : 'rgba(110,90,60,0.05)'
    g.fillRect((k * 37) % 256, (k * 91 + Math.floor(r * 256)) % 256, 2, 2)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(24, 3)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ---- Molduras de pared (modelo de Wilmer, scripts/molduras-pared.py) ----
// Detrás de cada cuadro de la galería, un panel alto con moldura y filete, y uno bajo sobre el zócalo de madera.
// Los paneles se agrandan moviendo los lados (el perfil de la moldura no se estira) y se curvan para seguir la pared.
const MOLDURA = { ancho: 1.6242, alto: 1.2242 } // medidas del modelo
const FILETE = { ancho: 1.4038, alto: 1.0038 }
const SEP_FILETE = (MOLDURA.ancho - FILETE.ancho) / 2 // entre la moldura y el filete
const PANEL_ALTO = { y: 1.97, ancho: 1.7, alto: 1.95 } // enmarca el cuadro, su lámpara y su placa
const PANEL_BAJO = { y: 0.46, ancho: 1.7, alto: 0.66 } // bajo el pasamanos del zócalo (0,92 m)
// dónde van: detrás de cada cuadro, y uno más angosto entre las columnas de la derecha (frente a la puerta bonus)
const PANELES = MUSEO_CUADROS.map((c) => ({ az: c.az, ancho: 1.7 }))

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

// Curva un panel plano (pared en z = 0, centrado en x = 0) sobre la pared redonda de radio R, en az 0
function curvar(geo, R, y0) {
  const g = geo.clone()
  const p = g.attributes.position
  const n = g.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const th = p.getX(i) / R
    const r = R - p.getZ(i)
    const s = Math.sin(th)
    const c = Math.cos(th)
    p.setXYZ(i, r * s, p.getY(i) + y0, -r * c)
    if (n) {
      const nx = n.getX(i)
      const nz = n.getZ(i)
      n.setXYZ(i, nx * c - nz * s, n.getY(i), nx * s + nz * c)
    }
  }
  return g
}

function Molduras() {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}modelos/molduras-pared.glb`)
  const [alta, baja] = useMemo(() => {
    const geo = (n) => scene.getObjectByName(n).geometry
    const fila = ({ y, alto }, R) =>
      mergeGeometries(
        PANELES.flatMap(({ az, ancho }) => {
          const giro = new THREE.Matrix4().makeRotationY(-rad(az))
          const anchoPanel = Math.min(ancho, PANEL_ALTO.ancho)
          return [
            redimensionar(geo('moldura'), MOLDURA, anchoPanel, alto),
            redimensionar(geo('filete'), FILETE, anchoPanel - 2 * SEP_FILETE, alto - 2 * SEP_FILETE),
          ].map((g) => curvar(g, R, y).applyMatrix4(giro))
        })
      )
    // la pared está a 6 m; el zócalo de madera, 3 cm más adentro
    return [fila(PANEL_ALTO, RADIO_SALA - 0.002), fila(PANEL_BAJO, RADIO_SALA - 0.032)]
  }, [scene])
  useEffect(() => () => [alta, baja].forEach((g) => g.dispose()), [alta, baja])
  return (
    <group>
      <mesh geometry={alta} raycast={() => null}>
        <meshStandardMaterial color="#f1e8d6" roughness={0.6} />
      </mesh>
      <mesh geometry={baja} raycast={() => null}>
        <meshStandardMaterial color={MADERA} roughness={0.6} />
      </mesh>
    </group>
  )
}

export function ParedesYPiso() {
  const pared = useMemo(texturaPared, [])
  const piso = usePisoMadera(RADIO_SALA * 2)
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[RADIO_SALA, 64]} />
        {/* Piso de madera de verdad (pisoMadera.js); un poco más claro para que la sala no se vea oscura */}
        <meshStandardMaterial {...piso} color="#f2e6d8" normalScale={[0.6, 0.6]} />
      </mesh>
      {/* Pared con papel tapiz */}
      <mesh position={[0, TECHO / 2, 0]}>
        <cylinderGeometry args={[RADIO_SALA, RADIO_SALA, TECHO, 96, 1, true]} />
        <meshStandardMaterial map={pared} side={THREE.BackSide} roughness={0.95} />
      </mesh>
      <Molduras />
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
      <mesh position={[0, TECHO - 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RADIO_SALA - 0.06, 0.09, 6, 96]} />
        <meshStandardMaterial color={CREMA} />
      </mesh>
      {/* Techo, con una claraboya al centro */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, TECHO, 0]}>
        <ringGeometry args={[CLARABOYA + 0.12, RADIO_SALA, 96]} />
        <meshStandardMaterial color="#e6dcc8" side={THREE.DoubleSide} />
      </mesh>
      <Claraboya />
      {VENTANAS.map((az) => (
        <Ventana key={az} az={az} />
      ))}
    </group>
  )
}

// ---- Columnas, luces y mesa de exhibición (modelos de Wilmer, scripts/museo-columna-luces.py) ----
// Las copias de cada modelo van unidas en una sola malla por material, para no recargar las gafas.
const R_COLUMNA = RADIO_SALA - 0.34
const MODELOS = `${import.meta.env.BASE_URL}modelos/`
// Plafones del techo: un anillo de seis alrededor de la claraboya
const PLAFONES = [30, 90, 150, 210, 270, 330].map((az) => [az, 4.2])
// Focos de riel: uno por cuadro, a 1,5 m de la pared, apuntando al cuadro
const R_FOCO = RADIO_SALA - 1.5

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

const enPolar = (az, r, y) => new THREE.Matrix4().makeRotationY(-rad(az)).setPosition(...polar(az, r, y))
const M_COLUMNAS = COLUMNAS.map((az) => enPolar(az, R_COLUMNA, 0))
const M_PLAFONES = PLAFONES.map(([az, r]) => enPolar(az, r, TECHO))
// el foco del modelo apunta a +X, a lo largo del riel: un cuarto de vuelta, y apunta a la pared
const CUARTO = new THREE.Matrix4().makeRotationY(Math.PI / 2)
const M_FOCOS = MUSEO_CUADROS.map((c) => enPolar(c.az, R_FOCO, TECHO).multiply(CUARTO))

function ColumnasYLuces() {
  return (
    <group>
      <Copias archivo="columna.glb" matrices={M_COLUMNAS} />
      <Copias archivo="luz-techo.glb" matrices={M_PLAFONES} />
      <Copias archivo="foco-riel.glb" matrices={M_FOCOS} />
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

const IDENTIDAD = [new THREE.Matrix4()]
// Medidas de la mesa (las imprime el script), en metros
const MESA = { tapa: 0.995, abajo: 0.757, arriba: 1.675, ancho: 0.868, frente: 0.48 }

// Vitrina: la mesa de exhibición, vidrio y un objeto dentro (réplica, sin afirmar que sea pieza original). Al tocarla, habla.
function Vitrina({ az, r, titulo, onClick, ficha, children }) {
  return (
    <group position={polar(az, r)} rotation={haciaCentro(az)}>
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

// ---- Ventanas y claraboya: luz de día, para que la sala no parezca cerrada ----
// Ventanas altas con arco, de madera blanca, entre las puertas del frente. Por el vidrio se ve Quito (un trozo de la
// foto de la Cima de la Libertad en cada ventana). Son planos: no abren la pared.
const VENTANA = { ancho: 1.15, abajo: 1.05, alto: 2.75 } // alto del rectángulo; encima va el arco
const CLARABOYA = 1.5
function formaVentana(ancho, alto, margen = 0) {
  const w = ancho / 2 - margen
  const s = new THREE.Shape()
  s.moveTo(-w, margen)
  s.lineTo(w, margen)
  s.lineTo(w, alto)
  s.absarc(0, alto, w, 0, Math.PI, false)
  s.lineTo(-w, margen)
  return s
}
function useVistaQuito() {
  const [tex, setTex] = useState(null)
  useEffect(() => {
    let t0
    new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}panoramas/cima-libertad.jpg`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t0 = t
      setTex(t)
    })
    return () => t0?.dispose()
  }, [])
  return tex
}
const MADERA_BLANCA = '#efe8da'
// dónde empieza (a lo ancho, 0..1) el trozo de foto de cada ventana: entre los letreros de los volcanes
const RECORTE_VENTANA = [0.11, 0.31, 0.56, 0.85]
function Ventana({ az }) {
  const vista = useVistaQuito()
  const { ancho, abajo, alto } = VENTANA
  const [vidrio, marco] = useMemo(() => {
    const v = new THREE.ShapeGeometry(formaVentana(ancho - 0.16, alto - 0.08, 0), 24)
    const m = formaVentana(ancho, alto, 0)
    m.holes.push(formaVentana(ancho - 0.16, alto - 0.08, 0))
    const mg = new THREE.ExtrudeGeometry(m, { depth: 0.08, bevelEnabled: false, curveSegments: 24 })
    return [v, mg]
  }, [ancho, alto])
  // la foto (plana, con los nombres de los volcanes arriba) se reparte entre las cuatro ventanas, de izquierda a
  // derecha; cada una muestra la ciudad y el horizonte, sin los letreros
  const mapa = useMemo(() => {
    if (!vista) return null
    const t = vista.clone()
    t.repeat.set(0.12, 0.44)
    t.offset.set(RECORTE_VENTANA[VENTANAS.indexOf(az)] ?? 0.3, 0.3)
    t.needsUpdate = true
    return t
  }, [vista, az])
  useEffect(() => () => [vidrio, marco].forEach((g) => g.dispose()), [vidrio, marco])
  // las UV de ShapeGeometry van en metros: se pasan a 0..1
  useMemo(() => {
    const p = vidrio.attributes.position
    const uv = vidrio.attributes.uv
    const w = ancho - 0.16
    const h = alto - 0.08 + w / 2
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h)
    uv.needsUpdate = true
  }, [vidrio, ancho, alto])
  const barras = (alto - 0.08 + (ancho - 0.16) / 2) / 2
  return (
    <group position={polar(az, RADIO_SALA - 0.03, abajo)} rotation={haciaCentro(az)}>
      <mesh geometry={vidrio} position={[0, 0.04, 0.005]} raycast={() => null}>
        {/* con key: el material se rehace al llegar la foto (si no, se queda sin textura, en blanco) */}
        <meshBasicMaterial key={mapa ? 'foto' : 'cielo'} map={mapa} color={mapa ? '#ffffff' : '#bcd6e6'} toneMapped={false} />
      </mesh>
      <mesh geometry={marco} raycast={() => null}>
        <meshStandardMaterial color={MADERA_BLANCA} roughness={0.55} />
      </mesh>
      {/* Parteluz y travesaños */}
      <mesh position={[0, barras + 0.04, 0.05]} raycast={() => null}>
        <boxGeometry args={[0.045, barras * 2, 0.04]} />
        <meshStandardMaterial color={MADERA_BLANCA} roughness={0.55} />
      </mesh>
      {[0.33, 0.66].map((k) => (
        <mesh key={k} position={[0, 0.04 + (alto - 0.08) * k, 0.05]} raycast={() => null}>
          <boxGeometry args={[ancho - 0.16, 0.04, 0.04]} />
          <meshStandardMaterial color={MADERA_BLANCA} roughness={0.55} />
        </mesh>
      ))}
      {/* Alféizar */}
      <mesh position={[0, -0.03, 0.08]} raycast={() => null}>
        <boxGeometry args={[ancho + 0.14, 0.06, 0.2]} />
        <meshStandardMaterial color={MADERA_BLANCA} roughness={0.55} />
      </mesh>
    </group>
  )
}

// Claraboya: un óvalo de cielo en el centro del techo, con un marco de madera y travesaños en cruz
function Claraboya() {
  const cielo = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')
    const r = g.createRadialGradient(128, 128, 10, 128, 128, 128)
    r.addColorStop(0, '#f4f8fb')
    r.addColorStop(0.6, '#bfd9ee')
    r.addColorStop(1, '#9cc3e3')
    g.fillStyle = r
    g.fillRect(0, 0, 256, 256)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => cielo.dispose(), [cielo])
  return (
    <group position={[0, TECHO, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <mesh position={[0, 0, -0.3]} raycast={() => null}>
        <circleGeometry args={[CLARABOYA, 64]} />
        <meshBasicMaterial map={cielo} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {/* Pozo de la claraboya y su marco */}
      <mesh position={[0, 0, -0.15]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <cylinderGeometry args={[CLARABOYA, CLARABOYA, 0.3, 64, 1, true]} />
        <meshStandardMaterial color="#e6dcc8" side={THREE.BackSide} />
      </mesh>
      <mesh raycast={() => null}>
        <torusGeometry args={[CLARABOYA + 0.04, 0.08, 8, 96]} />
        <meshStandardMaterial color={MADERA_BLANCA} roughness={0.5} />
      </mesh>
      {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((a) => (
        <mesh key={a} position={[0, 0, -0.27]} rotation={[0, 0, a]} raycast={() => null}>
          <boxGeometry args={[CLARABOYA * 2, 0.05, 0.05]} />
          <meshStandardMaterial color={MADERA_BLANCA} roughness={0.5} />
        </mesh>
      ))}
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

function CuadroGaleria({ c }) {
  const abrir = useStore((s) => s.abrirInfoMuseo)
  const [hover, setHover] = useState(false)
  return (
    <group position={polar(c.az, RADIO_SALA - 0.07, 1.85)} rotation={haciaCentro(c.az)}>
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
      <ParedesYPiso />
      {/* Columnas entre puertas y a los lados de la galería, y luces del techo */}
      <ColumnasYLuces />

      {MUSEO_CUADROS.map((c) => (
        <CuadroGaleria key={c.id} c={c} />
      ))}
      <PanelCuadro />
      <mesh position={polar(180, RADIO_SALA - 0.2, 3.5)} rotation={haciaCentro(180)}>
        <planeGeometry args={[3.2, 0.3]} />
        <meshBasicMaterial color="#3a2a1c" />
      </mesh>
      <Text font={FONT_BOLD} fontSize={0.17} position={polar(180, RADIO_SALA - 0.21, 3.5)} rotation={haciaCentro(180)} color="#E8B84A" anchorX="center" anchorY="middle">
        Galería de la Independencia
      </Text>

      {/* Sucre de pie a un lado de su retrato (az 161,5): cuando te acercas, te saluda */}
      <SucreMuseo position={polar(171, RADIO_SALA - 1.1)} rotation={haciaCentro(171)} dice={loc.item(SUCRE_MUSEO)} />

      {/* Bolívar a un lado de su retrato (az 124,5), hacia su carta a Sucre: cuenta lo de su cuadro */}
      <BolivarMuseo
        position={polar(133.5, RADIO_SALA - 1.1)}
        rotation={haciaCentro(133.5)}
        dice={loc.item(MUSEO_CUADROS.find((x) => x.id === 'museo-bolivar'))}
      />

      {/* Mariana Carcelén a la derecha de su retrato (az 198,5), mirando desde el centro. Todos los personajes de la
          galería van a la derecha de su cuadro: Sucre (161,5 → 171), Bolívar (124,5 → 133,5), Mariana (→ 208) */}
      <MarianaMuseo position={polar(208, RADIO_SALA - 1.1)} rotation={haciaCentro(208)} />

      {BANCAS.map((b) => (
        <Banca key={b.az} {...b} />
      ))}

      <Vitrina {...VITRINAS[0]} titulo="El cráneo de Sucre (representación)" ficha={CRANEO_SUCRE} onClick={() => alternar(loc.item(CRANEO_SUCRE))}>
        <Craneo />
      </Vitrina>
      {/* La espada de Bolívar, al fondo entre las bancas y de frente al centro: se puede tomar con la mano */}
      <EspadaBolivar />
    </group>
  )
}

useGLTF.preload(MODELOS + 'columna.glb')
useGLTF.preload(MODELOS + 'luz-techo.glb')
useGLTF.preload(MODELOS + 'foco-riel.glb')
useGLTF.preload(MODELOS + 'mesa-exhibicion.glb')
