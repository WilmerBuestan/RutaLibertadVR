import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS, alturaPisoPlaza } from '../plaza.js'

// Gente en la Plaza Grande: paseantes que caminan por los caminos de la plaza y grupos que conversan.
// Son figuras simples hechas aquí (sin archivos), todas en 7 InstancedMesh: unas pocas llamadas de dibujo aunque sean
// muchas personas, para que las gafas no se pongan lentas. Si se bajan modelos con animación de caminar, van en
// public/modelos/decorado/lista.json (Decorado.jsx) y estas figuras pueden quedarse de relleno.

// Caminos en coordenadas de la planta (x, z), según el trazado de la plaza (src/data/plaza.json).
// 'vuelta': recorrido cerrado; 'ida': va y vuelve por el mismo camino.
const { x: CX, z: CZ } = PLAZA_DATOS.monumento
const Q = PLAZA_DATOS.paseo // mitad del paseo que rodea los jardines
const RA = PLAZA_DATOS.anillo // camino en anillo alrededor del monumento
const anillo = Array.from({ length: 16 }, (_, i) => [CX + Math.cos((i * Math.PI) / 8) * RA, CZ + Math.sin((i * Math.PI) / 8) * RA])
const rayo = (grados, hasta) => {
  const a = (grados * Math.PI) / 180
  return [
    [CX + Math.cos(a) * (RA + 0.5), CZ + Math.sin(a) * (RA + 0.5)],
    [CX + Math.cos(a) * hasta, CZ + Math.sin(a) * hasta],
  ]
}
const CAMINOS = [
  // el paseo que rodea los jardines
  { tipo: 'vuelta', puntos: [[CX - Q, CZ - Q], [CX + Q, CZ - Q], [CX + Q, CZ + Q], [CX - Q, CZ + Q]], personas: 12 },
  // el anillo alrededor del monumento
  { tipo: 'vuelta', puntos: anillo, personas: 6 },
  // caminos en cruz y en diagonal, del anillo al paseo
  ...[0, 90, 180, 270].map((g) => ({ tipo: 'ida', puntos: rayo(g, Q), personas: 1 })),
  ...[45, 135, 225, 315].map((g) => ({ tipo: 'ida', puntos: rayo(g, Q * Math.SQRT2), personas: 1 })),
  // de las gradas del museo a la plaza, cruzando la calle
  { tipo: 'ida', puntos: [[-1.5, 24.5], [-1.5, CZ - Q]], personas: 2 },
  // la vereda del palacio y el atrio de la Catedral
  { tipo: 'ida', puntos: [[-30, 105.8], [30, 105.8]], personas: 2 },
  { tipo: 'ida', puntos: [[PLAZA_DATOS.catedral.atrio + 2.5, PLAZA_DATOS.catedral.z0 + 2], [PLAZA_DATOS.catedral.atrio + 2.5, PLAZA_DATOS.catedral.z1 - 4]], personas: 2 },
]
// Grupos que conversan, quietos: centro (x, z) y cuántos
const GRUPOS = [
  [[CX - 12, CZ - 29], 3],
  [[CX + 14, CZ - 28], 2],
  [[CX - 20, CZ + 28], 3],
  [[CX + 25, CZ], 2],
  [[PLAZA_DATOS.catedral.atrio + 3, CZ + 23], 3], // en el atrio de la Catedral
  [[-37, CZ - 5], 2], // en la calle Chile, frente a los portales del Palacio Arzobispal
  [[5, 105.6], 2], // en la vereda del palacio
]

const ROPA = ['#2e3a5a', '#6b2f2a', '#3d5a3a', '#7a6a4e', '#1f1f24', '#8a3a50', '#c9b48a', '#4a6a8a', '#5a3a6a', '#b85a2a']
const PANTALON = ['#2a2a30', '#3a3020', '#4a4a52', '#22304a', '#5a4a38']
const FALDA = ['#7a1f2a', '#1f3a6a', '#3a5a2a', '#6a4a1a', '#2a2a2a', '#8a5a7a']
const PONCHO = ['#9a2a20', '#6a2a1a', '#7a5a2a', '#2a3a5a']
const PIEL = ['#c99a74', '#a8794f', '#8a5e3c', '#d6ae8a', '#b88a62']
const SOMBRERO = ['#1e1a16', '#3a2a1a', '#e8e0c8', '#5a4a3a']

// Un número al azar que siempre sale igual (la plaza se ve igual cada vez)
function azar(semilla) {
  let s = semilla
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}
const elegir = (r, lista) => lista[Math.floor(r() * lista.length)]

// Recorrido cerrado como lista de tramos con su largo acumulado
function recorrido({ tipo, puntos }) {
  const p = puntos.map(([x, z]) => [x, z + DZ])
  const pts = tipo === 'ida' ? [...p, ...p.slice(1, -1).reverse()] : p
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

function geometrias() {
  const caja = (x, y, z, py) => new THREE.BoxGeometry(x, y, z).translate(0, py, 0)
  return {
    pierna: caja(0.13, 0.8, 0.14, -0.4), // pivote en la cadera
    torso: caja(0.38, 0.62, 0.22, 1.16),
    brazo: caja(0.09, 0.58, 0.1, -0.29), // pivote en el hombro
    cabeza: new THREE.SphereGeometry(0.11, 8, 6).translate(0, 1.59, 0),
    sombrero: mergeGeometries([
      new THREE.CylinderGeometry(0.18, 0.18, 0.03, 10).translate(0, 1.67, 0),
      new THREE.CylinderGeometry(0.09, 0.1, 0.12, 10).translate(0, 1.74, 0),
    ]),
    falda: new THREE.CylinderGeometry(0.19, 0.34, 0.78, 10).translate(0, 0.56, 0),
    poncho: new THREE.CylinderGeometry(0.16, 0.44, 0.55, 4).rotateY(Math.PI / 4).translate(0, 1.2, 0),
  }
}

// Las personas: dónde están, cómo visten y cómo se mueven
function crearPersonas() {
  const r = azar(1822)
  const gente = []
  const vestir = (p) => {
    p.mujer = r() < 0.45
    p.poncho = !p.mujer && r() < 0.35
    p.sombrero = r() < 0.7
    p.escala = 0.92 + r() * 0.14
    p.colores = {
      torso: elegir(r, ROPA),
      pierna: p.mujer ? elegir(r, PANTALON.slice(0, 2)) : elegir(r, PANTALON),
      piel: elegir(r, PIEL),
      sombrero: elegir(r, SOMBRERO),
      falda: elegir(r, FALDA),
      poncho: elegir(r, PONCHO),
    }
    return p
  }
  for (const c of CAMINOS) {
    const rec = recorrido(c)
    for (let i = 0; i < c.personas; i++) {
      gente.push(
        vestir({
          rec,
          inicio: (rec.largo * (i + r() * 0.6)) / c.personas,
          sentido: c.tipo === 'vuelta' && r() < 0.4 ? -1 : 1,
          velocidad: 0.95 + r() * 0.45,
          lado: (r() - 0.5) * 1.6, // no todos por la mitad del camino
        }),
      )
    }
  }
  for (const [[cx, cz], n] of GRUPOS) {
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n + r()
      const x = cx + Math.cos(a) * 0.65
      const z = cz + DZ + Math.sin(a) * 0.65
      gente.push(vestir({ quieto: [x, z], mira: Math.atan2(cx - x, cz + DZ - z), fase: r() * 10 }))
    }
  }
  return gente
}

const COPIAS = { pierna: 2, torso: 1, brazo: 2, cabeza: 1, sombrero: 1, falda: 1, poncho: 1 }
const base = new THREE.Matrix4()
const parte = new THREE.Matrix4()
const giro = new THREE.Matrix4()
const pos = new THREE.Vector3()
const q = new THREE.Quaternion()
const eje = new THREE.Vector3(0, 1, 0)
const esc = new THREE.Vector3()
const nada = new THREE.Matrix4().makeScale(0, 0, 0)

export default function Paseantes() {
  const gente = useMemo(crearPersonas, [])
  const geos = useMemo(geometrias, [])
  const material = useMemo(() => new THREE.MeshLambertMaterial({ color: new THREE.Color(1.8, 1.8, 1.8) }), [])
  const mallas = useRef({})

  // colores por persona (no cambian)
  useEffect(() => {
    const c = new THREE.Color()
    const m = mallas.current
    gente.forEach((p, i) => {
      const k = p.colores
      for (const j of [0, 1]) {
        m.pierna.setColorAt(i * 2 + j, c.set(k.pierna))
        m.brazo.setColorAt(i * 2 + j, c.set(p.poncho ? k.poncho : k.torso))
      }
      m.torso.setColorAt(i, c.set(k.torso))
      m.cabeza.setColorAt(i, c.set(k.piel))
      m.sombrero.setColorAt(i, c.set(k.sombrero))
      m.falda.setColorAt(i, c.set(k.falda))
      m.poncho.setColorAt(i, c.set(k.poncho))
    })
    Object.values(m).forEach((malla) => (malla.instanceColor.needsUpdate = true))
  }, [gente])

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose())
      material.dispose()
    },
    [geos, material],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const m = mallas.current
    if (!m.torso) return
    gente.forEach((p, i) => {
      let x, z, rumbo, paso
      if (p.quieto) {
        ;[x, z] = p.quieto
        rumbo = p.mira + Math.sin(t * 0.3 + p.fase) * 0.25
        paso = null
      } else {
        const { rec } = p
        const d = (((p.inicio + p.sentido * p.velocidad * t) % rec.largo) + rec.largo) % rec.largo
        const tr = rec.tramos.find((s) => d < s.desde + s.l) ?? rec.tramos[rec.tramos.length - 1]
        const f = (d - tr.desde) / tr.l
        const dx = ((tr.b[0] - tr.a[0]) / tr.l) * p.sentido
        const dz = ((tr.b[1] - tr.a[1]) / tr.l) * p.sentido
        x = tr.a[0] + (tr.b[0] - tr.a[0]) * f - dz * p.lado
        z = tr.a[1] + (tr.b[1] - tr.a[1]) * f + dx * p.lado
        rumbo = Math.atan2(dx, dz)
        paso = p.velocidad * t * 4.2 + p.inicio
      }
      const balanceo = paso === null ? 0 : Math.sin(paso)
      const salto = paso === null ? 0 : Math.abs(Math.cos(paso)) * 0.03
      pos.set(x, alturaPisoPlaza(x, z) + salto, z) // en la plaza o en el atrio de la Catedral
      q.setFromAxisAngle(eje, rumbo)
      esc.setScalar(p.escala)
      base.compose(pos, q, esc)

      const poner = (malla, idx, px, py, angulo) => {
        parte.makeTranslation(px, py, 0).multiply(giro.makeRotationX(angulo))
        malla.setMatrixAt(idx, parte.premultiply(base))
      }
      for (const j of [0, 1]) {
        const s = j ? 1 : -1
        poner(m.pierna, i * 2 + j, s * 0.1, 0.86, balanceo * 0.45 * s)
        const brazo = paso === null ? Math.sin(t * 1.5 + p.fase + j) * 0.08 : -balanceo * 0.4 * s
        poner(m.brazo, i * 2 + j, s * 0.245, 1.44, brazo)
      }
      m.torso.setMatrixAt(i, base)
      m.cabeza.setMatrixAt(i, base)
      m.sombrero.setMatrixAt(i, p.sombrero ? base : nada)
      m.falda.setMatrixAt(i, p.mujer ? base : nada)
      m.poncho.setMatrixAt(i, p.poncho ? base : nada)
    })
    Object.values(m).forEach((malla) => (malla.instanceMatrix.needsUpdate = true))
  })

  return (
    <group>
      {Object.entries(COPIAS).map(([nombre, n]) => (
        <instancedMesh
          key={nombre}
          ref={(o) => o && (mallas.current[nombre] = o)}
          args={[geos[nombre], material, gente.length * n]}
          frustumCulled={false}
          raycast={() => null}
        />
      ))}
    </group>
  )
}
