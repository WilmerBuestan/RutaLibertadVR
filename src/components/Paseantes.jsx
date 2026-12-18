import { useEffect, useMemo } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS, alturaPisoPlaza } from '../plaza.js'

// Gente en la Plaza Grande: paseantes que caminan por los caminos de la plaza y grupos que conversan.
// Son los mismos modelos de los aguadores en versión liviana (scripts/paseantes.py): hombres con poncho y sombrero, y mujeres
// con rebozo y pollera; y criollos salidos de la lámina de Wilmer (scripts/criollos.py): hombres de levita, sombrero de
// copa y bastón, y mujeres de vestido con volantes, mantilla y peineta. Todos los de un tipo se dibujan de una vez (InstancedMesh) y la tarjeta gráfica los mueve
// leyendo las posiciones de una tabla, sin huesos: cuatro llamadas de dibujo para toda la gente.
const RUTAS = ['paseantes', 'criollos'].map((n) => `${import.meta.env.BASE_URL}modelos/${n}.bin`)
const ROPA_CRIOLLOS = `${import.meta.env.BASE_URL}texturas/criollos.webp`
const ZANCADA = 1.538 // m que avanza un ciclo de la animación de caminar (los criollos traen la suya en el archivo)

// Caminos en coordenadas de la planta (x, z), según el trazado de la plaza (src/data/plaza.json).
// 'vuelta': recorrido cerrado; 'ida': va y vuelve por el mismo camino. 'criollos': qué parte de las personas lo son; una
// criolla siempre pasea del brazo de un criollo (van lado a lado).
const { x: CX, z: CZ } = PLAZA_DATOS.monumento
const Q = PLAZA_DATOS.paseo // mitad del paseo que rodea los jardines
const RA = PLAZA_DATOS.anillo // camino en anillo alrededor del monumento
const QV = Q + 0.4 // por dónde caminan: entre las bancas y los faroles
const RV = RA + 0.75
const anillo = Array.from({ length: 16 }, (_, i) => [CX + Math.cos((i * Math.PI) / 8) * RV, CZ + Math.sin((i * Math.PI) / 8) * RV])
const rayo = (grados, hasta) => {
  const a = (grados * Math.PI) / 180
  return [
    [CX + Math.cos(a) * (RA + 2.6), CZ + Math.sin(a) * (RA + 2.6)],
    [CX + Math.cos(a) * (hasta - 1.4), CZ + Math.sin(a) * (hasta - 1.4)],
  ]
}
const CAMINOS = [
  // el paseo que rodea los jardines
  { tipo: 'vuelta', puntos: [[CX - QV, CZ - QV], [CX + QV, CZ - QV], [CX + QV, CZ + QV], [CX - QV, CZ + QV]], personas: 12, criollos: 0.4 },
  // el anillo alrededor del monumento
  { tipo: 'vuelta', puntos: anillo, personas: 6, criollos: 0.5 },
  // caminos en cruz y en diagonal, del anillo al paseo
  ...[0, 90, 180, 270].map((g) => ({ tipo: 'ida', puntos: rayo(g, Q), personas: 1 })),
  ...[45, 135, 225, 315].map((g) => ({ tipo: 'ida', puntos: rayo(g, Q * Math.SQRT2), personas: 1, criollos: 1 })),
  // de las gradas del museo a la plaza, cruzando la calle
  { tipo: 'ida', puntos: [[-1.5, 24.5], [-1.5, CZ - Q]], personas: 2, criollos: 1 },
  // la vereda del palacio y el atrio de la Catedral
  { tipo: 'ida', puntos: [[-30, 104.8], [2, 104.8]], personas: 2, criollos: 1 },
  { tipo: 'ida', puntos: [[PLAZA_DATOS.catedral.atrio + 1.9, PLAZA_DATOS.catedral.z0 + 2], [PLAZA_DATOS.catedral.atrio + 1.9, PLAZA_DATOS.catedral.z1 - 4]], personas: 2, criollos: 0.5 },
]
// Grupos que conversan, quietos: centro (x, z), cuántos y si son criollos
const GRUPOS = [
  [[CX - 12, CZ - 28.45], 3],
  [[CX + 12, CZ - 28.3], 2, true],
  [[CX - 23, CZ + 28.45], 3],
  [[CX + 28.45, CZ + 5], 2],
  [[PLAZA_DATOS.catedral.atrio + 4.75, CZ + 23], 3, true], // en el atrio de la Catedral
  [[-37, CZ - 5], 2], // en la calle Chile, frente a los portales del Palacio Arzobispal
  [[8, 105.3], 2, true], // en la vereda del palacio
]

const CAMISA = ['#e4dccb', '#d8cdb8', '#cfc6b4', '#b9a88c']
const PANTALON = ['#e2dac8', '#cdbfa4', '#5a4a38', '#3a3430', '#4a4a52']
const FALDA = ['#6a1f2a', '#1f2f5a', '#2f4a2a', '#5a3a1a', '#26232a', '#6a3a5a']
const PONCHO = ['#8a2a22', '#2b3a66', '#5a3420', '#6a5230', '#2a2a30', '#4a3a63', '#3a4a34', '#a08a68']
const REBOZO = ['#a8566a', '#5a3350', '#2a2a36', '#8a3a30', '#3a4f7a', '#b89a70']
const SOMBRERO = ['#d9c79a', '#c9b48a', '#3a2a1a', '#1e1a16', '#6a5238']
// criollos: levita, chaleco y pantalón; y el vestido de las mujeres
const LEVITA = ['#2b2320', '#1d2540', '#22382c', '#4a2226', '#3d3c42', '#4d3a26']
const CHALECO = ['#b08a4a', '#8a2f2c', '#d8ccb0', '#4f6a52', '#5a6488']
const PANTALON_CRIOLLO = ['#d8c8a6', '#e4ddcc', '#8d8577', '#5c564e']
const VESTIDO = ['#b8812f', '#7c2433', '#2c4a6e', '#3c6148', '#b9788a', '#d9ccb2', '#54376a']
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

// Recorrido cerrado como lista de tramos con su largo acumulado. Cada punta de tramo trae hacia dónde queda la derecha
// de quien camina (`oa`, `ob`): así cada persona va por su carril, a `lado` metros del centro, y dobla sin saltos. En los
// de ida y vuelta, al llegar a la punta cruza al otro lado del camino y regresa.
const CRUCE = 1.4
export function recorrido({ tipo, puntos }) {
  const p = puntos.map(([x, z]) => [x, z + DZ])
  const derecha = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
  }
  let v // vértices: [punto, derecha, largo hasta el siguiente (si no es la distancia)]
  if (tipo === 'ida') {
    const [a, b] = p
    const d = derecha(a, b)
    const u = [d[1], -d[0]] // hacia adelante: quien va más afuera da la vuelta más lejos (así las parejas no se cruzan)
    v = [
      [a, [d[0] - u[0], d[1] - u[1]]],
      [b, [d[0] + u[0], d[1] + u[1]], CRUCE],
      [b, [u[0] - d[0], u[1] - d[1]]],
      [a, [-d[0] - u[0], -d[1] - u[1]], CRUCE],
    ]
  } else {
    v = p.map((q, i) => {
      const n1 = derecha(p[(i + p.length - 1) % p.length], q)
      const n2 = derecha(q, p[(i + 1) % p.length])
      const k = 1 + n1[0] * n2[0] + n1[1] * n2[1]
      return [q, [(n1[0] + n2[0]) / k, (n1[1] + n2[1]) / k]]
    })
  }
  const tramos = []
  let largo = 0
  v.forEach(([a, oa, cruce], i) => {
    const [b, ob] = v[(i + 1) % v.length]
    const l = cruce ?? Math.hypot(b[0] - a[0], b[1] - a[1])
    tramos.push({ a, oa, b, ob, desde: largo, l })
    largo += l
  })
  return { tramos, largo }
}

// Dónde está y hacia dónde mira quien va en el metro `d` por el carril `lado`
const GIRA = 0.6 // m antes de la esquina en que empieza a voltear
const rumboTramo = ({ a, oa, b, ob }, lado) => {
  const x = b[0] + ob[0] * lado - a[0] - oa[0] * lado
  const z = b[1] + ob[1] * lado - a[1] - oa[1] * lado
  const l = Math.hypot(x, z) || 1
  return [x / l, z / l]
}
export function enRecorrido({ tramos, largo }, d, lado) {
  d = ((d % largo) + largo) % largo
  let i = tramos.findIndex((s) => d < s.desde + s.l)
  if (i < 0) i = tramos.length - 1
  const { a, oa, b, ob, desde, l } = tramos[i]
  const f = (d - desde) / l
  const x = (a[0] + oa[0] * lado) * (1 - f) + (b[0] + ob[0] * lado) * f
  const z = (a[1] + oa[1] * lado) * (1 - f) + (b[1] + ob[1] * lado) * f
  const r = rumboTramo(tramos[i], lado)
  const w = Math.max(0, 1 - (desde + l - d) / GIRA)
  if (w > 0) {
    const s = rumboTramo(tramos[(i + 1) % tramos.length], lado)
    r[0] += (s[0] - r[0]) * w
    r[1] += (s[1] - r[1]) * w
  }
  return [x, z, Math.atan2(r[0], r[1])]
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
  for (const [nombre, { vertices: V, indices, zancada = ZANCADA, claridad }] of Object.entries(tipos)) {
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
    r[nombre] = { g, pos, nor, zancada, claridad }
  }
  return r
}

// Lambert (como el resto de la plaza) con los vértices de la tabla y la ropa teñida por persona
// (los criollos llevan pintada la lámina: la mitad de abajo de su textura dice qué parte es levita o vestido, chaleco y
// pantalón, y esas partes cambian de color conservando los pliegues)
function crearMaterial({ pos, nor, claridad }, map) {
  const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.tPos = { value: pos }
    s.uniforms.tNor = { value: nor }
    if (claridad) s.uniforms.claridad = { value: new THREE.Vector3(...claridad) }
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform highp sampler2D tPos, tNor;
        attribute float parte;
        attribute vec3 iAnim; // primer cuadro, cuántos, en cuál va (0 a 1)
        attribute vec3 iTinte1, iTinte2, iTinte3, iTinte4, iRaya;
        varying vec4 vTinte; varying vec3 vRaya; varying float vManto;
        ${claridad ? 'varying vec3 vT1, vT2, vT3;' : ''}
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
        vManto = step(3.5, parte); vRaya = iRaya;
        ${claridad ? 'vT1 = iTinte1; vT2 = iTinte2; vT3 = iTinte3;' : ''}`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = deTabla(tPos);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vTinte; varying vec3 vRaya; varying float vManto;
        ${claridad ? 'varying vec3 vT1, vT2, vT3; uniform vec3 claridad;' : ''}`)
      .replace(
        '#include <map_fragment>',
        claridad
          ? `vec3 tono = texture2D(map, vMapUv).rgb;
        vec3 donde = texture2D(map, vMapUv + vec2(0.0, 0.5)).rgb;
        vec3 pliegue = min(vec3(dot(tono, vec3(0.3333))) / claridad, vec3(2.0)) * 0.72;
        tono = mix(tono, vT1 * pliegue.r, donde.r);
        tono = mix(tono, vT2 * pliegue.g, donde.g);
        diffuseColor.rgb = mix(tono, vT3 * pliegue.b, donde.b);`
          : `vec3 tela = vTinte.rgb;
        float u = min(vMapUv.x, 1.0 - vMapUv.x); // franjas a los dos lados del poncho
        float raya = step(0.14, u) * step(u, 0.165) + step(0.19, u) * step(u, 0.23) * 0.6;
        tela = mix(tela, vRaya, raya * vManto);
        diffuseColor.rgb = vTinte.a > 0.5 ? tela : texture2D(map, vMapUv).rgb;`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * 0.45;')
  }
  if (claridad) m.customProgramCacheKey = () => 'criollos'
  return m
}

// Las personas: dónde están, cómo visten y cómo se mueven
export function crearPersonas() {
  const r = azar(1822)
  const gente = []
  const vestir = (p, criollo, mujer = r() < 0.45) => {
    p.tipo = criollo ? (mujer ? 'criolla' : 'criollo') : mujer ? 'mujer' : 'hombre'
    if (criollo) {
      p.escala = 0.95 + r() * 0.07
      p.colores = [elegir(r, mujer ? VESTIDO : LEVITA), elegir(r, CHALECO), elegir(r, PANTALON_CRIOLLO), '#ffffff', '#ffffff']
      return p
    }
    p.escala = (mujer ? 0.9 : 0.96) + r() * 0.12
    p.colores = [
      elegir(r, SOMBRERO),
      elegir(r, CAMISA),
      elegir(r, mujer ? FALDA : PANTALON),
      elegir(r, mujer ? REBOZO : PONCHO),
      elegir(r, RAYA),
    ]
    return p
  }
  for (const c of CAMINOS) {
    const rec = recorrido(c) // la vuelta a la plaza se da en un solo sentido: no caben parejas cruzándose
    // en un mismo camino todos van al mismo paso y por su derecha: nadie atraviesa a nadie
    const paso = c.criollos ? 0.85 + r() * 0.1 : 0.95 + r() * 0.35
    for (let i = 0; i < c.personas; i++) {
      const vuelta = c.tipo === 'vuelta'
      const p = {
        rec,
        inicio: (rec.largo * (i + r() * 0.6)) / c.personas,
        velocidad: paso,
        lado: vuelta ? (r() - 0.5) * 1.1 : 0.45 + r() * 0.5, // de ida y vuelta, cada uno por su derecha
      }
      const criollo = (i + 0.5) / c.personas < (c.criollos ?? 0)
      // dos de cada tres van en pareja
      if (criollo && r() < 0.67) {
        p.lado = vuelta ? -0.5 : 0.45
        gente.push(vestir({ ...p, lado: p.lado + 0.95 }, true, true))
        gente.push(vestir(p, true, false))
      } else gente.push(vestir(p, criollo, criollo ? false : undefined))
    }
  }
  for (const [[cx, cz], n, criollos] of GRUPOS) {
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n + r() * 0.6
      const radio = criollos ? 0.8 : 0.65 // los vestidos ocupan más
      const x = cx + Math.cos(a) * radio
      const z = cz + DZ + Math.sin(a) * radio
      gente.push(vestir({ quieto: [x, z], mira: Math.atan2(cx - x, cz + DZ - z), fase: r() * 10 }, criollos, criollos ? i % 2 === 1 : undefined))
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
  const [buffer, bufferCriollos] = useLoader(THREE.FileLoader, RUTAS, (l) => l.setResponseType('arraybuffer'))
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}modelos/aguadores.glb`)
  const ropa = useLoader(THREE.TextureLoader, ROPA_CRIOLLOS)
  const grupos = useMemo(() => {
    ropa.colorSpace = THREE.SRGBColorSpace
    ropa.flipY = false
    const map = scene.getObjectByName('hombre').material.map
    const tabla = { ...leer(bufferCriollos), ...leer(buffer) }
    const gente = crearPersonas()
    const { walk, idle } = tabla.cuadros
    return ['hombre', 'mujer', 'criollo', 'criolla'].map((tipo) => {
      const personas = gente.filter((p) => p.tipo === tipo)
      const n = personas.length
      const { g, pos, nor, zancada, claridad } = tabla[tipo]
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
      const material = crearMaterial({ pos, nor, claridad }, claridad ? ropa : map)
      const malla = new THREE.InstancedMesh(g, material, n)
      malla.name = `gente-${tipo}`
      malla.frustumCulled = false
      malla.raycast = () => null
      return { personas, anim, malla, zancada, soltar: () => [g, pos, nor, material, malla].forEach((x) => x.dispose()) }
    })
  }, [buffer, bufferCriollos, ropa, scene])
  useEffect(() => () => grupos.forEach((x) => x.soltar()), [grupos])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (const { personas, anim, malla, zancada } of grupos) {
      personas.forEach((p, i) => {
        let x, z, rumbo
        if (p.quieto) {
          ;[x, z] = p.quieto
          rumbo = p.mira + Math.sin(t * 0.3 + p.fase) * 0.25
          anim.setZ(i, (t / 6 + p.fase) % 1)
        } else {
          ;[x, z, rumbo] = enRecorrido(p.rec, p.inicio + p.velocidad * t, p.lado)
          anim.setZ(i, ((p.velocidad * t) / (zancada * p.escala) + p.inicio) % 1)
        }
        // en la plaza, en el atrio de la Catedral o en la vereda del palacio (15 cm más alta)
        pos.set(x, alturaPisoPlaza(x, z) + (z - DZ > 105 && Math.abs(x) < 33 ? 0.15 : 0), z)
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
