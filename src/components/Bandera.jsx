import { useMemo } from 'react'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS } from '../plaza.js'
import { useAnimado } from './Animado.js'

// Bandera del Ecuador con escudo que flamea en el asta de Carondelet. La tela es de «Ecuador Anim» (scripts/bandera.mjs) y mide
// 1 m de alto; el asta está en calle.glb y su punta la escribe scripts/calle-museo.py en plaza.json.
const ALTO = 2.6

export default function Bandera() {
  const { objeto } = useAnimado('bandera', 'flamea')
  // la tela cambia de forma en cada cuadro: la luz se calcula por cara (flatShading), sin normales guardadas
  useMemo(() => {
    objeto.traverse((o) => {
      if (!o.isMesh) return
      const { map } = o.material
      o.material = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: new THREE.Color(0.55, 0.55, 0.55), side: THREE.DoubleSide, flatShading: true })
      o.frustumCulled = false
    })
  }, [objeto])
  const { x, z, punta } = PLAZA_DATOS.asta
  return <primitive object={objeto} position={[x + 0.05, punta - 0.15, z + DZ]} scale={ALTO} />
}
