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
import { ANCHO_SALA, LARGO_SALA, TECHO } from '../escala.js'
import { MEDIO_X, MEDIO_Z, GROSOR_PARED, NOMBRES_PAREDES, VENTANAS, VITRINA_CRANEO, enPared, largoPared, lugarCuadro, matrizEnPared } from '../sala.js'
import EspadaBolivar, { Ficha, AZ_ESPADA, R_ESPADA } from './EspadaBolivar.jsx'

// Mobiliario de la Sala de la Libertad (salón colonial rectangular, src/sala.js): paredes encaladas con zócalo
// pintado, vigas de madera, ventanas hondas con postigos, columnas, lámparas, galería de cuadros, bancas y vitrinas.
// Sin luces extra (rendimiento en las gafas).
// Para cambiar los cuadros: MUSEO_CUADROS en src/data/sitios.js y las imágenes en public/cuadros/.

const rad = THREE.MathUtils.degToRad
// Giro para mirar al centro desde az grados (0 = al frente, positivo a la derecha)
const haciaCentro = (az) => [0, -rad(az), 0]

// Dónde va el mobiliario (la planta está en src/sala.js). Lo usan el dibujo y las colisiones.
// Columnas en las cuatro esquinas
const COLUMNAS = [
  [MEDIO_X - 0.34, -(MEDIO_Z - 0.34)],
  [-(MEDIO_X - 0.34), -(MEDIO_Z - 0.34)],
  [MEDIO_X - 0.34, MEDIO_Z - 0.34],
  [-(MEDIO_X - 0.34), MEDIO_Z - 0.34],
]
// Bancas: dos frente a la galería y una junto a las ventanas de la izquierda
const BANCAS = [
  { position: [2.4, 0, 4.9], rotation: [0, 0, 0] },
  { position: [-2.4, 0, 4.9], rotation: [0, 0, 0] },
  enPared('izquierda', 1.2, 1.1),
].map((b, i) => ({ ...b, id: i }))
const FICHA_LADO = 1.15 // m: atril de la ficha, a la izquierda de la vitrina

// Colisiones de la sala: círculos en el piso { x, z, r } que el visitante no puede atravesar (Jugador.jsx).
// El radio ya incluye el cuerpo del visitante (unos 25 cm). Los personajes no van aquí: ellos se hacen a un lado.
// Las paredes las pone el límite de la sala (App.jsx).
const CUERPO = 0.25
export const OBSTACULOS_MUSEO = (() => {
  const o = []
  const en = (position, rotation, radio, lado = 0) => {
    // lado: corrimiento a lo largo del objeto (su X local), en metros
    const g = rotation[1]
    o.push({ x: position[0] + lado * Math.cos(g), z: position[2] - lado * Math.sin(g), r: radio + CUERPO })
  }
  COLUMNAS.forEach(([x, z]) => o.push({ x, z, r: 0.24 + CUERPO }))
  BANCAS.forEach((b) => [-0.5, 0, 0.5].forEach((l) => en(b.position, b.rotation, 0.24, l)))
  const v = enPared(VITRINA_CRANEO.pared, VITRINA_CRANEO.s, VITRINA_CRANEO.dentro)
  en(v.position, v.rotation, 0.55)
  en(v.position, v.rotation, 0.25, -FICHA_LADO)
  // Vitrina de la espada: 1,5 m de ancho con sus cordones; se puede llegar hasta casi tocar el vidrio
  const circulo = (az, r, radio, lado = 0) => {
    const a = rad(az)
    o.push({ x: r * Math.sin(a) + lado * Math.cos(a), z: -r * Math.cos(a) + lado * Math.sin(a), r: radio + CUERPO })
  }
  ;[-0.45, 0, 0.45].forEach((l) => circulo(AZ_ESPADA, R_ESPADA, 0.42, l))
  circulo(AZ_ESPADA, R_ESPADA, 0.25, 1.25) // atril de la ficha, a su derecha
  // Zona de test: pedestal y atril del pasaporte (a la izquierda del pedestal, ver ZonaTest.jsx)
  circulo(AZ_ZONA, R_ZONA, 0.3)
  circulo(AZ_ZONA, R_ZONA - 0.2, 0.42, -1.0)
  // Panel del guía, al frente (Museo.jsx): 1,3 m de ancho a la altura de la cintura
  ;[-0.45, 0, 0.45].forEach((x) => o.push({ x, z: -1.75, r: 0.22 + CUERPO }))
  return o
})()

const CREMA = '#efe6d2'
const MADERA = '#4a3320'
const MADERA_CLARA = '#6e4a2b'
const MADERA_VIGA = '#4f3420'
const ALMAGRE = '#8e4433' // rojo tierra de los zócalos coloniales
const ALMAGRE_OSCURO = '#6e3327'
const MATERIAL_HUECO = new THREE.MeshStandardMaterial({ color: '#e9e0cc', roughness: 0.95, side: THREE.DoubleSide })

// Pared de adobe encalada: blanco cálido con un grano leve de cal. La textura se repite cada 2 m (UV en metros).
function texturaPared() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#ece3cf'
  g.fillRect(0, 0, 256, 256)
  for (let k = 0; k < 2600; k++) {
    const v = Math.sin(k * 12.9898) * 43758.5453
    const r = v - Math.floor(v)
    g.fillStyle = r > 0.5 ? 'rgba(255,250,240,0.05)' : 'rgba(110,90,60,0.05)'
    g.fillRect((k * 37) % 256, (k * 91 + Math.floor(r * 256)) % 256, 2, 2)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(0.5, 0.5)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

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
          const { pared, s } = lugarCuadro(i)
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

// Pared de adobe encalada, con los huecos de sus ventanas
function Pared({ pared, textura }) {
  const geo = useMemo(() => {
    const L = largoPared(pared)
    const f = new THREE.Shape()
    f.moveTo(-L / 2, 0)
    f.lineTo(L / 2, 0)
    f.lineTo(L / 2, TECHO)
    f.lineTo(-L / 2, TECHO)
    f.lineTo(-L / 2, 0)
    VENTANAS.filter((v) => v.pared === pared).forEach((v) => {
      const h = formaVentana(VENTANA.ancho, VENTANA.alto)
      const p = new THREE.Path(h.getPoints(24).map((q) => new THREE.Vector2(q.x + v.s, q.y + VENTANA.abajo)))
      f.holes.push(p)
    })
    return new THREE.ShapeGeometry(f, 24) // UV en metros: la textura se repite por metro
  }, [pared])
  useEffect(() => () => geo.dispose(), [geo])
  const L = largoPared(pared)
  const { position, rotation } = enPared(pared, 0)
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geo}>
        <meshStandardMaterial map={textura} roughness={0.95} />
      </mesh>
      {/* Zócalo pintado de almagre, con su filete, y el pasamanos de madera */}
      <mesh position={[0, 0.45, 0.02]} raycast={() => null}>
        <planeGeometry args={[L, 0.9]} />
        <meshStandardMaterial color={ALMAGRE} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.88, 0.022]} raycast={() => null}>
        <planeGeometry args={[L, 0.025]} />
        <meshStandardMaterial color="#c9a45a" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.92, 0.03]} raycast={() => null}>
        <boxGeometry args={[L, 0.05, 0.05]} />
        <meshStandardMaterial color={MADERA} roughness={0.7} />
      </mesh>
      {/* Cornisa de yeso y, encima, la solera de madera donde se apoyan las vigas */}
      <mesh position={[0, TECHO - 0.32, 0.05]} raycast={() => null}>
        <boxGeometry args={[L, 0.12, 0.1]} />
        <meshStandardMaterial color={CREMA} roughness={0.8} />
      </mesh>
      <mesh position={[0, TECHO - 0.13, 0.1]} raycast={() => null}>
        <boxGeometry args={[L, 0.26, 0.2]} />
        <meshStandardMaterial color={MADERA_VIGA} roughness={0.8} />
      </mesh>
    </group>
  )
}

// Techo de tablas con vigas de madera a lo ancho de la sala, cada 1,1 m
const VIGAS = Array.from({ length: Math.floor(LARGO_SALA / 1.1) }, (_, i) => -MEDIO_Z + 0.55 + i * 1.1 + ((LARGO_SALA % 1.1) / 2))
function Techo() {
  const vigas = useRef()
  useEffect(() => {
    const m = new THREE.Matrix4()
    VIGAS.forEach((z, i) => vigas.current.setMatrixAt(i, m.makeTranslation(0, TECHO - 0.12, z)))
    vigas.current.instanceMatrix.needsUpdate = true
  }, [])
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, TECHO, 0]} raycast={() => null}>
        <planeGeometry args={[ANCHO_SALA, LARGO_SALA]} />
        <meshStandardMaterial color="#8a6442" roughness={0.9} />
      </mesh>
      <instancedMesh ref={vigas} args={[null, null, VIGAS.length]} raycast={() => null}>
        <boxGeometry args={[ANCHO_SALA, 0.24, 0.18]} />
        <meshStandardMaterial color={MADERA_VIGA} roughness={0.8} />
      </instancedMesh>
    </group>
  )
}

export function ParedesYPiso() {
  const pared = useMemo(texturaPared, [])
  const piso = usePisoMadera(LARGO_SALA)
  // el piso es rectangular: la textura se repite igual a lo ancho y a lo largo (no se estira)
  const geoPiso = useMemo(() => {
    const g = new THREE.PlaneGeometry(ANCHO_SALA, LARGO_SALA)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (ANCHO_SALA / LARGO_SALA))
    return g
  }, [])
  useEffect(() => () => geoPiso.dispose(), [geoPiso])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} geometry={geoPiso}>
        {/* Piso de madera de verdad (pisoMadera.js); un poco más claro para que la sala no se vea oscura */}
        <meshStandardMaterial {...piso} color="#f2e6d8" normalScale={[0.6, 0.6]} />
      </mesh>
      {NOMBRES_PAREDES.map((p) => (
        <Pared key={p} pared={p} textura={pared} />
      ))}
      <Molduras />
      <Techo />
      {VENTANAS.map((v) => (
        <Ventana key={v.pared + v.s} {...v} />
      ))}
    </group>
  )
}

// ---- Columnas, luces y mesa de exhibición (modelos de Wilmer, scripts/museo-columna-luces.py) ----
// Las copias de cada modelo van unidas en una sola malla por material, para no recargar las gafas.
const MODELOS = `${import.meta.env.BASE_URL}modelos/`
// Lámparas: dos filas de tres, colgadas bajo las vigas
const ALTO_LAMPARA = TECHO - 0.24
const LAMPARAS = [-2.8, 2.8].flatMap((x) => [-4.4, 0, 4.4].map((z) => [x, z]))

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

const M_COLUMNAS = COLUMNAS.map(([x, z]) => new THREE.Matrix4().makeRotationY(Math.atan2(-x, -z)).setPosition(x, 0, z))
const M_PLAFONES = LAMPARAS.map(([x, z]) => new THREE.Matrix4().makeTranslation(x, ALTO_LAMPARA, z))
// Focos de riel: uno por cuadro, a 1,5 m de la pared, apuntando al cuadro.
// El foco del modelo apunta a +X, a lo largo del riel: un cuarto de vuelta, y apunta a la pared
const CUARTO = new THREE.Matrix4().makeRotationY(Math.PI / 2)
const M_FOCOS = MUSEO_CUADROS.map((c, i) => {
  const { pared, s } = lugarCuadro(i)
  return matrizEnPared(pared, s, 1.5, ALTO_LAMPARA).multiply(CUARTO)
})

function ColumnasYLuces() {
  return (
    <group>
      <Copias archivo="columna.glb" matrices={M_COLUMNAS} />
      <Copias archivo="luz-techo.glb" matrices={M_PLAFONES} />
      <Copias archivo="foco-riel.glb" matrices={M_FOCOS} />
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

// ---- Ventanas: luz de día, para que la sala no parezca cerrada ----
// Ventanas altas con arco, hondas como en las paredes de adobe, con marco y cuadrícula de madera y postigos abiertos.
// Por el vidrio se ve Quito: un trozo de la foto de la Cima de la Libertad en cada ventana (src/sala.js, vista).
const VENTANA = { ancho: 1.15, abajo: 1.05, alto: 2.6 } // alto del rectángulo; encima va el arco
function formaVentana(ancho, alto) {
  const w = ancho / 2
  const s = new THREE.Shape()
  s.moveTo(-w, 0)
  s.lineTo(w, 0)
  s.lineTo(w, alto)
  s.absarc(0, alto, w, 0, Math.PI, false)
  s.lineTo(-w, 0)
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
const MADERA_VENTANA = '#5b3b22'
const OCULTO = new THREE.MeshBasicMaterial({ visible: false })
function Ventana({ pared, s, vista: recorte }) {
  const vista = useVistaQuito()
  const { ancho, abajo, alto } = VENTANA
  const [vidrio, marco, hondo] = useMemo(() => {
    const v = new THREE.ShapeGeometry(formaVentana(ancho - 0.16, alto - 0.08), 24)
    const m = formaVentana(ancho, alto)
    m.holes.push(formaVentana(ancho - 0.16, alto - 0.08))
    const mg = new THREE.ExtrudeGeometry(m, { depth: 0.08, bevelEnabled: false, curveSegments: 24 })
    // el hueco en el adobe: solo los lados de la forma extruida (las tapas no se dibujan)
    const h = new THREE.ExtrudeGeometry(formaVentana(ancho, alto), { depth: GROSOR_PARED, bevelEnabled: false, curveSegments: 24 })
    return [v, mg, h]
  }, [ancho, alto])
  // la foto (plana, con los nombres de los volcanes arriba) se reparte entre las ventanas; cada una muestra la ciudad
  // y el horizonte, sin los letreros
  const mapa = useMemo(() => {
    if (!vista) return null
    const t = vista.clone()
    t.repeat.set(0.12, 0.44)
    t.offset.set(recorte, 0.3)
    t.needsUpdate = true
    return t
  }, [vista, recorte])
  useEffect(() => () => [vidrio, marco, hondo].forEach((g) => g.dispose()), [vidrio, marco, hondo])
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
  const fondo = -GROSOR_PARED + 0.12 // el vidrio va hacia afuera, en el fondo del hueco
  const hoja = { ancho: ancho / 2, alto: alto * 0.92 }
  return (
    <group {...enPared(pared, s, 0, abajo)}>
      <mesh geometry={hondo} position={[0, 0, -GROSOR_PARED]} material={[OCULTO, MATERIAL_HUECO]} raycast={() => null} />
      <group position={[0, 0, fondo]}>
        <mesh geometry={vidrio} position={[0, 0.04, 0.005]} raycast={() => null}>
          {/* con key: el material se rehace al llegar la foto (si no, se queda sin textura, en blanco) */}
          <meshBasicMaterial key={mapa ? 'foto' : 'cielo'} map={mapa} color={mapa ? '#ffffff' : '#bcd6e6'} toneMapped={false} />
        </mesh>
        <mesh geometry={marco} raycast={() => null}>
          <meshStandardMaterial color={MADERA_VENTANA} roughness={0.7} />
        </mesh>
        {/* Cuadrícula de madera */}
        <mesh position={[0, barras + 0.04, 0.05]} raycast={() => null}>
          <boxGeometry args={[0.04, barras * 2, 0.04]} />
          <meshStandardMaterial color={MADERA_VENTANA} roughness={0.7} />
        </mesh>
        {[0.25, 0.5, 0.75].map((k) => (
          <mesh key={k} position={[0, 0.04 + (alto - 0.08) * k, 0.05]} raycast={() => null}>
            <boxGeometry args={[ancho - 0.16, 0.035, 0.04]} />
            <meshStandardMaterial color={MADERA_VENTANA} roughness={0.7} />
          </mesh>
        ))}
      </group>
      {/* Postigos de madera, abiertos contra los lados del hueco */}
      {[-1, 1].map((lado) => (
        <group key={lado} position={[(lado * ancho) / 2, 0.05, -0.02]} rotation={[0, lado * 1.45, 0]}>
          <mesh position={[(-lado * hoja.ancho) / 2, hoja.alto / 2, 0]} raycast={() => null}>
            <boxGeometry args={[hoja.ancho, hoja.alto, 0.04]} />
            <meshStandardMaterial color={MADERA} roughness={0.75} />
          </mesh>
          {[0.27, 0.73].map((k) => (
            <mesh key={k} position={[(-lado * hoja.ancho) / 2, hoja.alto * k, 0.025]} raycast={() => null}>
              <boxGeometry args={[hoja.ancho - 0.12, hoja.alto * 0.38, 0.015]} />
              <meshStandardMaterial color={MADERA_CLARA} roughness={0.75} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Alféizar */}
      <mesh position={[0, -0.03, 0.04]} raycast={() => null}>
        <boxGeometry args={[ancho + 0.2, 0.06, 0.16]} />
        <meshStandardMaterial color={MADERA} roughness={0.7} />
      </mesh>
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
  const { pared, s } = lugarCuadro(i)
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
  const { pared, s } = lugarCuadro(i)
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
  const titulo = enPared('atras', 0, 0.06, 3.65)
  return (
    <group>
      <ParedesYPiso />
      {/* Columnas en las esquinas, lámparas y focos de los cuadros */}
      <ColumnasYLuces />

      {MUSEO_CUADROS.map((c, i) => (
        <CuadroGaleria key={c.id} c={c} i={i} />
      ))}
      <PanelCuadro />
      <group {...titulo}>
        <mesh>
          <planeGeometry args={[3.2, 0.3]} />
          <meshBasicMaterial color="#3a2a1c" />
        </mesh>
        <Text font={FONT_BOLD} fontSize={0.17} position={[0, 0, 0.01]} color="#E8B84A" anchorX="center" anchorY="middle">
          Galería de la Independencia
        </Text>
      </group>

      {/* Los personajes van a la derecha de su cuadro: Sucre entre su retrato y su carta, Bolívar en la esquina entre
          su retrato y su carta, Mariana a la derecha del suyo. Cuando te acercas, te saludan o te cuentan. */}
      <SucreMuseo {...enPared('atras', -1.1, 1.1)} dice={loc.item(SUCRE_MUSEO)} />
      <BolivarMuseo
        position={[MEDIO_X - 1.2, 0, MEDIO_Z - 1.2]}
        rotation={haciaCentro(135)}
        dice={loc.item(MUSEO_CUADROS.find((x) => x.id === 'museo-bolivar'))}
      />
      <MarianaMuseo {...enPared('atras', 3.3, 1.1)} />

      {BANCAS.map((b) => (
        <Banca key={b.id} {...b} />
      ))}

      <Vitrina {...VITRINA_CRANEO} titulo="El cráneo de Sucre (representación)" ficha={CRANEO_SUCRE} onClick={() => alternar(loc.item(CRANEO_SUCRE))}>
        <Craneo />
      </Vitrina>
      {/* La espada de Bolívar, delante de la galería y de frente al centro: se puede tomar con la mano */}
      <EspadaBolivar />
    </group>
  )
}

useGLTF.preload(MODELOS + 'columna.glb')
useGLTF.preload(MODELOS + 'luz-techo.glb')
useGLTF.preload(MODELOS + 'foco-riel.glb')
useGLTF.preload(MODELOS + 'mesa-exhibicion.glb')
