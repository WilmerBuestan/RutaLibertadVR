import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS } from '../plaza.js'

// Carretas tiradas por caballos que dan la vuelta a la plaza por las calles (Venezuela, Espejo, García Moreno y
// Chile), y una parada. El modelo es de relleno (scripts/carreta.py): si Wilmer pasa uno mejor, basta con que
// tenga las mismas piezas ('rueda-izq', 'rueda-der', 'pata-1'..'pata-4') o, si no las tiene, se mueve entero.
const RUTA = `${import.meta.env.BASE_URL}modelos/carreta.glb`
const RADIO_RUEDA = 0.65
const VELOCIDAD = 1.5 // m/s, al paso
const PISO = PLAZA_DATOS.piso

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

function Carreta({ rec, inicio, parada }) {
  const { scene } = useGLTF(RUTA)
  const grupo = useRef()
  const piezas = useMemo(() => {
    const c = scene.clone(true)
    const p = { c, ruedas: [], patas: [] }
    c.traverse((o) => {
      if (o.isMesh) o.raycast = () => null
      if (o.name.startsWith('rueda')) p.ruedas.push(o)
      if (o.name.startsWith('pata')) p.patas.push(o)
    })
    return p
  }, [scene])

  useFrame(({ clock }) => {
    const g = grupo.current
    if (!g) return
    const t = clock.elapsedTime
    let d
    if (parada) d = inicio
    else d = (inicio + VELOCIDAD * t) % rec.largo
    const tr = rec.tramos.find((s) => d < s.desde + s.l) ?? rec.tramos[rec.tramos.length - 1]
    const f = (d - tr.desde) / tr.l
    g.position.set(tr.a[0] + (tr.b[0] - tr.a[0]) * f, PISO, tr.a[1] + (tr.b[1] - tr.a[1]) * f)
    g.rotation.y = Math.atan2(tr.b[0] - tr.a[0], tr.b[1] - tr.a[1])
    if (parada) {
      // el caballo parado mueve apenas una pata
      piezas.patas.forEach((p, i) => (p.rotation.x = i === 0 ? Math.max(0, Math.sin(t * 0.7)) * 0.25 : 0))
      return
    }
    const recorrido = VELOCIDAD * t
    piezas.ruedas.forEach((r) => (r.rotation.x = recorrido / RADIO_RUEDA))
    const paso = recorrido * 2.2
    piezas.patas.forEach((p, i) => (p.rotation.x = Math.sin(paso + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.35))
  })

  return (
    <group ref={grupo}>
      <primitive object={piezas.c} />
    </group>
  )
}

export default function Carretas() {
  const rec = useMemo(vuelta, [])
  return (
    <group>
      {[0, 0.33, 0.66].map((f) => (
        <Carreta key={f} rec={rec} inicio={rec.largo * f} />
      ))}
      {/* una parada en la calle Chile, frente a los portales */}
      <Carreta rec={rec} inicio={rec.largo * 0.88} parada />
    </group>
  )
}

useGLTF.preload(RUTA)
