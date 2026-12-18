import { useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS } from '../plaza.js'
import { LUZ } from '../ambiente.js'

// Pasto alto con florecitas blancas en los jardines de la Plaza Grande. La textura es la del modelo «Grass V3» de sam
// (CC BY, public/texturas/pasto-flores.png: una franja de matas). Cada mata son tres planos cruzados
// (6 triángulos) y todas las matas de un tipo van en una sola malla (InstancedMesh): unas mil matas, casi nada
// para las gafas.
const RUTA = `${import.meta.env.BASE_URL}texturas/pasto-flores.png`
const DENSIDAD = 0.45 // matas por metro cuadrado
const TIPOS = 1 // la textura entera en cada mata (cortarla en partes dejaba bordes rectos)
const ANCHO = 1.2
const ALTO = 0.6

// Tres planos cruzados con la parte `tipo` de la textura (la base de la mata abajo, en y = 0)
function geometriaMata(tipo) {
  const planos = [0, 1, 2].map((k) => {
    const g = new THREE.PlaneGeometry(ANCHO, ALTO)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, (tipo + uv.getX(i)) / TIPOS)
    g.translate(0, ALTO / 2, 0)
    g.rotateY((k * Math.PI) / 3)
    return g
  })
  const g = new THREE.BufferGeometry()
  const pos = []
  const uvs = []
  const nor = []
  for (const p of planos) {
    const q = p.toNonIndexed()
    pos.push(...q.attributes.position.array)
    uvs.push(...q.attributes.uv.array)
    // normal hacia arriba: así la luz es pareja en las dos caras de cada plano
    for (let i = 0; i < q.attributes.position.count; i++) nor.push(0, 1, 0)
    p.dispose()
    q.dispose()
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return g
}

const dentro = (x, z, poli) => {
  let c = false
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [xi, zi] = poli[i]
    const [xj, zj] = poli[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c
  }
  return c
}

// Matas repartidas al azar (siempre las mismas) en los jardines, lejos de los troncos de los árboles
function repartir() {
  let semilla = 1822
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646
  const listas = Array.from({ length: TIPOS }, () => [])
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const arriba = new THREE.Vector3(0, 1, 0)
  for (const poli of PLAZA_DATOS.jardines) {
    const xs = poli.map((p) => p[0])
    const zs = poli.map((p) => p[1])
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
    const n = Math.round((x1 - x0) * (z1 - z0) * DENSIDAD)
    for (let i = 0; i < n; i++) {
      const x = x0 + azar() * (x1 - x0)
      const z = z0 + azar() * (z1 - z0)
      if (!dentro(x, z, poli)) continue
      if (PLAZA_DATOS.arboles.some(([ax, az]) => Math.hypot(ax - x, az - z) < 0.9)) continue
      const e = 0.7 + azar() * 0.6
      q.setFromAxisAngle(arriba, azar() * Math.PI * 2)
      m.compose(new THREE.Vector3(x, PLAZA_DATOS.cesped, z + DZ), q, new THREE.Vector3(e, e * (0.8 + azar() * 0.4), e))
      listas[Math.floor(azar() * TIPOS)].push(m.clone())
    }
  }
  return listas
}

export default function Pasto() {
  const tex = useTexture(RUTA)
  const { mallas, material } = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    const e = LUZ.relleno * 1.6
    const material = new THREE.MeshLambertMaterial({
      map: tex,
      emissive: new THREE.Color(e, e, e),
      emissiveMap: tex,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    })
    const mallas = repartir().map((lista, tipo) => {
      const malla = new THREE.InstancedMesh(geometriaMata(tipo), material, lista.length)
      lista.forEach((m, i) => malla.setMatrixAt(i, m))
      malla.raycast = () => null
      malla.frustumCulled = false // las matas están repartidas por toda la plaza
      return malla
    })
    return { mallas, material }
  }, [tex])
  useEffect(
    () => () => {
      mallas.forEach((m) => m.geometry.dispose())
      material.dispose()
    },
    [mallas, material]
  )
  return mallas.map((m, i) => <primitive key={i} object={m} />)
}
