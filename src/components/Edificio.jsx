import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { planta } from '../edificio.js'

// Edificio del museo en bloques (etapa 1): para recorrerlo con las gafas y medir si corre fluido antes de vestirlo.
// Se ve con ?edificio. Modelo: scripts/edificio-museo.py → public/modelos/edificio.glb.
const RUTA = `${import.meta.env.BASE_URL}modelos/edificio.glb`

export default function Edificio() {
  const { scene } = useGLTF(RUTA)
  const modelo = useMemo(() => {
    const c = scene.clone()
    c.traverse((o) => {
      if (!o.isMesh) return
      // en bloques las caras no están todas orientadas: se dibujan por los dos lados
      o.material = o.material.clone()
      o.material.side = THREE.DoubleSide
      if (o.material.name === 'cielo') o.material.toneMapped = false
    })
    return c
  }, [scene])
  const { vestibulo: v, galerias: g, armeria: a } = planta
  return (
    <group>
      <hemisphereLight args={['#fff4e0', '#7a6a55', 1.2]} />
      <directionalLight position={[10, 20, 8]} intensity={1.2} color="#fff1d8" />
      {/* una luz por sala, sin sombras: así se medirá también en las gafas */}
      <pointLight position={[0, 6, 0]} intensity={40} distance={16} decay={1.6} color="#ffe6c4" />
      <pointLight position={[0, 3.8, (v.z0 + v.z1) / 2]} intensity={18} distance={12} decay={1.6} color="#ffe6c4" />
      <pointLight position={[(g.x0 + g.x1) / 2, 3.8, 0]} intensity={20} distance={14} decay={1.6} color="#ffe6c4" />
      <pointLight position={[(a.x0 + a.x1) / 2, 3.8, 0]} intensity={20} distance={14} decay={1.6} color="#ffe6c4" />
      <primitive object={modelo} />
    </group>
  )
}

useGLTF.preload(RUTA)
