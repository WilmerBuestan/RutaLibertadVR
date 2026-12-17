import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { SITIOS, FRASES, getSitio } from '../data/sitios.js'
import { useStore } from '../store.js'
import { callar, detener, hablarSolo } from '../voz.js'
import { loc } from '../data/locuciones.js'
import BotonPlay from './BotonPlay.jsx'
import { FONT, FONT_BOLD } from '../fonts.js'
import Boton3D from './Boton3D.jsx'
import { Panel, useRectRedondeado } from './ui3d.jsx'

// Zona de test de la Sala de la Libertad: un pedestal a la derecha, con un anillo de luz en el piso
// y el pasaporte al lado. Al volver de una puerta, el anillo brilla y el guía camina hasta allá.
// Al acercarte (o al tocar el pedestal) se despliega el panel con la pregunta y tres tarjetas con imagen.
//
// Imágenes de las opciones: public/test/<sitio>-<pregunta>-<opción>.jpg, contando desde 1
// (por ejemplo casa-sucre-1-2.jpg = segunda opción de la primera pregunta de la Casa de Sucre).
// Si falta una imagen, la tarjeta muestra la letra de la opción. La lista está en docs/IMAGENES_TEST.md.

// Dónde está, medido desde el punto de partida del visitante (en la rotonda, mirando al norte): a la derecha del
// pedestal, entre la Puerta 4 y el paso a la armería
export const AZ_ZONA = 47 // grados (0 = al frente, positivo a la derecha)
export const R_ZONA = 4.56
const rad = THREE.MathUtils.degToRad
const CERCA = 2.3 // m: se despliega
const LEJOS = 3.2 // m: se repliega (si no lo abriste tocándolo)

const COLORES = ['#2f6f73', '#a4553a', '#6b7a3a'] // fondo de la tarjeta sin imagen
const LETRAS = ['A', 'B', 'C', 'D']

function tarjetaSinImagen(i) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 384
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 512, 384)
  grad.addColorStop(0, COLORES[i % COLORES.length])
  grad.addColorStop(1, '#1c1712')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 384)
  g.fillStyle = 'rgba(244,240,230,0.92)'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 190px sans-serif'
  g.fillText(LETRAS[i], 256, 200)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function useImagenTest(archivo, i) {
  const [tex, setTex] = useState(null)
  useEffect(() => {
    let vivo = true
    let t0 = null
    new THREE.TextureLoader().load(
      `${import.meta.env.BASE_URL}test/${archivo}`,
      (t) => {
        if (!vivo) return t.dispose()
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 4
        t0 = t
        setTex(t)
      },
      undefined,
      () => {
        if (!vivo) return
        t0 = tarjetaSinImagen(i)
        setTex(t0)
      }
    )
    return () => {
      vivo = false
      t0?.dispose()
    }
  }, [archivo, i])
  return tex
}

const ANCHO_T = 0.46
const ALTO_IMG = 0.33
const ALTO_T = 0.56

function Tarjeta({ archivo, i, texto, estado, onClick, ...props }) {
  const tex = useImagenTest(archivo, i)
  const [hover, setHover] = useState(false)
  const g = useRef()
  const fondo = useRectRedondeado(ANCHO_T, ALTO_T, 0.04)
  const marco = useRectRedondeado(ANCHO_T + 0.024, ALTO_T + 0.024, 0.052)
  const img = useRectRedondeado(ANCHO_T - 0.04, ALTO_IMG, 0.03)
  const desde = useRef(0)
  useEffect(() => {
    desde.current = performance.now()
  }, [estado])
  useFrame((_, dt) => {
    if (!g.current) return
    const z = hover ? 0.05 : 0
    g.current.position.z += (z - g.current.position.z) * Math.min(1, dt * 10)
    const s = hover ? 1.05 : 1
    g.current.scale.setScalar(g.current.scale.x + (s - g.current.scale.x) * Math.min(1, dt * 10))
    // al fallar, la tarjeta tiembla un momento
    const t = (performance.now() - desde.current) / 1000
    g.current.position.x = estado === 'mal' && t < 0.5 ? Math.sin(t * 50) * 0.015 * (1 - t / 0.5) : 0
  })
  const colorMarco = estado === 'bien' ? '#4caf6e' : estado === 'mal' ? '#c4483b' : hover ? '#e8b84a' : '#6d5a38'
  return (
    <group {...props}>
      <group
        ref={g}
        onClick={(e) => {
          e.stopPropagation()
          onClick()
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
        }}
        onPointerOut={() => setHover(false)}
      >
        <mesh geometry={marco} position={[0, 0, -0.002]}>
          <meshBasicMaterial color={colorMarco} />
        </mesh>
        <mesh geometry={fondo}>
          <meshBasicMaterial color="#f4efe4" />
        </mesh>
        {/* La imagen se dibuja recién cuando cargó: si el material se crea sin imagen y luego se la ponen, three.js no
            la muestra (la tarjeta quedaba en blanco en la segunda pregunta, que se monta con el panel ya abierto) */}
        {tex ? (
          <mesh geometry={img} position={[0, ALTO_T / 2 - 0.02 - ALTO_IMG / 2, 0.003]}>
            <meshBasicMaterial key={tex.uuid} map={tex} toneMapped={false} />
          </mesh>
        ) : (
          <mesh geometry={img} position={[0, ALTO_T / 2 - 0.02 - ALTO_IMG / 2, 0.003]}>
            <meshBasicMaterial color="#d8d0c0" />
          </mesh>
        )}
        <Text
          renderOrder={3}
          font={FONT_BOLD}
          fontSize={0.034}
          maxWidth={ANCHO_T - 0.06}
          lineHeight={1.15}
          textAlign="center"
          position={[0, -ALTO_T / 2 + 0.105, 0.005]}
          anchorX="center"
          anchorY="middle"
          color="#2a2118"
        >
          {texto}
        </Text>
        {estado === 'bien' && (
          <Text renderOrder={4} font={FONT_BOLD} fontSize={0.12} position={[0, 0.08, 0.01]} color="#4caf6e" outlineWidth={0.006} outlineColor="#fff" anchorX="center" anchorY="middle">
            ✓
          </Text>
        )}
      </group>
    </group>
  )
}

function Puntos({ total, actual }) {
  return (
    <group>
      {Array.from({ length: total }, (_, i) => (
        <mesh key={i} position={[(i - (total - 1) / 2) * 0.05, 0, 0.004]}>
          <circleGeometry args={[i === actual ? 0.016 : 0.011, 20]} />
          <meshBasicMaterial color={i < actual ? '#4caf6e' : i === actual ? '#e8b84a' : '#5a4f40'} />
        </mesh>
      ))}
    </group>
  )
}

const ANCHO_P = 1.62
const ALTO_P = 1.12

function PanelPregunta({ sitio, quizIdx, abierto }) {
  const pista = useStore((s) => s.pista)
  const mensaje = useStore((s) => s.mensajeGuia)
  const fallos = useStore((s) => s.fallos)
  const responder = useStore((s) => s.responder)
  const [res, setRes] = useState(null) // { i, ok }
  const espera = useRef(false)
  const pregunta = sitio.preguntas[quizIdx]
  // El guía lee la pregunta cuando se abre el panel (y la siguiente al acertar); si fallas, dice la pista
  const voz = [mensaje === FRASES.regreso ? null : loc.mensaje(mensaje), pista ? loc.pista(sitio, quizIdx) : loc.pregunta(sitio, quizIdx)]
  useEffect(() => setRes(null), [quizIdx])
  useEffect(() => {
    if (!abierto) return
    hablarSolo(voz)
    return () => detener(voz)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, quizIdx, fallos])

  const elegir = (i) => {
    if (espera.current) return
    if (i === pregunta.correcta) {
      // se ve el acierto un momento antes de pasar a la siguiente
      espera.current = true
      setRes({ i, ok: true })
      setTimeout(() => {
        espera.current = false
        responder(i)
      }, 900)
    } else {
      setRes({ i, ok: false })
      responder(i)
    }
  }
  const n = pregunta.opciones.length
  return (
    <group>
      <Panel ancho={ANCHO_P} alto={ALTO_P} radio={0.07} />
      <Text renderOrder={2} font={FONT} fontSize={0.04} position={[-ANCHO_P / 2 + 0.08, ALTO_P / 2 - 0.07, 0.005]} anchorX="left" anchorY="top" color="#c9a45a" letterSpacing={0.08}>
        {`ZONA DE TEST  ·  ${sitio.nombre.toUpperCase()}`}
      </Text>
      <group position={[ANCHO_P / 2 - 0.1, ALTO_P / 2 - 0.09, 0]}>
        <Puntos total={sitio.preguntas.length} actual={quizIdx} />
      </group>
      <Text renderOrder={2} font={FONT_BOLD} fontSize={0.06} maxWidth={ANCHO_P - 0.16} lineHeight={1.2} position={[0, ALTO_P / 2 - 0.15, 0.005]} anchorX="center" anchorY="top" textAlign="center" color="#F4F0E6">
        {pregunta.texto}
      </Text>
      <BotonPlay locuciones={voz} alto={0.085} position={[ANCHO_P / 2 - 0.2, -ALTO_P / 2 + 0.075, 0.006]} />
      {pregunta.opciones.map((op, i) => (
        <Tarjeta
          key={`${quizIdx}-${i}`}
          archivo={`${sitio.id}-${quizIdx + 1}-${i + 1}.jpg`}
          i={i}
          texto={op}
          estado={res?.i === i ? (res.ok ? 'bien' : 'mal') : null}
          position={[(i - (n - 1) / 2) * (ANCHO_T + 0.06), -0.08, 0.01]}
          onClick={() => elegir(i)}
        />
      ))}
      {/* Lo que dice el guía al acertar o fallar, también escrito aquí */}
      <Text renderOrder={2} font={res?.ok ? FONT_BOLD : FONT} fontSize={res?.ok ? 0.05 : 0.036} maxWidth={ANCHO_P - 0.8} lineHeight={1.25} textAlign="center" position={[0, -ALTO_P / 2 + 0.075, 0.005]} anchorX="center" anchorY="middle" color={res?.ok ? '#6fd08f' : pista ? '#e8b84a' : '#9c917f'}>
        {res?.ok ? FRASES.acierta : pista ? `${FRASES.falla}\nPista: ${pista}` : 'Toca la tarjeta con la respuesta correcta'}
      </Text>
    </group>
  )
}

function PanelGanado({ sitio }) {
  return (
    <group>
      <Panel ancho={1.2} alto={0.5} radio={0.07} />
      <mesh position={[-0.42, 0, 0.005]}>
        <circleGeometry args={[0.13, 40]} />
        <meshBasicMaterial color="#e8b84a" />
      </mesh>
      <Text renderOrder={3} font={FONT_BOLD} fontSize={0.12} position={[-0.42, 0, 0.01]} color="#3a2a12" anchorX="center" anchorY="middle">
        ★
      </Text>
      <Text renderOrder={2} font={FONT} fontSize={0.04} position={[-0.22, 0.09, 0.005]} anchorX="left" anchorY="middle" color="#c9a45a" letterSpacing={0.08}>
        INSIGNIA GANADA
      </Text>
      <Text renderOrder={2} font={FONT_BOLD} fontSize={0.062} maxWidth={0.72} position={[-0.22, -0.03, 0.005]} anchorX="left" anchorY="middle" color="#F4F0E6">
        {sitio.medalla}
      </Text>
    </group>
  )
}

function Pasaporte() {
  const medallas = useStore((s) => s.medallas)
  const reiniciar = useStore((s) => s.reiniciar)
  const vozActiva = useStore((s) => s.vozActiva)
  const alternarVoz = useStore((s) => s.alternarVoz)
  const musicaActiva = useStore((s) => s.musicaActiva)
  const alternarMusica = useStore((s) => s.alternarMusica)
  return (
    <group>
      <Panel ancho={0.9} alto={1.12} radio={0.06} />
      <Text renderOrder={2} font={FONT} fontSize={0.035} position={[0, 0.49, 0.005]} color="#c9a45a" anchorX="center" anchorY="top" letterSpacing={0.08}>
        PASAPORTE DE LA LIBERTAD
      </Text>
      {SITIOS.map((s, i) => {
        const ok = medallas.includes(s.id)
        return (
          <group key={s.id} position={[-0.36, 0.32 - i * 0.14, 0.005]}>
            <mesh>
              <circleGeometry args={[0.04, 28]} />
              <meshBasicMaterial color={ok ? '#e8b84a' : '#3d352b'} />
            </mesh>
            <Text renderOrder={3} font={FONT_BOLD} fontSize={0.035} position={[0, 0, 0.003]} anchorX="center" anchorY="middle" color={ok ? '#3a2a12' : '#8a7f70'}>
              {ok ? '★' : String(i + 1)}
            </Text>
            <Text renderOrder={2} font={FONT} fontSize={0.036} maxWidth={0.7} position={[0.07, 0, 0]} anchorX="left" anchorY="middle" color={ok ? '#F4F0E6' : '#8a7f70'}>
              {ok ? s.medalla : s.nombre}
            </Text>
          </group>
        )
      })}
      <Text renderOrder={2} font={FONT} fontSize={0.04} position={[0, -0.36, 0.005]} color="#F4F0E6" anchorX="center">
        {`${medallas.length} de ${SITIOS.length} insignias`}
      </Text>
      <Boton3D texto="Reiniciar" ancho={0.26} alto={0.1} size={0.032} color="#5a4a30" colorHover="#8a7348" position={[-0.28, -0.47, 0.006]} onClick={reiniciar} />
      <Boton3D
        texto={vozActiva ? 'Voz: sí' : 'Voz: no'}
        ancho={0.26}
        alto={0.1}
        size={0.032}
        position={[0, -0.47, 0.006]}
        onClick={() => {
          if (vozActiva) callar()
          alternarVoz()
        }}
      />
      <Boton3D
        texto={musicaActiva ? 'Música: sí' : 'Música: no'}
        ancho={0.26}
        alto={0.1}
        size={0.032}
        position={[0.28, -0.47, 0.006]}
        onClick={alternarMusica}
      />
    </group>
  )
}

const yo = new THREE.Vector3()

export default function ZonaTest() {
  const quiz = useStore((s) => s.quizPendiente)
  const quizIdx = useStore((s) => s.quizIdx)
  const medallas = useStore((s) => s.medallas)
  const sitio = quiz ? getSitio(quiz) : null
  const [cerca, setCerca] = useState(false)
  const [tocado, setTocado] = useState(false)
  const [ganado, setGanado] = useState(null) // sitio recién completado
  const anillo = useRef()
  const panel = useRef()
  const a = rad(AZ_ZONA)
  const centro = useMemo(() => new THREE.Vector3(R_ZONA * Math.sin(a), 0, -R_ZONA * Math.cos(a)), [a])

  // Al ganar la insignia, el panel la muestra unos segundos
  const antes = useRef(quiz)
  useEffect(() => {
    const previo = antes.current
    antes.current = quiz
    if (previo && !quiz && medallas.includes(previo)) {
      setGanado(getSitio(previo))
      const t = setTimeout(() => setGanado(null), 5000)
      return () => clearTimeout(t)
    }
  }, [quiz, medallas])
  useEffect(() => {
    if (!quiz) setTocado(false)
  }, [quiz])

  const abierto = (!!sitio && (cerca || tocado)) || !!ganado

  useFrame((s, dt) => {
    const cam = s.gl.xr.isPresenting ? s.gl.xr.getCamera() : s.camera
    cam.getWorldPosition(yo)
    const d = Math.hypot(yo.x - centro.x, yo.z - centro.z)
    if (!cerca && d < CERCA) setCerca(true)
    else if (cerca && d > LEJOS) setCerca(false)
    // anillo: late mientras hay preguntas pendientes
    if (anillo.current) {
      const m = anillo.current.material
      m.opacity = sitio ? 0.45 + Math.sin(s.clock.elapsedTime * 3) * 0.3 : 0.25
    }
    // el panel se despliega de abajo hacia arriba
    if (panel.current) {
      const obj = abierto ? 1 : 0
      const v = panel.current.scale.y + (obj - panel.current.scale.y) * Math.min(1, dt * 7)
      panel.current.scale.set(1, v, 1)
      panel.current.visible = v > 0.02
    }
  })

  return (
    <group position={centro.toArray()} rotation={[0, -a, 0]}>
      {/* Anillo de luz en el piso */}
      <mesh ref={anillo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[0.62, 0.72, 64]} />
        <meshBasicMaterial color="#e8b84a" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <circleGeometry args={[0.62, 64]} />
        <meshStandardMaterial color="#3a2d22" roughness={0.6} />
      </mesh>
      {/* Pedestal: tocarlo abre el panel */}
      <group
        onClick={(e) => {
          e.stopPropagation()
          if (sitio) setTocado((v) => !v)
        }}
      >
        <mesh position={[0, 0.48, 0]}>
          <cylinderGeometry args={[0.2, 0.26, 0.96, 40]} />
          <meshStandardMaterial color="#e9dfc9" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.98, 0]}>
          <cylinderGeometry args={[0.27, 0.27, 0.05, 40]} />
          <meshStandardMaterial color="#b8913f" metalness={0.5} roughness={0.35} />
        </mesh>
      </group>
      {/* Letrero */}
      <Billboard lockX lockZ position={[0, 2.62, 0]}>
        <Text font={FONT_BOLD} fontSize={0.13} color="#3a2a1c" anchorX="center" anchorY="middle" letterSpacing={0.04}>
          Zona de test
        </Text>
        <Text font={FONT} fontSize={0.055} position={[0, -0.12, 0]} color={sitio ? '#9a6a12' : '#7a6a55'} anchorX="center" anchorY="middle">
          {sitio ? (abierto ? 'Responde aquí' : 'Acércate o toca el pedestal') : 'Vuelve aquí al salir de cada puerta'}
        </Text>
      </Billboard>
      {/* Pasaporte: un atril bajo a la izquierda del pedestal, inclinado como mesa de lectura, para no tapar la galería */}
      <group position={[-1.0, 0.95, 0.2]} rotation={[0, 0.4, 0]}>
        <group rotation={[-0.75, 0, 0]} scale={0.85}>
          <Pasaporte />
        </group>
      </group>
      {/* Panel desplegable */}
      <Billboard lockX lockZ position={[0, 0.98, 0.3]}>
        <group ref={panel} scale={[1, 0, 1]} visible={false}>
          <group position={[0, ALTO_P / 2, 0]}>
            {ganado ? <PanelGanado sitio={ganado} /> : sitio ? <PanelPregunta sitio={sitio} quizIdx={quizIdx} abierto={abierto} /> : null}
          </group>
        </group>
      </Billboard>
    </group>
  )
}
