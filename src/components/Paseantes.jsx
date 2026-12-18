import { useEffect, useMemo } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS, alturaPisoPlaza } from '../plaza.js'

// Gente en la Plaza Grande: paseantes que caminan por los caminos de la plaza y grupos que conversan.
// Son los mismos modelos de los aguadores en versión liviana (scripts/paseantes.py): hombres con poncho y sombrero, y mujeres
// con rebozo y pollera. Todos los de un tipo se dibujan de una vez (InstancedMesh) y la tarjeta gráfica los mueve
// leyendo las posiciones de una tabla, sin huesos: dos llamadas de dibujo para toda la gente.
const RUTA = `${import.meta.env.BASE_URL}modelos/paseantes.bin`
const ZANCADA = 1.538 // m que avanza un ciclo de la animación de caminar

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

const CAMISA = ['#e4dccb', '#d8cdb8', '#cfc6b4', '#b9a88c']
const PANTALON = ['#e2dac8', '#cdbfa4', '#5a4a38', '#3a3430', '#4a4a52']
const FALDA = ['#6a1f2a', '#1f2f5a', '#2f4a2a', '#5a3a1a', '#26232a', '#6a3a5a']
const PONCHO = ['#8a2a22', '#2b3a66', '#5a3420', '#6a5230', '#2a2a30', '#4a3a63', '#3a4a34', '#a08a68']
const REBOZO = ['#a8566a', '#5a3350', '#2a2a36', '#8a3a30', '#3a4f7a', '#b89a70']
const SOMBRERO = ['#d9c79a', '#c9b48a', '#3a2a1a', '#1e1a16', '#6a5238']
const RAYA = ['#d8d0c4', '#8b7fa8', '#d9b46a', '#2a2233']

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

// Lee paseantes.bin: por tipo, posiciones y normales de cada cuadro (en texturas), UV, parte de la ropa e índices
function leer(buffer) {
  const largo = new DataView(buffer).getUint32(0, true)
  const { cuadros, tipos } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, largo)))
  const total = Object.values(cuadros).reduce((a, b) => a + b, 0)
  let en = 4 + largo
  const tomar = (Tipo, n) => {
    const a = new Tipo(buffer.slice(en, en + n * Tipo.BYTES_PER_ELEMENT))
    en += n * Tipo.BYTES_PER_ELEMENT
    return a
  }
  const r = { cuadros }
  for (const [nombre, { vertices: V, indices }] of Object.entries(tipos)) {
    const tabla = () => {
      const t = new THREE.DataTexture(tomar(Uint16Array, V * total * 4), V, total, THREE.RGBAFormat, THREE.HalfFloatType)
      t.needsUpdate = true
      return t
    }
    const pos = tabla()
    const nor = tabla()
    const g = new THREE.BufferGeometry()
    // la posición de verdad sale de la tabla: aquí solo va el número de vértice
    const num = new Float32Array(V * 3)
    for (let i = 0; i < V; i++) num[i * 3] = i
    g.setAttribute('position', new THREE.BufferAttribute(num, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(tomar(Float32Array, V * 2), 2))
    g.setAttribute('parte', new THREE.BufferAttribute(tomar(Float32Array, V), 1))
    g.setIndex(new THREE.BufferAttribute(tomar(Uint32Array, indices), 1))
    r[nombre] = { g, pos, nor }
  }
  return r
}

// Lambert (como el resto de la plaza) con los vértices de la tabla y la ropa teñida por persona
function crearMaterial({ pos, nor }, map) {
  const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.tPos = { value: pos }
    s.uniforms.tNor = { value: nor }
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform highp sampler2D tPos, tNor;
        attribute float parte;
        attribute vec3 iAnim; // primer cuadro, cuántos, en cuál va (0 a 1)
        attribute vec3 iTinte1, iTinte2, iTinte3, iTinte4, iRaya;
        varying vec4 vTinte; varying vec3 vRaya; varying float vManto;
        vec3 deTabla(sampler2D t) {
          float f = iAnim.z * iAnim.y;
          int a = int(floor(f)), n = int(iAnim.y), b0 = int(iAnim.x), v = int(position.x + 0.5);
          return mix(texelFetch(t, ivec2(v, b0 + a % n), 0).xyz, texelFetch(t, ivec2(v, b0 + (a + 1) % n), 0).xyz, fract(f));
        }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 objectNormal = normalize(deTabla(tNor));
        vTinte = parte < 0.5 ? vec4(0.0) : vec4(parte < 1.5 ? iTinte1 : parte < 2.5 ? iTinte2 : parte < 3.5 ? iTinte3 : iTinte4, 1.0);
        vManto = step(3.5, parte); vRaya = iRaya;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = deTabla(tPos);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vTinte; varying vec3 vRaya; varying float vManto;')
      .replace(
        '#include <map_fragment>',
        `vec3 tela = vTinte.rgb;
        float u = min(vMapUv.x, 1.0 - vMapUv.x); // franjas a los dos lados del poncho
        float raya = step(0.14, u) * step(u, 0.165) + step(0.19, u) * step(u, 0.23) * 0.6;
        tela = mix(tela, vRaya, raya * vManto);
        diffuseColor.rgb = vTinte.a > 0.5 ? tela : texture2D(map, vMapUv).rgb;`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * 0.45;')
  }
  return m
}

// Las personas: dónde están, cómo visten y cómo se mueven
function crearPersonas() {
  const r = azar(1822)
  const gente = []
  const vestir = (p) => {
    p.mujer = r() < 0.45
    p.escala = (p.mujer ? 0.9 : 0.96) + r() * 0.12
    p.colores = [
      elegir(r, SOMBRERO),
      elegir(r, CAMISA),
      elegir(r, p.mujer ? FALDA : PANTALON),
      elegir(r, p.mujer ? REBOZO : PONCHO),
      elegir(r, RAYA),
    ]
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

const base = new THREE.Matrix4()
const pos = new THREE.Vector3()
const q = new THREE.Quaternion()
const eje = new THREE.Vector3(0, 1, 0)
const esc = new THREE.Vector3()

export default function Paseantes() {
  const buffer = useLoader(THREE.FileLoader, RUTA, (l) => l.setResponseType('arraybuffer'))
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}modelos/aguadores.glb`)
  const grupos = useMemo(() => {
    const map = scene.getObjectByName('hombre').material.map
    const tabla = leer(buffer)
    const gente = crearPersonas()
    const { walk, idle } = tabla.cuadros
    return ['hombre', 'mujer'].map((tipo) => {
      const personas = gente.filter((p) => p.mujer === (tipo === 'mujer'))
      const n = personas.length
      const { g, pos, nor } = tabla[tipo]
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)
      anim.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute('iAnim', anim)
      const c = new THREE.Color()
      ;['iTinte1', 'iTinte2', 'iTinte3', 'iTinte4', 'iRaya'].forEach((nombre, k) => {
        const a = new Float32Array(n * 3)
        personas.forEach((p, i) => c.set(p.colores[k]).toArray(a, i * 3))
        g.setAttribute(nombre, new THREE.InstancedBufferAttribute(a, 3))
      })
      personas.forEach((p, i) => anim.setXYZ(i, p.quieto ? walk : 0, p.quieto ? idle : walk, 0))
      const material = crearMaterial({ pos, nor }, map)
      const malla = new THREE.InstancedMesh(g, material, n)
      malla.frustumCulled = false
      malla.raycast = () => null
      return { personas, anim, malla, soltar: () => [g, pos, nor, material, malla].forEach((x) => x.dispose()) }
    })
  }, [buffer, scene])
  useEffect(() => () => grupos.forEach((x) => x.soltar()), [grupos])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (const { personas, anim, malla } of grupos) {
      personas.forEach((p, i) => {
        let x, z, rumbo
        if (p.quieto) {
          ;[x, z] = p.quieto
          rumbo = p.mira + Math.sin(t * 0.3 + p.fase) * 0.25
          anim.setZ(i, (t / 6 + p.fase) % 1)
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
          anim.setZ(i, ((p.velocidad * t) / (ZANCADA * p.escala) + p.inicio) % 1)
        }
        pos.set(x, alturaPisoPlaza(x, z), z) // en la plaza o en el atrio de la Catedral
        q.setFromAxisAngle(eje, rumbo)
        base.compose(pos, q, esc.setScalar(p.escala))
        malla.setMatrixAt(i, base)
      })
      malla.instanceMatrix.needsUpdate = true
      anim.needsUpdate = true
    }
  })

  return grupos.map(({ malla }, i) => <primitive key={i} object={malla} />)
}
