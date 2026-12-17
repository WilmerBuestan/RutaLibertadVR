import { useEffect, useMemo, useState } from 'react'
import { Text, useGLTF } from '@react-three/drei'
import { useXR } from '@react-three/xr'
import * as THREE from 'three'
import { SITIOS, getSitio, BIENVENIDA, CIERRE, FRASES, GUIA, BONUS } from '../data/sitios.js'
import { loc } from '../data/locuciones.js'
import { useStore } from '../store.js'
import { callar, detener, hablarSolo } from '../voz.js'
import { FONT, FONT_BOLD } from '../fonts.js'
import Boton3D from './Boton3D.jsx'
import BotonPlay from './BotonPlay.jsx'
import Avatar from './Avatar.jsx'
import SalaMobiliario from './SalaMobiliario.jsx'
import ZonaTest, { AZ_ZONA, R_ZONA } from './ZonaTest.jsx'
import { Panel } from './ui3d.jsx'
import { RADIO_SALA, TECHO } from '../escala.js'
import { AZ_SALIDA } from './SalaMobiliario.jsx'

const RADIO = RADIO_SALA
const ANGULOS = [-64, -32, 0, 32, 64] // grados desde el frente (-Z)

// Vista de adentro por la puerta: public/cuadros/puerta-<sitio>.jpg (scripts/puertas-museo.py). Si falta, null.
function useVistaPuerta(id) {
  const [tex, setTex] = useState(null)
  useEffect(() => {
    let vivo = true
    let t0 = null
    new THREE.TextureLoader().load(
      `${import.meta.env.BASE_URL}cuadros/puerta-${id}.jpg`,
      (t) => {
        if (!vivo) return t.dispose()
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 4
        t0 = t
        setTex(t)
      },
      undefined,
      () => {}
    )
    return () => {
      vivo = false
      t0?.dispose()
    }
  }, [id])
  return tex
}

// Sombra en los bordes del vano: da la sensación de que la vista está más adentro, al otro lado del muro
let sombraVano = null
function texturaSombraVano() {
  if (sombraVano) return sombraVano
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 224
  const g = c.getContext('2d')
  const borde = (x0, y0, x1, y1) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1)
    gr.addColorStop(0, 'rgba(0,0,0,0.75)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 224)
  }
  borde(0, 0, 22, 0)
  borde(128, 0, 106, 0)
  borde(0, 0, 0, 26)
  sombraVano = new THREE.CanvasTexture(c)
  return sombraVano
}

// Puerta de madera tallada (modelo de Wilmer, scripts/puerta-madera.py): marco y hoja. Medidas del modelo:
const RUTA_PUERTA = `${import.meta.env.BASE_URL}modelos/puerta-madera.glb`
const PM = { vanoAncho: 0.324, vanoAlto: 0.7455, hojaAncho: 0.3439, hojaAlto: 0.7592, manija: -1 }
// Escala pareja (sin estirar el tallado): el vano queda de 0,91 × 2,1 m, como una puerta de verdad
const ESC_PUERTA = 2.1 / PM.vanoAlto
const VANO = { ancho: PM.vanoAncho * ESC_PUERTA, alto: 2.1 }
const HOJA = { ancho: PM.hojaAncho * ESC_PUERTA, alto: PM.hojaAlto * ESC_PUERTA }
const FONDO = 0.5 // el marco sale menos de la pared que en el modelo
const GROSOR = 0.3 // la hoja escalada saldría de 21 cm de grueso
const sinRayo = () => null

// Copia del modelo con su propio material (cada puerta se tiñe distinto: bloqueada, dorada, al pasar el mouse)
function usePiezaPuerta(nombre, tinte, brillo) {
  const { scene } = useGLTF(RUTA_PUERTA)
  const pieza = useMemo(() => {
    const o = scene.getObjectByName(nombre).clone()
    o.position.set(0, 0, 0)
    o.traverse((m) => {
      if (!m.isMesh) return
      m.raycast = sinRayo // los clics van a un plano invisible, no a las miles de caras
      m.material = m.material.clone()
    })
    return o
  }, [scene, nombre])
  useEffect(() => {
    pieza.traverse((m) => {
      if (!m.isMesh) return
      m.material.color.set(tinte)
      m.material.emissive?.set(brillo)
    })
  }, [pieza, tinte, brillo])
  useEffect(() => () => pieza.traverse((m) => m.isMesh && m.material.dispose()), [pieza])
  return pieza
}

/**
 * Puerta de la sala, mirando al centro: marco y hoja de madera tallada, con un vano de 0,91 × 2,1 m.
 * Con la puerta disponible y una vista del lugar, está abierta: la hoja girada hacia la sala y, en el vano, lo
 * principal del lugar, como si al cruzarla llegaras allá. Cerrada (bloqueada o sin vista), la hoja en el vano.
 */
// bisagra: -1 a la izquierda, 1 a la derecha (del lado contrario a donde espera el guía, para que no lo atraviese)
function PuertaMuseo({ az, id, numero, titulo, estado, disponible, dorada = false, bisagra = -1, onClick }) {
  const [hover, setHover] = useState(false)
  const vista = useVistaPuerta(id)
  const sombra = useMemo(texturaSombraVano, [])
  const a = THREE.MathUtils.degToRad(az)
  const abierta = disponible && !!vista
  // madera natural; apagada si está bloqueada; dorada la del bonus; un brillo cálido al pasar el mouse
  const tinte = !disponible ? '#7a7570' : dorada ? '#f2cf7a' : '#ffffff'
  const brillo = hover && disponible ? '#2a1a08' : '#000000'
  const marco = usePiezaPuerta('marco', dorada ? '#f2cf7a' : disponible ? '#ffffff' : '#9a948c', '#000000')
  const hoja = usePiezaPuerta('hoja', tinte, brillo)
  // la foto del vano estaba hecha para 1,2 m de ancho: se recorta a lo ancho, sin deformarla
  useEffect(() => {
    if (!vista) return
    const r = VANO.ancho / VANO.alto / (1.2 / 2.1)
    vista.repeat.set(r, 1)
    vista.offset.set((1 - r) / 2, 0)
  }, [vista])
  const eventos = {
    onClick: (e) => {
      e.stopPropagation()
      onClick()
    },
    onPointerOver: (e) => {
      e.stopPropagation()
      setHover(true)
    },
    onPointerOut: () => setHover(false),
  }
  // la manija del modelo está a la izquierda (gira desde la derecha): con la bisagra a la izquierda, se refleja
  const espejo = bisagra === -PM.manija ? 1 : -1
  return (
    <group position={[Math.sin(a) * (RADIO - 0.03), 0, -Math.cos(a) * (RADIO - 0.03)]} rotation={[0, -a, 0]}>
      <primitive object={marco} scale={[ESC_PUERTA, ESC_PUERTA, ESC_PUERTA * FONDO]} />
      {abierta && (
        <>
          {/* Vano con la vista del lugar */}
          <mesh position={[0, VANO.alto / 2, 0.03]} raycast={sinRayo}>
            <planeGeometry args={[VANO.ancho + 0.02, VANO.alto + 0.01]} />
            <meshBasicMaterial map={vista} color={hover ? '#ffffff' : '#e8e2d8'} toneMapped={false} />
          </mesh>
          <mesh position={[0, VANO.alto / 2, 0.032]} raycast={sinRayo}>
            <planeGeometry args={[VANO.ancho + 0.02, VANO.alto + 0.01]} />
            <meshBasicMaterial map={sombra} transparent depthWrite={false} />
          </mesh>
        </>
      )}
      {/* Hoja: abierta hacia la sala desde su bisagra, o cerrada en el vano */}
      <group position={[bisagra * VANO.ancho / 2, 0, 0.16]} rotation={[0, abierta ? bisagra * 1.35 : 0, 0]}>
        <primitive
          object={hoja}
          position={[-bisagra * HOJA.ancho / 2, -0.02, 0]}
          scale={[ESC_PUERTA * espejo, ESC_PUERTA, ESC_PUERTA * GROSOR]}
        />
      </group>
      {/* Para los clics: el vano entero */}
      <mesh position={[0, VANO.alto / 2, 0.2]} visible={false} {...eventos}>
        <planeGeometry args={[VANO.ancho + 0.2, VANO.alto]} />
      </mesh>
      {/* Número en un medallón sobre la puerta, y el nombre encima */}
      <mesh position={[0, 2.5, 0.1]}>
        <circleGeometry args={[0.16, 40]} />
        <meshStandardMaterial color={disponible ? '#c9a45a' : '#9a8f7c'} metalness={0.4} roughness={0.45} />
      </mesh>
      <Text font={FONT_BOLD} fontSize={numero.length > 2 ? 0.07 : 0.17} position={[0, 2.5, 0.11]} color="#2a1f12" anchorX="center" anchorY="middle">
        {numero}
      </Text>
      <Text font={FONT_BOLD} fontSize={0.11} maxWidth={1.6} textAlign="center" position={[0, 2.82, 0.11]} color="#3a2a1c" anchorX="center" anchorY="middle">
        {titulo}
      </Text>
      {/* Estado, en una etiqueta abajo para que se lea sobre la foto */}
      <Panel ancho={0.78} alto={0.13} radio={0.06} opacidad={0.7} borde={null} position={[0, 0.32, 0.24]} />
      <Text renderOrder={2} font={FONT_BOLD} fontSize={0.06} maxWidth={0.74} textAlign="center" position={[0, 0.32, 0.245]} color={estado.dorado ? '#E8B84A' : '#F4F0E6'} anchorX="center" anchorY="middle">
        {estado.texto}
      </Text>
    </group>
  )
}

function Puerta({ sitio, idx }) {
  const ir = useStore((s) => s.ir)
  const puertaBloqueada = useStore((s) => s.puertaBloqueada)
  const abierta = useStore((s) => s.desbloqueado(idx))
  const medalla = useStore((s) => s.medallas.includes(sitio.id))
  const quiz = useStore((s) => s.quizPendiente)
  const bloqueada = !abierta || !!quiz
  return (
    <PuertaMuseo
      az={ANGULOS[idx]}
      id={sitio.id}
      numero={String(idx + 1)}
      titulo={sitio.nombre}
      disponible={!bloqueada}
      bisagra={idx === 0 ? 1 : -1}
      estado={{
        texto: medalla ? 'Insignia ganada' : !abierta ? 'Bloqueada' : quiz ? 'Ve a la Zona de test' : 'Entrar',
        dorado: medalla,
      }}
      onClick={() => (bloqueada ? puertaBloqueada() : ir(sitio.id))}
    />
  )
}

// Puerta dorada del paseo bonus, a la izquierda entre las columnas. Se abre con el pasaporte completo.
const ANGULO_BONUS = -89
function PuertaBonus() {
  const ir = useStore((s) => s.ir)
  const abierta = useStore((s) => s.medallas.length === SITIOS.length)
  return (
    <PuertaMuseo
      az={ANGULO_BONUS}
      id={BONUS.id}
      numero="Bonus"
      titulo={BONUS.nombre}
      dorada
      disponible={abierta}
      estado={{ texto: abierta ? 'Entrar' : 'Completa el pasaporte', dorado: abierta }}
      onClick={() => abierta && ir(BONUS.id)}
    />
  )
}

// Salida, a la derecha entre las columnas: con letrero verde, como en los museos. En las gafas, al tocarla se sale
// de la realidad virtual; en el computador vuelve a la vista de inicio de la sala.
function PuertaSalida() {
  const session = useXR((s) => s.session)
  return (
    <group>
      <PuertaMuseo
        az={AZ_SALIDA}
        id="salida"
        numero="Salir"
        titulo=""
        disponible
        estado={{ texto: session ? 'Salir de la visita' : 'Salida' }}
        onClick={() => session?.end()}
      />
      <group
        position={[
          Math.sin((AZ_SALIDA * Math.PI) / 180) * (RADIO - 0.06),
          2.95,
          -Math.cos((AZ_SALIDA * Math.PI) / 180) * (RADIO - 0.06)
        ]}
        rotation={[0, (-AZ_SALIDA * Math.PI) / 180, 0]}
      >
        <mesh>
          <boxGeometry args={[0.62, 0.22, 0.04]} />
          <meshBasicMaterial color="#1d8a4a" toneMapped={false} />
        </mesh>
        <Text
          font={FONT_BOLD}
          fontSize={0.13}
          position={[0, 0, 0.025]}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.08}
        >
          SALIDA
        </Text>
      </group>
    </group>
  )
}

function GuiaPanel() {
  const quiz = useStore((s) => s.quizPendiente)
  const quizIdx = useStore((s) => s.quizIdx)
  const mensaje = useStore((s) => s.mensajeGuia)
  const pista = useStore((s) => s.pista)
  const medallas = useStore((s) => s.medallas)
  const bienvenidaVista = useStore((s) => s.bienvenidaVista)
  const cierreVisto = useStore((s) => s.cierreVisto)
  const pasoGuia = useStore((s) => s.pasoGuia)
  const siguientePaso = useStore((s) => s.siguientePasoGuia)
  const sitioQuiz = quiz ? getSitio(quiz) : null
  const pregunta = sitioQuiz ? sitioQuiz.preguntas[quizIdx] : null

  const todas = medallas.length === SITIOS.length
  const enBienvenida = !sitioQuiz && !bienvenidaVista && medallas.length === 0
  const enCierre = !sitioQuiz && todas && !cierreVisto

  let texto = ''
  let boton = null
  let voces = []
  const deMensaje = loc.mensaje(mensaje)
  if (pregunta) {
    // Al volver, el guía te manda a la Zona de test; la pregunta la lee allá, al abrirse el panel (ZonaTest.jsx)
    voces = mensaje === FRASES.regreso ? [deMensaje] : []
    texto = [
      mensaje,
      pista ? `Pista: ${pista}` : null,
      `Pregunta ${quizIdx + 1} de ${sitioQuiz.preguntas.length}: ${pregunta.texto}`,
    ]
      .filter(Boolean)
      .join('\n\n')
  } else if (enBienvenida) {
    texto = BIENVENIDA[pasoGuia]
    voces = [loc.bienvenida(pasoGuia)]
    boton = pasoGuia + 1 >= BIENVENIDA.length ? 'Empezar' : 'Siguiente'
  } else if (enCierre) {
    texto = CIERRE[pasoGuia]
    voces = [loc.cierre(pasoGuia)]
    boton = pasoGuia + 1 >= CIERRE.length ? 'Terminar' : 'Siguiente'
  } else if (todas) {
    texto = `${mensaje ? mensaje + '\n\n' : ''}${loc.completo().texto}`
    voces = [deMensaje, loc.completo()]
  } else {
    const sig = SITIOS.findIndex((x) => !medallas.includes(x.id))
    texto = `${mensaje ? mensaje + '\n\n' : ''}${loc.abrePuerta(sig).texto}`
    voces = [deMensaje, loc.abrePuerta(sig)]
  }

  // El guía dice en voz alta lo que aparece en el panel cada vez que cambia.
  // La bienvenida espera a que termine de entrar caminando.
  const guiaLlego = useStore((s) => s.guiaLlego)
  useEffect(() => {
    if (!guiaLlego) return
    hablarSolo(voces)
    return () => detener(voces)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto, guiaLlego])
  useEffect(() => () => callar(), [])

  // Panel pequeño y bajo, para no tapar las puertas. Las preguntas se responden en la Zona de test.
  const visible = pregunta
    ? [mensaje, pista ? 'Te di una pista en la Zona de test.' : null, 'Ve a la Zona de test, a tu derecha: ahí está la pregunta.']
        .filter(Boolean)
        .join('\n')
    : texto
  const ancho = 1.3
  const alto = boton ? 0.62 : 0.5

  return (
    <group position={[0, 0.62, -1.7]} rotation={[-0.5, 0, 0]}>
      <Panel ancho={ancho} alto={alto} radio={0.06} position={[0, alto / 2, -0.01]} />
      <Text renderOrder={2} font={FONT} fontSize={0.036} letterSpacing={0.08} position={[-ancho / 2 + 0.07, alto - 0.06, 0]} anchorX="left" anchorY="top" color="#c9a45a">
        {GUIA.toUpperCase()}
      </Text>
      <BotonPlay locuciones={voces} alto={0.085} position={[ancho / 2 - 0.21, alto - 0.075, 0.005]} />
      <Text renderOrder={2} font={FONT} fontSize={0.047} maxWidth={ancho - 0.14} lineHeight={1.3} position={[-ancho / 2 + 0.07, alto - 0.14, 0]} anchorX="left" anchorY="top" color="#F4F0E6">
        {visible}
      </Text>
      {boton && (
        <Boton3D texto={boton} ancho={0.42} alto={0.11} size={0.042} position={[ancho / 2 - 0.29, 0.1, 0.005]} onClick={siguientePaso} />
      )}
    </group>
  )
}

// Punto del piso a az grados (0 = puerta 3, positivo a la derecha) y r metros del centro: [x, z]
const piso = (az, r) => {
  const a = THREE.MathUtils.degToRad(az)
  return [r * Math.sin(a), -r * Math.cos(a)]
}
const LUGAR_GUIA = [1.71, -1.54] // junto al panel del guía, a la derecha
const ENTRADA_GUIA = piso(40, RADIO - 1.1) // sale de junto a la puerta 4
// a la derecha del pedestal de la Zona de test (a la izquierda está el atril del pasaporte, y lo atravesaba)
const JUNTO_ZONA = piso(AZ_ZONA + 19, R_ZONA + 0.35)

// Abdón Calderón, el guía:
//  - si aún no se vio la bienvenida, entra caminando desde la puerta 4, saluda militarmente y empieza a hablar;
//  - después camina hasta la puerta que toca abrir y espera a su lado mirando al visitante;
//  - durante las preguntas espera en la Zona de test; al ganar la insignia camina a la siguiente puerta;
//  - con el pasaporte completo vuelve junto al panel para el cierre.
// La entrada se repite al ponerse las gafas o al reiniciar.
function Guia() {
  const medallas = useStore((s) => s.medallas)
  const quiz = useStore((s) => s.quizPendiente)
  const bienvenidaVista = useStore((s) => s.bienvenidaVista)
  const cierreVisto = useStore((s) => s.cierreVisto)
  const entradas = useStore((s) => s.entradas)
  const entrada = useStore((s) => s.entradaAsistente)
  const llego = useStore((s) => s.asistenteLlego)
  const enVR = useXR((s) => s.session != null)
  const sig = SITIOS.findIndex((x) => !medallas.includes(x.id))
  // Puerta junto a la que espera: la que toca abrir. Mientras hay preguntas, espera en la Zona de test.
  const puerta = !bienvenidaVista || quiz ? -1 : sig
  useEffect(() => {
    if (!bienvenidaVista) entrada()
    else llego()
  }, [bienvenidaVista, enVR, entrada, llego])
  // Al lado de la puerta y un metro antes de la pared. En la puerta 1 se pone a su izquierda,
  // porque a la derecha lo tapa el pasaporte.
  // Con el pasaporte completo y el cierre ya dicho, espera junto a la puerta dorada del bonus.
  const alBonus = sig < 0 && cierreVisto && !quiz
  const destino = useMemo(
    () =>
      quiz
        ? JUNTO_ZONA
        : puerta >= 0
          ? piso(ANGULOS[puerta] + (puerta === 0 ? -8 : 8), RADIO - 1.1)
          : alBonus
            ? piso(ANGULO_BONUS + 9, RADIO - 1.1)
            : LUGAR_GUIA,
    [puerta, alBonus, quiz]
  )
  return (
    <Avatar
      key={`${entradas}-${enVR}`}
      estilo="calderon"
      voz="guia"
      mirar
      irA={destino}
      aparecerEn={bienvenidaVista ? undefined : ENTRADA_GUIA}
      saludarAlLlegar
      apartarse
      velocidad={1.1}
      onLlegada={llego}
    />
  )
}

export default function Museo() {
  return (
    <group>
      {/* Luz suave: cielo cálido y rebote del piso, y la lámpara del centro sin sombras duras */}
      <hemisphereLight args={['#fff4e0', '#8a6a4a', 1.05]} />
      <ambientLight intensity={0.35} />
      <pointLight position={[0, TECHO - 0.6, 0]} intensity={30} distance={18} decay={1.6} color="#ffe6c4" />
      <SalaMobiliario />
      {/* Alfombra, con ribete dorado */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -1.5]}>
        <circleGeometry args={[2.4, 72]} />
        <meshStandardMaterial color="#8c4a3e" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -1.5]}>
        <ringGeometry args={[2.18, 2.26, 96]} />
        <meshStandardMaterial color="#c9a45a" roughness={0.8} />
      </mesh>
      <Text font={FONT_BOLD} fontSize={0.3} position={[0, 3.55, -RADIO + 0.2]} color="#5a3f28" anchorX="center" anchorY="middle">
        Sala de la Libertad
      </Text>

      {SITIOS.map((s, i) => (
        <Puerta key={s.id} sitio={s} idx={i} />
      ))}

      <PuertaBonus />
      <PuertaSalida />
      <Guia />
      <GuiaPanel />
      <ZonaTest />
    </group>
  )
}

useGLTF.preload(RUTA_PUERTA)
