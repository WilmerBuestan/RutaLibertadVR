import { useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'

// Piso de madera de verdad (texturas PBR de Wilmer, scripts/piso-madera.py): color, relieve y rugosidad.
// Una baldosa de la textura mide ~1,9 m; `metros` es el ancho del piso, para que las tablas midan lo mismo en todos.
const RUTA = `${import.meta.env.BASE_URL}texturas/piso-madera-`
const BALDOSA = 1.9

export function usePisoMadera(metros) {
  const [color, normal, rugosidad] = useTexture([RUTA + 'color.jpg', RUTA + 'normal.jpg', RUTA + 'rugosidad.jpg'])
  const mapas = useMemo(() => {
    const rep = metros / BALDOSA
    const preparar = (t, srgb) => {
      const c = t.clone() // cada piso con su repetición; la imagen se comparte
      c.wrapS = c.wrapT = THREE.RepeatWrapping
      c.repeat.set(rep, rep)
      c.anisotropy = 8 // sin esto las tablas se ven borrosas a lo lejos
      c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
      c.needsUpdate = true
      return c
    }
    return { map: preparar(color, true), normalMap: preparar(normal, false), roughnessMap: preparar(rugosidad, false) }
  }, [color, normal, rugosidad, metros])
  useEffect(() => () => Object.values(mapas).forEach((t) => t.dispose()), [mapas])
  return mapas
}

useTexture.preload([RUTA + 'color.jpg', RUTA + 'normal.jpg', RUTA + 'rugosidad.jpg'])
