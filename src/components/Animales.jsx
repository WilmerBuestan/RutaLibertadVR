import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS } from '../plaza.js'
import { useAnimado, cambiar } from './Animado.js'

// Animales de la Plaza Grande: gallinas que picotean junto a la carreta parada y en la calle frente a los cafés, una vaca amarrada
// detrás de la carreta, pájaros que dan vueltas sobre la plaza y un búho que vuela más alto. Modelos de Sketchfab bajados con
// scripts/optimizar-animado.py (créditos en docs/CREDITOS.md). Coordenadas de la planta (z al sur; la escena suma DZ).
const PISO = PLAZA_DATOS.piso
const GALLINAS = [
  [-36.2, 73.5, 0],
  [-35.6, 75.0, 1],
  [-36.8, 76.2, 2],
  [-37.7, 44.5, 3],
  [-37.9, 46.6, 4],
]
const PAJAROS = [
  [12, 9, 0.5, 0],
  [18, 12, -0.4, 2],
  [25, 7.5, 0.35, 4],
  [9, 14, 0.6, 1],
]

// Gallina: camina un trecho en círculo chico y se para a picotear, una y otra vez
function Gallina({ x, z, semilla }) {
  const { objeto, acciones } = useAnimado('gallina', 'Chicken_IdlePecking', 1.6)
  const g = useRef()
  const estado = useRef({ angulo: semilla * 1.7, caminando: false })
  useEffect(() => {
    if (acciones.Chicken_Walk) acciones.Chicken_Walk.timeScale = 1.2
  }, [acciones])
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    const s = estado.current
    const ciclo = (clock.elapsedTime + semilla * 2.3) % 9
    const camina = ciclo < 3
    if (camina !== s.caminando) {
      cambiar(acciones, s.caminando ? 'Chicken_Walk' : 'Chicken_IdlePecking', camina ? 'Chicken_Walk' : 'Chicken_IdlePecking')
      s.caminando = camina
    }
    if (camina) s.angulo += Math.min(dt, 0.1) * 0.3 // 0,3 m/s en un círculo de 1 m
    const sentido = semilla % 2 ? 1 : -1
    g.current.position.set(x + Math.cos(s.angulo * sentido), PISO, z + DZ + Math.sin(s.angulo * sentido))
    // mira hacia donde camina (tangente del círculo)
    g.current.rotation.y = Math.atan2(-Math.sin(s.angulo * sentido) * sentido, Math.cos(s.angulo * sentido) * sentido)
  })
  return (
    <group ref={g}>
      <primitive object={objeto} />
    </group>
  )
}

// Pájaro que da vueltas sobre la plaza, subiendo y bajando un poco
function Pajaro({ radio, alto, vel, semilla }) {
  const { objeto } = useAnimado('pajaro', 'air_fly_A0', 1.8)
  const g = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    const a = clock.elapsedTime * vel + semilla
    const cx = PLAZA_DATOS.monumento.x
    const cz = PLAZA_DATOS.monumento.z + DZ
    g.current.position.set(cx + Math.cos(a) * radio, PISO + alto + Math.sin(a * 2.3) * 0.8, cz + Math.sin(a) * radio)
    // la tangente: derivada de (cos a, sin a) por el signo de la velocidad
    g.current.rotation.y = Math.atan2(-Math.sin(a) * Math.sign(vel), Math.cos(a) * Math.sign(vel))
    g.current.rotation.z = -Math.sign(vel) * 0.25 // se inclina hacia adentro de la curva
  })
  return (
    <group ref={g} scale={1.6}>
      <primitive object={objeto} />
    </group>
  )
}

function Vaca() {
  const { objeto } = useAnimado('vaca', 'Animation', 1.4)
  // detrás de la carreta parada en la calle Chile, mirando al norte como la carreta
  return <primitive object={objeto} position={[-37.0, PISO, 70.5 + DZ]} rotation={[0, Math.PI, 0]} />
}

// El búho del modelo viene volando (alas abiertas): da vueltas grandes y lentas, más alto que los pájaros
function Buho() {
  const { objeto } = useAnimado('buho', 'Animation', 1.6)
  const g = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    const a = -clock.elapsedTime * 0.12
    const cx = PLAZA_DATOS.monumento.x
    const cz = PLAZA_DATOS.monumento.z + DZ
    g.current.position.set(cx + Math.cos(a) * 22, PISO + 17 + Math.sin(a * 3) * 1.5, cz + Math.sin(a) * 22)
    g.current.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a))
    g.current.rotation.z = 0.2
  })
  return (
    <group ref={g} scale={1.3}>
      <primitive object={objeto} />
    </group>
  )
}

export default function Animales() {
  return (
    <group>
      {GALLINAS.map(([x, z, s]) => (
        <Gallina key={s} x={x} z={z} semilla={s} />
      ))}
      {PAJAROS.map(([radio, alto, vel, s]) => (
        <Pajaro key={s} radio={radio} alto={alto} vel={vel} semilla={s} />
      ))}
      <Vaca />
      <Buho />
    </group>
  )
}
