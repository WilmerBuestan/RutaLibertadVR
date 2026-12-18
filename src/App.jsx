import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { XR, createXRStore, useXR } from '@react-three/xr'
import { useStore } from './store.js'
import Museo from './components/Museo.jsx'
import Salon, { SALON } from './components/Salon.jsx'
import Cuadros from './components/Cuadros.jsx'
import { PLAZA, alturaPisoPlaza } from './plaza.js'
import { LLEGADA_PLAZA } from './sala.js'
import { LUZ } from './ambiente.js'
import Panorama from './components/Panorama.jsx'
import Fade from './components/Fade.jsx'
import Jugador from './components/Jugador.jsx'
import { Cuerpo, ControlConMano } from './components/CuerpoJugador.jsx'
import { getSitio } from './data/sitios.js'
import { OBSTACULOS_MUSEO } from './components/SalaMobiliario.jsx'
import { callar, precargar } from './voz.js'
import { clavesDe, todasLasLocuciones } from './data/locuciones.js'
import { ALTURA_CAMARA } from './escala.js'

// En las gafas, cada control se ve como tu mano con la manga del uniforme (CuerpoJugador.jsx)
const xrStore = createXRStore({ foveation: 0, controller: ControlConMano })
const SIN_OBSTACULOS = []
// En el museo se camina por el edificio y la plaza, hasta las veredas de las casas (plaza de x -40 a 40, z -30 a 50)
// ?fps: contador de cuadros por segundo (para medir en las gafas)
const FPS = new URLSearchParams(location.search).has('fps')
const CUERPO_EN_PANTALLA = new URLSearchParams(location.search).has('cuerpo')

function Escena() {
  const escena = useStore((s) => s.escena)
  const enVR = useXR((s) => s.session != null)
  // Hasta dónde puede caminar: en el museo, la plaza (PLAZA); el piso del escenario mide 4,2 m.
  // En una foto sin escenario se camina muy poco (1 m) para que la foto no se deforme (PisoSuave en Panorama.jsx).
  // Audios: primero los de esta escena; después, sin apuro, todos los demás
  useEffect(() => {
    precargar(clavesDe(escena))
    const t = setTimeout(() => precargar([...clavesDe(escena), ...todasLasLocuciones().map((l) => l.clave)]), 8000)
    return () => clearTimeout(t)
  }, [escena])
  // Al abrir la app: en la plaza, frente al museo; al volver de una puerta, en la rotonda
  const afuera = useStore((s) => s.afuera)
  const radio = escena === 'museo' || escena === 'salon' ? 99 : getSitio(escena)?.escenario ? 3.6 : 1.0
  return (
    <>
      {escena === 'museo' ? (
        <Museo />
      ) : escena === 'salon' ? (
        <Suspense fallback={null}>
          <Salon />
        </Suspense>
      ) : (
        <Panorama key={escena} sitioId={escena} />
      )}
      {FPS && <Cuadros />}
      <Fade />
      {/* Tu cuerpo de soldado patriota: en las gafas siempre; en el computador con ?cuerpo, para probarlo */}
      {(enVR || CUERPO_EN_PANTALLA) && <Cuerpo />}
      <Jugador
        radio={radio}
        caja={escena === 'museo' ? PLAZA : escena === 'salon' ? SALON.caja : null}
        escena={escena}
        obstaculos={escena === 'museo' ? OBSTACULOS_MUSEO : escena === 'salon' ? SALON.obstaculos : SIN_OBSTACULOS}
        alturaPiso={escena === 'museo' ? alturaPisoPlaza : null}
        inicio={escena === 'museo' && afuera ? LLEGADA_PLAZA : null}
      />
      {!enVR && (
        <OrbitControls makeDefault enableZoom={false} enablePan={false} rotateSpeed={-0.35} target={[0, ALTURA_CAMARA, -0.01]} />
      )}
    </>
  )
}

export default function App() {
  const [vrOk, setVrOk] = useState(null)
  const escena = useStore((s) => s.escena)
  const vozActiva = useStore((s) => s.vozActiva)
  const alternarVoz = useStore((s) => s.alternarVoz)
  const musicaActiva = useStore((s) => s.musicaActiva)
  const alternarMusica = useStore((s) => s.alternarMusica)

  useEffect(() => {
    if (navigator.xr?.isSessionSupported) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then(setVrOk)
        .catch(() => setVrOk(false))
    } else {
      setVrOk(false)
    }
  }, [])

  return (
    <>
      {/* fov 55: en la pantalla del computador las personas y puertas se ven de su tamaño (con 70 se veían chicas).
          En las gafas no influye: el visor usa su propio campo de visión y la escala real. */}
      <Canvas camera={{ position: [0, ALTURA_CAMARA, 0.01], fov: 55, near: 0.05, far: 1200 }} dpr={[1, 2]}>
        {/* el museo tiene un afuera: cielo claro */}
        <color attach="background" args={[escena === 'museo' ? LUZ.bruma : '#0b130f']} />
        {/* bruma: las montañas y las casas lejanas se ven azuladas, como en Quito */}
        {escena === 'museo' && <fog attach="fog" args={[LUZ.bruma, 90, 420]} />}
        <XR store={xrStore}>
          <Suspense fallback={null}>
            <Escena />
          </Suspense>
        </XR>
      </Canvas>

      <div
        style={{
          position: 'fixed',
          left: 16,
          top: 16,
          right: 16,
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          pointerEvents: 'none',
          color: '#F4F0E6',
          fontSize: 14,
        }}
      >
        <button
          disabled={!vrOk}
          onClick={() => xrStore.enterVR()}
          style={{
            pointerEvents: 'auto',
            padding: '10px 18px',
            borderRadius: 8,
            border: 'none',
            background: vrOk ? '#E8B84A' : '#555',
            color: '#16241D',
            fontWeight: 700,
            cursor: vrOk ? 'pointer' : 'not-allowed',
          }}
        >
          {vrOk ? 'Entrar en VR' : 'VR no disponible'}
        </button>
        <button
          onClick={() => {
            if (vozActiva) callar()
            alternarVoz()
          }}
          style={{
            pointerEvents: 'auto',
            padding: '10px 14px',
            borderRadius: 8,
            border: 'none',
            background: '#2f5a45',
            color: '#F4F0E6',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {vozActiva ? 'Voz: sí' : 'Voz: no'}
        </button>
        <button
          onClick={alternarMusica}
          style={{
            pointerEvents: 'auto',
            padding: '10px 14px',
            borderRadius: 8,
            border: 'none',
            background: '#2f5a45',
            color: '#F4F0E6',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {musicaActiva ? 'Música: sí' : 'Música: no'}
        </button>
        <span style={{ textShadow: '0 1px 3px #000' }}>
          {escena === 'museo'
            ? 'Arrastra para mirar. W A S D para caminar. Haz clic en una puerta o en un cuadro.'
            : 'Arrastra para mirar. W A S D para caminar. Toca los puntos amarillos.'}
        </span>
      </div>
    </>
  )
}
