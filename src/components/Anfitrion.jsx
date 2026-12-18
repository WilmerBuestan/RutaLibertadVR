import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import * as THREE from 'three'
import Avatar from './Avatar.jsx'
import { useStore } from '../store.js'
import { alternar } from '../voz.js'
import BotonPlay from './BotonPlay.jsx'
import { loc } from '../data/locuciones.js'
import { MARIANA_MUSEO, MANUELA_MUSEO } from '../data/sitios.js'
import { enPlanta, pisoEnPared } from '../sala.js'

// Personajes que reciben al visitante, siempre de pie.
//  - Bolívar, Manuela, Sucre y Mariana (Galerías de la Memoria): pasean por la sala; cuando te acercas, se paran,
//    te saludan y aparece su botón para escucharlos.
//  - Anfitrion (Casa de Sucre): en cada sala el personaje aparece a un lado, camina hacia ti, te saluda y luego
//    pasea por el borde del piso, deteniéndose a mirarte. Normalmente es Sucre; en la sala del retrato de Calderón es Calderón (sala.narrador en sitios.js).
// Modelos: public/modelos/sucre.glb y abdon-calderon.glb (ver docs/RECURSOS.md).

const CERCA = 2.6 // m: saluda y se detiene
const LEJOS = 4.0 // m: vuelve a pasear
const yo = new THREE.Vector3()
const el = new THREE.Vector3()

// Personaje de las Galerías: pasea por su mitad de la sala (sale de su nicho, va a su cuadro, da una vuelta y
// vuelve), se detiene un rato en cada punto. Cuando te acercas, se para, te mira, saluda (si tiene la animación)
// y sobre su cabeza aparece el botón para escucharlo (o lo tocas). Mientras habla no camina.
// casa: su nicho ({ pared, s, dentro }); paseo: puntos [x, z] de la planta (PASEOS en src/sala.js).
function PersonajeGaleria({ estilo, voz, dice, alto = 2.0, casa, paseo = [], demora = 0 }) {
  const mover = useRef()
  const cerca = useRef(false)
  const enSitio = useRef(false) // mientras carga está en el (0, 0), donde también empieza la cámara: no es que lo visites
  const [boton, setBoton] = useState(false)
  const [saludos, setSaludos] = useState(0)
  const [parado, setParado] = useState(null) // [x, z] donde se detuvo al verte, o null
  const [paso, setPaso] = useState(0)
  const [quieto, setQuieto] = useState(false)
  const hablando = useStore((s) => s.hablando === voz)
  const puntos = useMemo(() => {
    const p = [pisoEnPared(casa.pared, casa.s, casa.dentro), ...paseo.map(([x, z]) => enPlanta(x, z))]
    // ida y vuelta: casa, 1, 2, 3, 2, 1
    return [...p, ...p.slice(1, -1).reverse()]
  }, [casa, paseo])

  useEffect(() => {
    if (!quieto || hablando || parado) return
    const t = setTimeout(() => {
      setQuieto(false)
      setPaso((i) => i + 1)
    }, (paso === 0 ? 14000 + demora : 7000) + Math.random() * 6000)
    return () => clearTimeout(t)
  }, [quieto, paso, hablando, parado, demora])

  useFrame((s) => {
    if (!mover.current || !enSitio.current) return
    const cam = s.gl.xr.isPresenting ? s.gl.xr.getCamera() : s.camera
    cam.getWorldPosition(yo)
    mover.current.getWorldPosition(el)
    const d = Math.hypot(yo.x - el.x, yo.z - el.z)
    if (!cerca.current && d < CERCA) {
      cerca.current = true
      setSaludos((n) => n + 1)
      setBoton(true)
      setParado([mover.current.position.x, mover.current.position.z])
    } else if (cerca.current && d > LEJOS) {
      cerca.current = false
      setBoton(false)
      setParado(null)
    }
  })

  return (
    <Avatar
      estilo={estilo}
      voz={voz}
      mirar
      moverRef={mover}
      irA={parado ?? puntos[paso % puntos.length]}
      velocidad={0.6}
      onLlegada={() => {
        enSitio.current = true
        setQuieto(true)
      }}
      saludar={saludos}
      onClick={() => alternar(dice)}
    >
      {boton && (
        <Billboard position={[0, alto, 0]}>
          <BotonPlay locuciones={dice} alto={0.12} />
        </Billboard>
      )}
    </Avatar>
  )
}

export function SucreMuseo(props) {
  return <PersonajeGaleria estilo="sucre" voz="sucre" {...props} />
}

// Simón Bolívar junto a su retrato: te saluda (saludo militar) cuando te acercas
export function BolivarMuseo(props) {
  return <PersonajeGaleria estilo="bolivar" voz="bolivar" {...props} />
}

// Mariana Carcelén junto a su retrato: si la escuchas, cuenta quién es
export function MarianaMuseo(props) {
  return <PersonajeGaleria estilo="mariana" voz="mariana" alto={1.9} dice={loc.item(MARIANA_MUSEO)} {...props} />
}

// Manuela Sáenz en su nicho, junto a Bolívar: cuenta quién es. Sin modelo propio todavía (public/modelos/manuela.glb):
// mientras tanto se dibuja con primitivas.
export function ManuelaMuseo(props) {
  return <PersonajeGaleria estilo="manuela" voz="manuela" alto={1.9} dice={loc.item(MANUELA_MUSEO)} {...props} />
}

const polar = (az, r) => {
  const a = THREE.MathUtils.degToRad(az)
  return [r * Math.sin(a), -r * Math.cos(a)]
}

// Va con key={sala} para que en cada sala vuelva a aparecer y caminar.
// Llega a tu izquierda y luego pasea por el borde del piso, fuera del cordón (RADIO_CORDON en Panorama.jsx):
// camina de un punto a otro, se detiene y te mira. Mientras explica se queda quieto mirándote (Wilmer: «que no se
// esté moviendo y moviendo»); cuando calla, espera un buen rato antes de dar unos pocos pasos.
// No pasa por detrás del visitante, donde están los cuadros de las salas (az 142 a 218).
const RADIO_PASEO = 2.15
const PUNTOS = [-46, -80, -112, -80, -46, -12, 22, 56, 90, 122, 90, 56, 22, -12] // grados, ida y vuelta
// cuánto se queda en cada parada (ms): la primera vez saluda, así que espera más
const pausa = (i) => (i === 0 ? 6000 : 9000 + (i % 3) * 2500)

export function Anfitrion({ estilo = 'sucre', voz = 'sucre', saludar = false, onClick }) {
  const [paso, setPaso] = useState(0)
  const [quieto, setQuieto] = useState(false)
  const hablando = useStore((s) => s.hablando === voz)
  useEffect(() => {
    // hablando no camina: la cuenta empieza de nuevo cuando termina de hablar
    if (!quieto || hablando) return
    const t = setTimeout(() => {
      setQuieto(false)
      setPaso((i) => i + 1)
    }, pausa(paso))
    return () => clearTimeout(t)
  }, [quieto, paso, hablando])
  const az = PUNTOS[paso % PUNTOS.length]
  return (
    <Avatar
      estilo={estilo}
      voz={voz}
      mirar
      aparecerEn={polar(PUNTOS[0] - 14, 3.2)}
      irA={polar(az, RADIO_PASEO)}
      velocidad={0.8}
      saludarAlLlegar={saludar}
      onLlegada={() => setQuieto(true)}
      onClick={onClick}
    />
  )
}
