import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS } from '../plaza.js'
import { useAnimado, modelo } from './Animado.js'
import { preparar } from '../mate.js'
import { tela } from './Aguadores.jsx'

// Carretas que dan la vuelta a la plaza por las calles (Venezuela, Espejo, García Moreno y Chile), una parada junto a
// los portales y un jinete. La carreta es la «Wooden cart» de amanmelle armada con scripts/carreta.py (piezas 'rueda-izq', 'rueda-der', 'caballo' y
// 'pata-*'); el caballo, la yunta de bueyes y el jinete son modelos animados (docs/CREDITOS.md). Mientras cargan se ve
// el caballo de relleno de la carreta. Cada una lleva su carretero con poncho y las riendas en las manos (scripts/cochero.py).
const RUTA = modelo('carreta')
const RADIO_RUEDA = 0.65
const VELOCIDAD = 1.5 // m/s, al paso
const PISO = PLAZA_DATOS.piso
// cuánto avanza cada animal en una vuelta de su animación de caminar (para que las patas no patinen)
const PASO = { caballo: 1.7, bueyes: 1.3, jinete: 1.7 }
// los modelos miran hacia +z como la carreta; si alguno viniera al revés, se gira aquí
const GIRO = { caballo: 0, bueyes: 0, jinete: 0 }

// La vuelta por el medio de las calles, con las esquinas redondeadas
function vuelta() {
  const esq = PLAZA_DATOS.calles.map(([x, z]) => [x, z + DZ])
  const R = 3.5
  const pts = []
  esq.forEach((p, i) => {
    const a = esq[(i + esq.length - 1) % esq.length]
    const b = esq[(i + 1) % esq.length]
    const ua = new THREE.Vector2(a[0] - p[0], a[1] - p[1]).normalize()
    const ub = new THREE.Vector2(b[0] - p[0], b[1] - p[1]).normalize()
    for (let k = 0; k <= 4; k++) {
      const f = k / 4
      // curva entre el punto a R de la esquina hacia a y el punto a R hacia b
      const p0 = [p[0] + ua.x * R, p[1] + ua.y * R]
      const p2 = [p[0] + ub.x * R, p[1] + ub.y * R]
      pts.push([
        (1 - f) ** 2 * p0[0] + 2 * (1 - f) * f * p[0] + f ** 2 * p2[0],
        (1 - f) ** 2 * p0[1] + 2 * (1 - f) * f * p[1] + f ** 2 * p2[1],
      ])
    }
  })
  const tramos = []
  let largo = 0
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    tramos.push({ a, b, desde: largo, l })
    largo += l
  })
  return { tramos, largo }
}
const VUELTA = vuelta()
// con ?debug, window.__carretas guarda dónde va cada una (para mirarlas desde la consola o en las pruebas)
const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')
const anotar = (clave, g) => DEBUG && ((window.__carretas ??= {})[clave] = g)

// Pone el grupo en el punto `d` (metros) de la vuelta; `lado` lo corre a la izquierda (en la calle Chile, hacia la
// vereda de los portales)
function ubicar(g, d, lado = 0) {
  const { tramos, largo } = VUELTA
  d = ((d % largo) + largo) % largo
  const tr = tramos.find((s) => d < s.desde + s.l) ?? tramos[tramos.length - 1]
  const f = (d - tr.desde) / tr.l
  const dx = (tr.b[0] - tr.a[0]) / tr.l
  const dz = (tr.b[1] - tr.a[1]) / tr.l
  g.position.set(tr.a[0] + dx * tr.l * f + dz * lado, PISO, tr.a[1] + dz * tr.l * f - dx * lado)
  g.rotation.y = Math.atan2(dx, dz)
}

// Animal que tira o camina: la animación va al ritmo de la carreta; parado, come
function Tiro({ nombre, z = 0, parado }) {
  const { objeto, acciones } = useAnimado(nombre, parado ? '6 Eat' : 'Walk')
  useEffect(() => {
    const a = Object.values(acciones).find((x) => /walk/i.test(x.getClip().name))
    if (a && !parado) a.timeScale = (VELOCIDAD * a.getClip().duration) / PASO[nombre]
  }, [acciones, nombre, parado])
  return <primitive object={objeto} position={[0, 0, z]} rotation={[0, GIRO[nombre], 0]} />
}

// Cuando el modelo animado ya cargó (sale del Suspense), esconde el caballo de relleno
function AlCargar({ hacer, children }) {
  useEffect(hacer, [hacer])
  return children
}

// Carretero sentado en el banco: se mece con el andar de la carreta. Las riendas van de sus manos al freno del animal
const COCHERO = modelo('cochero')
const BANCO = [0, 1.61, 0.6]
const MANO = [0.19, 1.85, 0.93]
const FRENO = { caballo: [0.12, 1.6, 4.5], bueyes: [0.35, 1.3, 4.6] }
const cuero = new THREE.MeshLambertMaterial({ color: '#3a2416', emissive: '#1a0f08' })
function Cochero({ tiro, parado, poncho }) {
  const { scene } = useGLTF(COCHERO)
  const g = useRef()
  const persona = useMemo(() => {
    const c = preparar(scene.clone(true), 1.5)
    c.getObjectByName('cochero-poncho').material = tela(poncho)
    return c
  }, [scene, poncho])
  const riendas = useMemo(
    () =>
      [-1, 1].map((s) => {
        const a = new THREE.Vector3(MANO[0] * s, MANO[1], MANO[2])
        const b = new THREE.Vector3(FRENO[tiro][0] * s, FRENO[tiro][1], FRENO[tiro][2])
        const medio = a.clone().lerp(b, 0.5)
        medio.y -= 0.12 // cuelgan un poco
        return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, medio, b), 10, 0.009, 4)
      }),
    [tiro],
  )
  useEffect(() => () => riendas.forEach((x) => x.dispose()), [riendas])
  useFrame(({ clock }) => {
    if (!g.current) return
    const t = clock.elapsedTime
    const f = parado ? 0.25 : 1
    g.current.rotation.set(Math.sin(t * 5.2) * 0.018 * f, Math.sin(t * 0.5) * 0.05, Math.sin(t * 2.6) * 0.025 * f)
  })
  return (
    <>
      <group ref={g} position={BANCO}>
        <primitive object={persona} />
      </group>
      {riendas.map((x, i) => (
        <mesh key={i} geometry={x} material={cuero} raycast={() => null} />
      ))}
    </>
  )
}

function Carreta({ inicio, parada, lado = 0, tiro = 'caballo', poncho = 'rojo' }) {
  const { scene } = useGLTF(RUTA)
  const grupo = useRef()
  const piezas = useMemo(() => {
    const c = preparar(scene.clone(true), 1.3)
    const p = { c, ruedas: [], relleno: [] }
    c.traverse((o) => {
      if (o.isMesh) o.raycast = () => null
      if (o.name.startsWith('rueda')) p.ruedas.push(o)
      if (o.name.startsWith('pata') || o.name === 'caballo') p.relleno.push(o)
    })
    p.esconder = () => p.relleno.forEach((o) => (o.visible = false))
    return p
  }, [scene])

  useFrame(({ clock }) => {
    const g = grupo.current
    if (!g) return
    const recorrido = parada ? 0 : VELOCIDAD * clock.elapsedTime
    ubicar(g, inicio + recorrido, lado)
    anotar(tiro + Math.round(inicio), g)
    piezas.ruedas.forEach((r) => (r.rotation.x = recorrido / RADIO_RUEDA))
  })

  return (
    <group ref={grupo}>
      <primitive object={piezas.c} />
      <Suspense fallback={null}>
        <Cochero tiro={tiro} parado={parada} poncho={poncho} />
      </Suspense>
      <Suspense fallback={null}>
        <AlCargar hacer={piezas.esconder}>
          <Tiro nombre={tiro} z={tiro === 'bueyes' ? 3.4 : 3.2} parado={parada} />
        </AlCargar>
      </Suspense>
    </group>
  )
}

function Jinete({ inicio }) {
  const grupo = useRef()
  useFrame(({ clock }) => {
    if (!grupo.current) return
    ubicar(grupo.current, inicio + VELOCIDAD * clock.elapsedTime)
    anotar('jinete', grupo.current)
  })
  return (
    <group ref={grupo}>
      <Tiro nombre="jinete" />
    </group>
  )
}

export default function Carretas() {
  const L = VUELTA.largo
  return (
    <group>
      <Carreta inicio={0} />
      <Carreta inicio={L * 0.33} tiro="bueyes" poncho="azul" />
      <Carreta inicio={L * 0.66} poncho="vino" />
      <Suspense fallback={null}>
        <Jinete inicio={L * 0.5} />
      </Suspense>
      {/* una parada en la calle Chile, arrimada a la vereda de los portales, con el caballo comiendo */}
      <Carreta inicio={L * 0.88} parada lado={1.9} poncho="morado" />
    </group>
  )
}

useGLTF.preload(RUTA)
useGLTF.preload(COCHERO)
