import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Billboard, Text, useGLTF } from '@react-three/drei'
import { useXR } from '@react-three/xr'
import * as THREE from 'three'
import { useStore } from '../store.js'
import { ESPADA_BOLIVAR } from '../data/sitios.js'
import { loc } from '../data/locuciones.js'
import { FONT, FONT_BOLD } from '../fonts.js'
import { Panel } from './ui3d.jsx'
import BotonPlay from './BotonPlay.jsx'

// Réplica de la espada de Bolívar en su vitrina, en el centro de la galería (scripts/espada-bolivar.py prepara los
// modelos). La espada flota dentro del vidrio, sobre su vaina. Te acercas y la tomas:
//  - computador: tecla E (o clic en la espada) y aparece en tu mano, delante de la cámara; E otra vez la devuelve;
//  - gafas: acerca la mano y aprieta el botón lateral (o apunta y aprieta el gatillo); al soltar el botón lateral
//    la espada vuelve volando a su vitrina.
// La espada en la mano de las gafas se dibuja en CuerpoJugador.jsx (EspadaEnMano), dentro del control.

const rad = THREE.MathUtils.degToRad
export const AZ_ESPADA = 180
export const R_ESPADA = 3.4
// Medidas del estante a 1,5 m de ancho (las imprime scripts/espada-bolivar.py)
const VIDRIO = { ancho: 0.99, fondo: 0.59, abajo: 0.56, arriba: 1.07 } // hueco del marco, en metros
const FLOTA = 0.9 // altura de la espada flotando
const VAINA_Y = 0.75 // vaina acostada sobre el cojín (0,98 m: va un poco en diagonal para caber)
// La espada tiene el origen en la empuñadura: del pomo (-0,11) a la punta (+0,84). Corrida para quedar centrada
const CENTRAR = -0.36
const CERCA = 1.8 // m: a esta distancia aparece el aviso "Presiona E"
const VUELTA = 0.9 // s: lo que tarda en volver a la vitrina

const RUTA = `${import.meta.env.BASE_URL}modelos/`
export const posVitrina = () => {
  const a = rad(AZ_ESPADA)
  return [R_ESPADA * Math.sin(a), 0, -R_ESPADA * Math.cos(a)]
}

// Compartido con la mano de las gafas: dónde está la espada flotando (para saber si la mano la alcanza) y la
// última posición en la mano (de ahí sale volando de vuelta al soltarla)
export const espadaMundo = new THREE.Vector3(999, 0, 0)
const ultimoEnMano = new THREE.Matrix4()
let hayUltimo = false

export function useModeloEspada() {
  const { scene } = useGLTF(RUTA + 'espada-bolivar.glb')
  return useMemo(() => {
    const pieza = (n) => {
      const o = scene.getObjectByName(n).clone()
      o.position.set(0, 0, 0)
      o.traverse((m) => {
        if (m.isMesh) m.frustumCulled = false
      })
      return o
    }
    return { espada: pieza('espada'), vaina: pieza('vaina') }
  }, [scene])
}

export function tomar(donde) {
  const s = useStore.getState()
  if (s.espada) return
  s.tomarEspada(donde)
}

// Guarda dónde estaba la espada en la mano, para que vuelva volando desde ahí
export function recordarEnMano(matriz) {
  ultimoEnMano.copy(matriz)
  hayUltimo = true
}

// Espada en la mano derecha (o izquierda) de las gafas: se pone dentro del "grip" del control.
// En el grip, -Z apunta hacia adelante desde el puño y el origen está en la palma (como la mano de CuerpoJugador).
export function EspadaEnMano() {
  const { espada } = useModeloEspada()
  const obj = useMemo(() => espada.clone(), [espada])
  const g = useRef()
  useFrame(() => {
    if (!g.current) return
    g.current.updateWorldMatrix(true, false)
    recordarEnMano(g.current.matrixWorld)
  })
  return (
    <group ref={g} rotation={[-Math.PI / 2 - 0.35, 0, 0]}>
      <primitive object={obj} />
    </group>
  )
}

const tmpM = new THREE.Matrix4()
const tmpP = new THREE.Vector3()
const tmpQ = new THREE.Quaternion()
const tmpS = new THREE.Vector3()
const desdeP = new THREE.Vector3()
const desdeQ = new THREE.Quaternion()
const hastaP = new THREE.Vector3()
const hastaQ = new THREE.Quaternion()
const unoS = new THREE.Vector3(1, 1, 1)
const cam = new THREE.Vector3()
// En la mano del computador: abajo a la derecha de la cámara, con la punta hacia arriba y un poco adelante
const EN_MANO_PC = new THREE.Matrix4().compose(
  new THREE.Vector3(0.24, -0.3, -0.62),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0.25, 0.35)),
  unoS
)

const HUD_PC = new THREE.Matrix4().makeTranslation(-0.12, -0.27, -0.75)

export default function EspadaBolivar() {
  const { espada: modelo, vaina } = useModeloEspada()
  const { scene: estanteGLB } = useGLTF(RUTA + 'estante-espada.glb')
  const estante = useMemo(() => {
    const o = estanteGLB.clone()
    o.traverse((m) => {
      if (m.isMesh) m.frustumCulled = false
    })
    return o
  }, [estanteGLB])
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const session = useXR((s) => s.session)
  const enVR = session != null
  const espada = useStore((s) => s.espada)
  const vitrina = useRef()
  const suelta = useRef() // la espada que flota (o vuelve volando); hijo directo de la escena, en coordenadas del mundo
  const ayuda = useRef()
  const hud = useRef() // aviso pequeño debajo de la espada, cuando la tienes en la mano del computador
  const [cerca, setCerca] = useState(false)
  const vuelta = useRef(null) // segundos desde que se soltó (null = quieta en la vitrina)
  const ultimaMano = useRef('right')
  const antes = useRef(espada)

  // Al soltarla, sale volando desde la mano hacia la vitrina
  useEffect(() => {
    if (antes.current && !espada) {
      if (antes.current === 'mano') recordarEnMano(tmpM.multiplyMatrices(camera.matrixWorld, EN_MANO_PC))
      vuelta.current = hayUltimo ? 0 : null
    }
    antes.current = espada
  }, [espada, camera])

  // Si sales del museo con la espada en la mano, vuelve a su sitio
  useEffect(() => () => useStore.getState().soltarEspada(), [])

  // Computador: tecla E para tomar y devolver
  useEffect(() => {
    if (enVR) return
    const tecla = (e) => {
      if (e.code !== 'KeyE' || e.repeat) return
      const s = useStore.getState()
      if (s.espada) s.soltarEspada()
      else if (cercaRef.current) tomar('mano')
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [enVR])
  const cercaRef = useRef(false)

  // Gafas: con qué mano se apretó el gatillo por última vez (el clic en la espada la pone en esa mano)
  useEffect(() => {
    if (!session) return
    const sel = (e) => (ultimaMano.current = e.inputSource.handedness === 'left' ? 'left' : 'right')
    session.addEventListener('selectstart', sel)
    return () => session.removeEventListener('selectstart', sel)
  }, [session])

  useFrame((s, dt) => {
    if (!vitrina.current || !suelta.current) return
    const t = s.clock.elapsedTime
    // ¿estás cerca de la vitrina?
    const c = gl.xr.isPresenting ? gl.xr.getCamera() : camera
    c.getWorldPosition(cam)
    vitrina.current.getWorldPosition(tmpP)
    const d = Math.hypot(cam.x - tmpP.x, cam.z - tmpP.z)
    const ahora = d < CERCA
    if (ahora !== cercaRef.current) {
      cercaRef.current = ahora
      setCerca(ahora)
    }

    // dónde flota la espada: sube y baja despacio y se mece sobre su hoja, para ver los dos lados
    tmpM.makeRotationFromEuler(new THREE.Euler(Math.sin(t * 0.5) * 0.5, 0, -Math.PI / 2))
    tmpM.setPosition(CENTRAR, FLOTA + Math.sin(t * 1.3) * 0.012, 0)
    vitrina.current.updateWorldMatrix(true, false)
    tmpM.premultiply(vitrina.current.matrixWorld)
    tmpM.decompose(hastaP, hastaQ, tmpS)
    espadaMundo.copy(hastaP)

    const o = suelta.current
    if (espada === 'mano') {
      // en la mano del computador, pegada a la cámara
      o.visible = true
      o.matrix.multiplyMatrices(camera.matrixWorld, EN_MANO_PC)
    } else if (espada) {
      o.visible = false // está en el control de las gafas (EspadaEnMano)
    } else {
      o.visible = true
      if (vuelta.current !== null) {
        vuelta.current += dt
        const k = Math.min(1, vuelta.current / VUELTA)
        const e = k * k * (3 - 2 * k)
        ultimoEnMano.decompose(desdeP, desdeQ, tmpS)
        tmpP.lerpVectors(desdeP, hastaP, e)
        tmpP.y += Math.sin(k * Math.PI) * 0.25 // en arco
        tmpQ.slerpQuaternions(desdeQ, hastaQ, e)
        o.matrix.compose(tmpP, tmpQ, unoS)
        if (k >= 1) vuelta.current = null
      } else {
        o.matrix.compose(hastaP, hastaQ, unoS)
      }
    }
    o.matrixWorldNeedsUpdate = true
    if (hud.current) {
      hud.current.matrix.multiplyMatrices(camera.matrixWorld, HUD_PC)
      hud.current.matrixWorldNeedsUpdate = true
    }
    if (ayuda.current) ayuda.current.position.y = 1.32 + Math.sin(t * 2) * 0.01
  })

  const aviso = enVR ? 'Acerca la mano y aprieta el botón lateral. Para devolverla, suéltalo' : 'Presiona E para tomarla'

  return (
    <group>
      <group ref={vitrina} position={posVitrina()} rotation={[0, -rad(AZ_ESPADA), 0]}>
        <primitive object={estante} />
        {/* El modelo no trae vidrio: una caja transparente en el hueco del marco */}
        <mesh position={[0, (VIDRIO.abajo + VIDRIO.arriba) / 2, 0]} raycast={() => null} renderOrder={5}>
          <boxGeometry args={[VIDRIO.ancho, VIDRIO.arriba - VIDRIO.abajo, VIDRIO.fondo]} />
          <meshStandardMaterial color="#d8eef4" transparent opacity={0.12} roughness={0.05} metalness={0.2} depthWrite={false} />
        </mesh>
        {/* La vaina, acostada sobre el cojín */}
        <primitive object={vaina} position={[0, VAINA_Y, 0.04]} rotation={[0, 0.25, -Math.PI / 2]} />
        {/* Aviso al acercarse */}
        {cerca && !espada && (
          <Billboard ref={ayuda} position={[0, 1.32, 0]}>
            <Panel ancho={1.0} alto={0.2} radio={0.05} position={[0, 0, -0.01]} />
            <Text renderOrder={6} font={FONT_BOLD} fontSize={0.05} position={[0, 0.035, 0]} color="#E8B84A" anchorX="center" anchorY="middle">
              Espada de Bolívar
            </Text>
            <Text renderOrder={6} font={FONT} fontSize={0.04} maxWidth={0.95} position={[0, -0.04, 0]} color="#F4F0E6" anchorX="center" anchorY="middle">
              {aviso}
            </Text>
          </Billboard>
        )}
        <Ficha it={ESPADA_BOLIVAR} position={[1.25, 1.0, 0.25]} rotation={[0, -0.35, 0]} />
      </group>

      {espada && (
        <group ref={hud} matrixAutoUpdate={false}>
          <Text renderOrder={10} material-depthTest={false} font={FONT} fontSize={0.022} color="#F4F0E6" outlineWidth={0.002} outlineColor="#1c1712" anchorX="center" anchorY="middle">
            {espada === 'mano' ? 'E: devolver la espada a su vitrina' : 'Botón lateral: devolver la espada a su vitrina'}
          </Text>
        </group>
      )}

      {/* La espada suelta: flota en la vitrina, va en tu mano (computador) o vuelve volando */}
      <group ref={suelta} matrixAutoUpdate={false}>
        <primitive
          object={modelo}
          onClick={(e) => {
            e.stopPropagation()
            if (espada) return
            tomar(enVR ? ultimaMano.current : 'mano')
          }}
        />
      </group>
    </group>
  )
}

// Ficha de una pieza en vitrina: un atril bajo a su lado, inclinado como una mesa de lectura
export function Ficha({ it, ...props }) {
  const ancho = 0.9
  const alto = 0.78
  const izq = -ancho / 2 + 0.05
  return (
    <group {...props}>
      <mesh position={[0, -0.5, -0.05]}>
        <cylinderGeometry args={[0.03, 0.05, 1.0, 12]} />
        <meshStandardMaterial color="#6e4a2b" roughness={0.7} />
      </mesh>
      <group rotation={[-0.5, 0, 0]}>
        <Panel ancho={ancho} alto={alto} radio={0.05} position={[0, 0, -0.01]} />
        <Text renderOrder={2} font={FONT_BOLD} fontSize={0.05} maxWidth={ancho - 0.1} position={[izq, alto / 2 - 0.04, 0]} anchorX="left" anchorY="top" color="#E8B84A">
          {it.titulo}
        </Text>
        <Text renderOrder={2} font={FONT} fontSize={0.03} maxWidth={ancho - 0.1} position={[izq, alto / 2 - 0.11, 0]} anchorX="left" anchorY="top" color="#c9bfa8">
          {it.subtitulo}
        </Text>
        <Text renderOrder={2} font={FONT} fontSize={0.031} lineHeight={1.3} maxWidth={ancho - 0.1} position={[izq, alto / 2 - 0.16, 0]} anchorX="left" anchorY="top" color="#F4F0E6">
          {it.texto}
        </Text>
        <BotonPlay locuciones={loc.item(it)} alto={0.085} position={[0, -alto / 2 + 0.068, 0.005]} />
      </group>
    </group>
  )
}

useGLTF.preload(RUTA + 'espada-bolivar.glb')
useGLTF.preload(RUTA + 'estante-espada.glb')
