import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { MONUMENTO } from '../plaza.js'
import { LUZ } from '../ambiente.js'

// Monumento a la Independencia (Héroes del 10 de agosto de 1809), en el centro de la Plaza Grande.
// Modelo de Wilmer (recursos-fuente/modelos/plaza grande/monumento liberta.glb, 1,5 millones de caras), bajado a
// 90 mil caras y texturas de 1024 px con scripts/optimizar-decorado.py: 15 m de gradas y 21 m de alto.
// El león mira al museo (giro de media vuelta).
const RUTA = `${import.meta.env.BASE_URL}modelos/monumento.glb`
const PISO_PLAZA = -0.6

export default function Monumento() {
  const { scene } = useGLTF(RUTA)
  // La textura del modelo viene oscura y, sin mapa de entorno, el metal se ve negro: material mate (Lambert, barato en
  // las gafas) con un poco de luz propia, como la calle
  useMemo(
    () =>
      scene.traverse((o) => {
        if (!o.isMesh) return
        const map = o.material.map
        o.material.dispose()
        o.material = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: new THREE.Color(LUZ.relleno * 1.6, LUZ.relleno * 1.6, LUZ.relleno * 1.6) })
        o.raycast = () => null
      }),
    [scene],
  )
  return <primitive object={scene} position={[MONUMENTO.x, PISO_PLAZA, MONUMENTO.z]} rotation={[0, Math.PI, 0]} />
}

useGLTF.preload(RUTA)
