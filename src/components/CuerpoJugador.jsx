import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { DefaultXRController, XRSpace, useXRInputSourceStateContext } from '@react-three/xr'
import * as THREE from 'three'
import { useStore } from '../store.js'
import { EspadaEnMano, espadaMundo, tomar } from './EspadaBolivar.jsx'

// El visitante es un soldado patriota: piezas recortadas del uniforme de Calderón (scripts/cuerpo-jugador.py).
//  - Cuerpo: torso y piernas sin cabeza ni brazos. Sigue a la cabeza y gira con ella (con un margen, como el cuerpo
//    de verdad, que no gira con cada mirada). Al mirar abajo ves tu casaca y tus botas.
//  - Manos: antebrazo con la manga y la mano, en el "grip" de cada control. Reemplazan el dibujo del control.
// En VR no se pone un cuerpo entero con brazos que se muevan solos: las gafas solo saben dónde están la cabeza y
// las manos, y unos codos o piernas que no coinciden con los tuyos se ven raros y marean.

const RUTA = `${import.meta.env.BASE_URL}modelos/jugador/`
const OJOS_MODELO = 1.63 // m: altura de los ojos del modelo de Calderón (1,75 m)
const ATRAS = 0.17 // m: el centro del pecho está detrás de los ojos; al mirar abajo ves el frente del pecho
const CORTE = 1.36 // m: hasta dónde llega el torso (scripts/cuerpo-jugador.py)
const MARGEN_GIRO = THREE.MathUtils.degToRad(35) // gira el cuerpo cuando la cabeza se aparta más que esto

// Las piezas no deben tapar los clics del rayo
const sinRayo = (escena) => {
  escena.traverse((o) => {
    if (o.isMesh) {
      o.raycast = () => null
      o.frustumCulled = false
    }
  })
  return escena
}

const cam = new THREE.Vector3()
const dir = new THREE.Vector3()

export function Cuerpo() {
  const { scene } = useGLTF(RUTA + 'cuerpo.glb')
  const modelo = useMemo(() => sinRayo(scene.clone()), [scene])
  const g = useRef()
  const giro = useRef(null)
  const escala = useRef(1)

  useFrame((s, dt) => {
    if (!g.current) return
    const c = s.gl.xr.isPresenting ? s.gl.xr.getCamera() : s.camera
    c.getWorldPosition(cam)
    c.getWorldDirection(dir)
    const yawCabeza = Math.atan2(-dir.x, -dir.z) // 0 = mirando a -Z
    if (giro.current === null) giro.current = yawCabeza
    // el cuerpo sigue a la cabeza solo si se aparta mucho, y despacio
    let d = yawCabeza - giro.current
    d = Math.atan2(Math.sin(d), Math.cos(d))
    if (Math.abs(d) > MARGEN_GIRO) giro.current += (d - Math.sign(d) * MARGEN_GIRO) * Math.min(1, dt * 6)
    // tamaño según tu altura (de pie): los ojos del modelo a la altura de los tuyos, sin exagerar
    const objetivo = THREE.MathUtils.clamp(cam.y / OJOS_MODELO, 0.85, 1.15)
    escala.current += (objetivo - escala.current) * Math.min(1, dt * 0.5)
    const yaw = giro.current
    // un poco detrás de los ojos (adelante es (-sen, -cos) del giro), con los pies en el piso
    g.current.position.set(cam.x + Math.sin(yaw) * ATRAS, 0, cam.z + Math.cos(yaw) * ATRAS)
    g.current.rotation.y = yaw + Math.PI // el modelo mira a +Z; tú miras a -Z
    g.current.scale.setScalar(escala.current)
  })

  return (
    <group ref={g}>
      <primitive object={modelo} />
      {/* Tapa del corte del pecho: si no, al mirar justo abajo se ve el interior del uniforme */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, CORTE - 0.005, -0.03]} scale={[0.2, 0.14, 1]} raycast={() => null}>
        <circleGeometry args={[1, 32]} />
        <meshStandardMaterial color="#1b2338" roughness={0.9} />
      </mesh>
    </group>
  )
}

function Mano({ lado }) {
  const { scene } = useGLTF(RUTA + (lado === 'left' ? 'mano-izq.glb' : 'mano-der.glb'))
  const modelo = useMemo(() => sinRayo(scene.clone()), [scene])
  return <primitive object={modelo} />
}

// Botón lateral (squeeze, botón 1 del mapeo xr-standard) para agarrar la espada de Bolívar: si la mano está cerca
// de la espada que flota en su vitrina, al apretarlo pasa a la mano; al soltarlo, vuelve volando a la vitrina.
const ALCANCE = 0.5
const pos = new THREE.Vector3()
function Agarre({ lado }) {
  const estado = useXRInputSourceStateContext('controller')
  const g = useRef()
  const antes = useRef(false)
  useFrame(() => {
    const apretado = !!estado.inputSource.gamepad?.buttons[1]?.pressed
    if (apretado === antes.current || !g.current) return
    antes.current = apretado
    const s = useStore.getState()
    if (apretado && !s.espada && s.escena === 'museo') {
      g.current.getWorldPosition(pos)
      if (pos.distanceTo(espadaMundo) < ALCANCE) tomar(lado)
    } else if (!apretado && s.espada === lado) {
      s.soltarEspada()
    }
  })
  return <group ref={g} />
}

// Control de las gafas: el rayo y los punteros de siempre, pero en vez del dibujo del control, tu mano con la manga
export function ControlConMano() {
  const estado = useXRInputSourceStateContext('controller')
  const lado = estado.inputSource.handedness
  const espada = useStore((s) => s.espada)
  return (
    <>
      <DefaultXRController model={false} />
      <XRSpace space="grip-space">
        <Mano lado={lado} />
        <Agarre lado={lado} />
        {espada === lado && <EspadaEnMano />}
      </XRSpace>
    </>
  )
}

useGLTF.preload(RUTA + 'cuerpo.glb')
