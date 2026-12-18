import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { preparar } from '../mate.js'

export const modelo = (nombre) => `${import.meta.env.BASE_URL}modelos/${nombre}.glb`

// Copia propia (con su esqueleto) de un modelo animado y su mezclador. `acciones[nombre]` para cambiar de animación;
// la primera de `inicial` que exista empieza sonando, desde un punto distinto en cada copia para que no vayan iguales.
export function useAnimado(nombre, inicial, luzPropia = 1.4) {
  const { scene, animations } = useGLTF(modelo(nombre))
  const datos = useMemo(() => {
    const objeto = preparar(clone(scene), luzPropia)
    const mezclador = new THREE.AnimationMixer(objeto)
    const acciones = {}
    animations.forEach((a) => (acciones[a.name] = mezclador.clipAction(a)))
    return { objeto, mezclador, acciones }
  }, [scene, animations, luzPropia])
  useEffect(() => {
    const a = datos.acciones[inicial] ?? Object.values(datos.acciones)[0]
    if (a) {
      a.play()
      a.time = Math.random() * a.getClip().duration
    }
    return () => datos.mezclador.stopAllAction()
  }, [datos, inicial])
  useFrame((_, dt) => datos.mezclador.update(Math.min(dt, 0.1)))
  return datos
}

// Cambia suave de una animación a otra
export function cambiar(acciones, de, a, tiempo = 0.4) {
  if (de === a || !acciones[a]) return
  acciones[a].reset().play()
  if (acciones[de]) acciones[de].crossFadeTo(acciones[a], tiempo, false)
}
