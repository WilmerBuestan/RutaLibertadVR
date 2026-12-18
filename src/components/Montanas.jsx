import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'

// La cordillera alrededor de la plaza, con el Pichincha al oeste (scripts/montanas.py, a partir de «MoosStock Mountain
// Peak»). La luz del atardecer y la bruma ya vienen pintadas en la textura: no necesita luces ni la niebla de la escena.
const RUTA = `${import.meta.env.BASE_URL}modelos/montanas.glb`

export default function Montanas() {
  const { scene } = useGLTF(RUTA)
  const malla = useMemo(() => {
    const o = scene.getObjectByName('montanas').clone()
    o.material = new THREE.MeshBasicMaterial({ map: o.material.map, fog: false, side: THREE.DoubleSide })
    o.material.map.anisotropy = 4
    o.raycast = () => null
    return o
  }, [scene])
  return <primitive object={malla} position={[0, 0, DZ]} />
}

useGLTF.preload(RUTA)
