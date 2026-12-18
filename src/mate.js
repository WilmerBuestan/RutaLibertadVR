import * as THREE from 'three'
import { LUZ } from './ambiente.js'

// Los modelos bajados de internet traen materiales PBR que, sin mapa de entorno, se ven oscuros o negros (el metal).
// Se cambian por Lambert (barato en las gafas) con la misma textura y un poco de luz propia, como la calle. Se respeta
// el recorte de las hojas (alphaTest) y las dos caras.
const cache = new Map()
export function mate(material, luzPropia = 1.6) {
  const clave = `${material.uuid}-${luzPropia}`
  if (cache.has(clave)) return cache.get(clave)
  const map = material.map ?? null
  // la luz propia no se tiñe con el color de los vértices (árboles): ahí blanquearía todo, así que no se usa
  const e = material.vertexColors ? 0 : LUZ.relleno * luzPropia
  const m = new THREE.MeshLambertMaterial({
    map,
    color: map ? 0xffffff : material.color,
    emissive: map ? new THREE.Color(e, e, e) : material.color.clone().multiplyScalar(e),
    emissiveMap: map,
    alphaTest: material.alphaTest || (material.transparent ? 0.5 : 0),
    side: material.side,
    vertexColors: material.vertexColors, // los árboles traen el color en los vértices
  })
  m.name = material.name
  cache.set(clave, m)
  return m
}

// Recorre una escena cargada: materiales mates y nada de clics (los rayos de los mandos no se fijan en el decorado)
export function preparar(objeto, luzPropia) {
  objeto.traverse((o) => {
    if (!o.isMesh) return
    o.material = Array.isArray(o.material) ? o.material.map((m) => mate(m, luzPropia)) : mate(o.material, luzPropia)
    o.raycast = () => null
    o.frustumCulled = !o.isSkinnedMesh // los huesos mueven la malla fuera de su caja original
  })
  return objeto
}
