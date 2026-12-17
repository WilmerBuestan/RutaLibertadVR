import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { DefaultXRController, XRSpace, useXRInputSourceStateContext } from '@react-three/xr'
import * as THREE from 'three'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import { useStore } from '../store.js'
import { EspadaEnMano, espadaMundo, tomar } from './EspadaBolivar.jsx'

// El visitante es un soldado patriota: el modelo de Calderón entero, sin la cabeza (estás tú adentro).
//  - El cuerpo sigue a la cabeza y gira con ella (con un margen, como el cuerpo de verdad, que no gira con cada
//    mirada). Al mirar abajo ves tu casaca, tus brazos y tus botas.
//  - Los brazos siguen a los controles: cada mano va donde está el control y el codo se calcula (cinemática inversa
//    de dos huesos: hombro, codo, muñeca). Sin control, cuelgan como en la animación de reposo.
// Antes eran piezas sueltas (torso y antebrazos en los controles, scripts/cuerpo-jugador.py) y las mangas se veían
// cortadas al mirarte.

const RUTA = `${import.meta.env.BASE_URL}modelos/abdon-calderon.glb`
const OJOS_MODELO = 1.63 // m: altura de los ojos del modelo de Calderón (1,75 m)
const ATRAS = 0.17 // m: el centro del pecho está detrás de los ojos; al mirar abajo ves el frente del pecho
const MARGEN_GIRO = THREE.MathUtils.degToRad(35) // gira el cuerpo cuando la cabeza se aparta más que esto
// La muñeca, en el espacio del "grip" del control: 8 cm detrás de la palma (los dedos van hacia -Z)
const MUNECA_EN_GRIP = new THREE.Vector3(0, 0, 0.08)

// Dónde está cada control (un objeto dentro de su grip-space, ver ControlConMano)
const agarres = {}
if (new URLSearchParams(location.search).has('debug')) window.__agarres = agarres // para probar los brazos sin gafas

const cam = new THREE.Vector3()
const dir = new THREE.Vector3()
const v = {
  s: new THREE.Vector3(), c: new THREE.Vector3(), m: new THREE.Vector3(), t: new THREE.Vector3(),
  n: new THREE.Vector3(), b: new THREE.Vector3(), e: new THREE.Vector3(), a: new THREE.Vector3()
}
const q = { g: new THREE.Quaternion(), p: new THREE.Quaternion(), w: new THREE.Quaternion(), d: new THREE.Quaternion() }

// Gira un hueso para que la dirección hacia su hijo (de "desde" a "hasta", en el mundo) apunte a "hacia"
function apuntar(hueso, desde, hasta, hacia) {
  v.a.subVectors(hasta, desde).normalize()
  v.b.subVectors(hacia, desde).normalize()
  q.d.setFromUnitVectors(v.a, v.b)
  hueso.getWorldQuaternion(q.w)
  q.w.premultiply(q.d)
  hueso.parent.getWorldQuaternion(q.p)
  hueso.quaternion.copy(q.p.invert().multiply(q.w))
  hueso.updateMatrixWorld(true)
}

// Brazo: hombro (Arm), codo (ForeArm), muñeca (Hand). haciaGrip: giro fijo que lleva la mano de la pose T a como
// queda al sostener el control (dedos a -Z del grip, pulgar a +Y; igual que las manos de scripts/cuerpo-jugador.py)
function brazo(raiz, L) {
  const h = (n) => raiz.getObjectByName('mixamorig' + L + n)
  const b = { hombro: h('Arm'), codo: h('ForeArm'), mano: h('Hand'), lado: L === 'Left' ? 1 : -1 }
  if (!b.hombro || !b.codo || !b.mano) return null
  const reposo = b.mano.getWorldQuaternion(new THREE.Quaternion())
  // en pose T (modelo mirando a +Z) los dedos apuntan a +X (izquierda) o -X (derecha) y el pulgar a +Z
  const dedos = new THREE.Vector3(b.lado, 0, 0)
  const pulgar = new THREE.Vector3(0, 0, 1)
  const base = new THREE.Matrix4().makeBasis(dedos, pulgar, dedos.clone().cross(pulgar))
  const meta = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1).cross(new THREE.Vector3(0, 1, 0))
  )
  const m = meta.multiply(base.transpose())
  b.haciaGrip = new THREE.Quaternion().setFromRotationMatrix(m).multiply(reposo)
  return b
}

function moverBrazo(b, agarre, yaw) {
  agarre.updateWorldMatrix(true, false)
  agarre.getWorldQuaternion(q.g)
  v.t.copy(MUNECA_EN_GRIP).applyQuaternion(q.g).add(agarre.getWorldPosition(v.m))
  b.hombro.getWorldPosition(v.s)
  b.codo.getWorldPosition(v.c)
  b.mano.getWorldPosition(v.m)
  const l1 = v.s.distanceTo(v.c)
  const l2 = v.c.distanceTo(v.m)
  // si el control está más lejos que el largo del brazo, el brazo se estira hacia él
  v.n.subVectors(v.t, v.s)
  const d = THREE.MathUtils.clamp(v.n.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999)
  v.n.normalize()
  // el codo cae hacia abajo, algo afuera y atrás
  const ad = -Math.sin(yaw)
  const af = -Math.cos(yaw)
  v.b.set(af * b.lado * 0.5 - ad * 0.25, -1, -ad * b.lado * 0.5 - af * 0.25)
  v.b.addScaledVector(v.n, -v.b.dot(v.n)).normalize()
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  v.e.copy(v.s).addScaledVector(v.n, a).addScaledVector(v.b, h)
  apuntar(b.hombro, v.s, v.c, v.e)
  b.codo.getWorldPosition(v.c)
  b.mano.getWorldPosition(v.m)
  v.t.copy(v.n).multiplyScalar(d).add(v.s)
  apuntar(b.codo, v.c, v.m, v.t)
  // la mano, con la orientación del control
  q.w.copy(q.g).multiply(b.haciaGrip)
  b.mano.parent.getWorldQuaternion(q.p)
  b.mano.quaternion.copy(q.p.invert().multiply(q.w))
  b.mano.updateMatrixWorld(true)
}

export function Cuerpo() {
  const { scene, animations } = useGLTF(RUTA, false, true)
  const { modelo, mixer, brazos, cuello } = useMemo(() => {
    const c = SkeletonUtils.clone(scene)
    c.traverse((o) => {
      if (o.isMesh) {
        o.raycast = () => null
        o.frustumCulled = false
      }
    })
    c.updateMatrixWorld(true)
    const brazos = [brazo(c, 'Left'), brazo(c, 'Right')]
    // reposo sin moverse de su sitio: solo los giros de la animación (sin el vaivén de la cadera)
    const clip = animations.find((a) => a.name === 'idle') ?? animations[0]
    const mixer = new THREE.AnimationMixer(c)
    if (clip) {
      const quieto = clip.clone()
      quieto.tracks = quieto.tracks.filter((t) => t.name.endsWith('.quaternion'))
      mixer.clipAction(quieto).play()
    }
    return { modelo: c, mixer, brazos, cuello: c.getObjectByName('mixamorigNeck') }
  }, [scene, animations])
  useEffect(() => () => mixer.stopAllAction(), [mixer])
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

    mixer.update(dt)
    // sin cabeza: el cuello se encoge a un punto (si no, la verías por dentro)
    if (cuello) cuello.scale.setScalar(0.001)
    g.current.updateMatrixWorld(true)
    brazos.forEach((b) => {
      const agarre = b && agarres[b.lado === 1 ? 'left' : 'right']
      if (agarre) moverBrazo(b, agarre, yaw)
    })
  })

  return (
    <group ref={g}>
      <primitive object={modelo} />
    </group>
  )
}

// Botón lateral (squeeze, botón 1 del mapeo xr-standard) para la espada de Bolívar:
//  - si la mano está cerca de la espada que flota en su vitrina, al apretarlo pasa a la mano; al soltarlo, vuelve;
//  - si la tomaste con el rayo (gatillo), basta apretar el botón lateral de esa mano para devolverla.
const ALCANCE = 0.5
const pos = new THREE.Vector3()
function Agarre({ lado }) {
  const estado = useXRInputSourceStateContext('controller')
  const g = useRef()
  const antes = useRef(false)
  const sostenida = useRef(false) // la tomó con el botón lateral: al soltarlo, la devuelve
  useFrame(() => {
    const apretado = !!estado.inputSource.gamepad?.buttons[1]?.pressed
    if (apretado === antes.current || !g.current) return
    antes.current = apretado
    const s = useStore.getState()
    if (apretado) {
      if (s.espada === lado) {
        s.soltarEspada()
      } else if (!s.espada && s.escena === 'museo') {
        g.current.getWorldPosition(pos)
        if (pos.distanceTo(espadaMundo) < ALCANCE) {
          tomar(lado)
          sostenida.current = true
        }
      }
    } else {
      if (sostenida.current && s.espada === lado) s.soltarEspada()
      sostenida.current = false
    }
  })
  return <group ref={g} />
}

// Control de las gafas: el rayo y los punteros de siempre, sin el dibujo del control (ahí está la mano de tu cuerpo)
export function ControlConMano() {
  const estado = useXRInputSourceStateContext('controller')
  const lado = estado.inputSource.handedness
  const espada = useStore((s) => s.espada)
  return (
    <>
      <DefaultXRController model={false} />
      <XRSpace space="grip-space">
        <group ref={(o) => (o ? (agarres[lado] = o) : delete agarres[lado])} />
        <Agarre lado={lado} />
        {espada === lado && <EspadaEnMano />}
      </XRSpace>
    </>
  )
}

useGLTF.preload(RUTA, false, true)
