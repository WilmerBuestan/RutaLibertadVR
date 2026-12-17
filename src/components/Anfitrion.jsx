import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import * as THREE from 'three'
import Avatar from './Avatar.jsx'
import { useStore } from '../store.js'
import { alternar } from '../voz.js'
import BotonPlay from './BotonPlay.jsx'
import { loc } from '../data/locuciones.js'
import { MARIANA_MUSEO, MANUELA_MUSEO } from '../data/sitios.js'

// Personajes que reciben al visitante, siempre de pie.
//  - SucreMuseo y MarianaMuseo (Sala de la Libertad): de pie junto a su retrato; cuando te acercas, te saludan y
//    aparece su botón para escucharlos; si te les pegas mucho, dan unos pasos a un lado y vuelven cuando te alejas.
//  - Anfitrion (Casa de Sucre): en cada sala el personaje aparece a un lado, camina hacia ti, te saluda y luego
//    pasea por el borde del piso, deteniéndose a mirarte. Normalmente es Sucre; en la sala del retrato de Calderón es Calderón (sala.narrador en sitios.js).
// Modelos: public/modelos/sucre.glb y abdon-calderon.glb (ver docs/RECURSOS.md).

const CERCA = 2.6 // m: saluda
const LEJOS = 4.0 // m: vuelve a estar listo para saludar
const EN_SU_SITIO = [0, 0] // con irA puede hacerse a un lado si te le acercas mucho, y volver
const yo = new THREE.Vector3()
const el = new THREE.Vector3()

// Personaje de pie junto a su cuadro, en la galería. Cuando te acercas, saluda (si tiene la animación) y sobre
// su cabeza aparece el botón para escucharlo (o lo tocas). Si te le pegas mucho, da unos pasos a un lado y vuelve.
function PersonajeGaleria({ estilo, voz, dice, alto = 2.0, ...props }) {
  const grupo = useRef()
  const cerca = useRef(false)
  const [boton, setBoton] = useState(false)
  const [saludos, setSaludos] = useState(0)

  useFrame((s) => {
    if (!grupo.current) return
    const cam = s.gl.xr.isPresenting ? s.gl.xr.getCamera() : s.camera
    cam.getWorldPosition(yo)
    grupo.current.getWorldPosition(el)
    const d = Math.hypot(yo.x - el.x, yo.z - el.z)
    if (!cerca.current && d < CERCA) {
      cerca.current = true
      setSaludos((n) => n + 1)
      setBoton(true)
    } else if (cerca.current && d > LEJOS) {
      cerca.current = false
      setBoton(false)
    }
  })

  return (
    <group ref={grupo} {...props}>
      <Avatar estilo={estilo} voz={voz} mirar irA={EN_SU_SITIO} apartarse saludar={saludos} onClick={() => alternar(dice)}>
        {boton && (
          <Billboard position={[0, alto, 0]}>
            <BotonPlay locuciones={dice} alto={0.12} />
          </Billboard>
        )}
      </Avatar>
    </group>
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
// camina de un punto a otro, se detiene y te mira. Sigue paseando aunque esté hablando (con la voz grabada habla
// casi todo el tiempo y parecía una figura fija), pero entonces se detiene más rato en cada parada.
// No pasa por detrás del visitante, donde están los cuadros de las salas (az 142 a 218).
const RADIO_PASEO = 2.15
const PUNTOS = [-46, -80, -112, -80, -46, -12, 22, 56, 90, 122, 90, 56, 22, -12] // grados, ida y vuelta
// cuánto se queda en cada parada (ms): la primera vez saluda, así que espera más
const pausa = (i, hablando) => (i === 0 ? 5000 : hablando ? 4500 + (i % 2) * 1500 : 2500 + (i % 3) * 1000)

export function Anfitrion({ estilo = 'sucre', voz = 'sucre', saludar = false, onClick }) {
  const [paso, setPaso] = useState(0)
  const [quieto, setQuieto] = useState(false)
  const hablando = useStore((s) => s.hablando === voz)
  const hablandoRef = useRef(hablando)
  hablandoRef.current = hablando
  useEffect(() => {
    if (!quieto) return
    const t = setTimeout(() => {
      setQuieto(false)
      setPaso((i) => i + 1)
    }, pausa(paso, hablandoRef.current))
    return () => clearTimeout(t)
  }, [quieto, paso])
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
