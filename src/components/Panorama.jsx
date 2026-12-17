import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Billboard, Text } from '@react-three/drei'
import { useStore } from '../store.js'
import { getSitio, posicionHotspot, hotspotsDeSala, FRASES, GUIA, HORIZONTE_CILINDRICA } from '../data/sitios.js'
import { loc } from '../data/locuciones.js'
import { alternar, callar, detener, hablar, hablarSolo } from '../voz.js'
import { FONT, FONT_BOLD } from '../fonts.js'
import Boton3D from './Boton3D.jsx'
import BotonPlay from './BotonPlay.jsx'
import Escenario from './Escenario.jsx'
import { MarcoCuadro } from './Cuadro.jsx'
import { usePisoMadera } from './pisoMadera.js'
import { Anfitrion } from './Anfitrion.jsx'
import { Panel } from './ui3d.jsx'
import { ALTURA_CAMARA } from '../escala.js'

const aVector = (az, el, r) => {
  const a = THREE.MathUtils.degToRad(az)
  const e = THREE.MathUtils.degToRad(el)
  return [r * Math.sin(a) * Math.cos(e), ALTURA_CAMARA + r * Math.sin(e), -r * Math.cos(a) * Math.cos(e)]
}

// Imagen provisional cuando todavía no hay foto 360° en public/panoramas/
function texturaProvisional(sitio) {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 1024
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 0, 1024)
  grad.addColorStop(0, '#0d1b2a')
  grad.addColorStop(0.5, sitio.color)
  grad.addColorStop(0.5, '#1c2a22')
  grad.addColorStop(1, '#0b130f')
  g.fillStyle = grad
  g.fillRect(0, 0, 2048, 1024)
  g.strokeStyle = 'rgba(255,255,255,0.15)'
  g.lineWidth = 2
  for (let x = 0; x <= 2048; x += 128) {
    g.beginPath()
    g.moveTo(x, 0)
    g.lineTo(x, 1024)
    g.stroke()
  }
  for (let y = 0; y <= 1024; y += 128) {
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(2048, y)
    g.stroke()
  }
  g.fillStyle = '#F4F0E6'
  g.textAlign = 'center'
  g.font = 'bold 64px sans-serif'
  // El centro de la imagen equirectangular queda al frente (az 0).
  for (const x of [1024, 0, 2048, 512, 1536]) {
    g.fillText(sitio.nombre, x, 440)
    g.font = '36px sans-serif'
    g.fillText('FOTO 360° PENDIENTE', x, 500)
    g.font = 'bold 64px sans-serif'
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Fondo para una panorámica del celular, que no llega al cielo ni al piso: la misma foto estirada hacia
// arriba y hacia abajo (y en espejo a los lados si no da la vuelta), muy desenfocada. Así no hay huecos negros.
function fondoDifuso(img, grados, alturaRel, horizonte = 0.5) {
  const W = 1024
  const H = 512
  const capa = document.createElement('canvas')
  capa.width = W
  capa.height = H
  const g = capa.getContext('2d')
  const pw = (W * grados) / 360
  const x0 = (W - pw) / 2
  // Alto angular de la foto en el cilindro: ±atan(alto/2 / radio)
  // Ángulo del borde de arriba y del de abajo de la foto (el horizonte está a `horizonte` desde arriba)
  const yTop = H * (0.5 - Math.atan(alturaRel * horizonte) / Math.PI)
  const yBot = H * (0.5 + Math.atan(alturaRel * (1 - horizonte)) / Math.PI)
  const iw = img.width
  const ih = img.height
  const banda = Math.max(2, Math.round(ih * 0.02))
  const columna = (x, espejo) => {
    g.save()
    g.translate(x + (espejo ? pw : 0), 0)
    g.scale(espejo ? -1 : 1, 1)
    g.drawImage(img, 0, 0, iw, banda, 0, 0, pw, yTop) // cielo / techo
    g.drawImage(img, 0, 0, iw, ih, 0, yTop, pw, yBot - yTop)
    g.drawImage(img, 0, ih - banda, iw, banda, 0, yBot, pw, H - yBot) // piso
    g.restore()
  }
  columna(x0, false)
  columna(x0 - pw, true)
  columna(x0 + pw, true)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const f = c.getContext('2d')
  f.filter = 'blur(10px) brightness(0.6)'
  f.drawImage(capa, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Carga la foto de la escena. `cilindrica` = panorámica del celular (no equirectangular).
const GRADOS = 360
function useTextura(sitio, archivo, cilindrica, horizonte) {
  const [estado, setEstado] = useState({ tex: null, real: false, fondo: null })
  useEffect(() => {
    let vivo = true
    let cargada = null
    let fondo = null
    const url = `${import.meta.env.BASE_URL}panoramas/${archivo}`
    // Mientras baja la foto nueva no se ve la anterior: pantalla en negro con "Cargando…"
    setEstado({ tex: null, real: false, fondo: null })
    useStore.setState({ cargando: true })
    new THREE.TextureLoader().load(
      url,
      (t) => {
        if (!vivo) return t.dispose()
        t.colorSpace = THREE.SRGBColorSpace
        if (cilindrica) {
          t.anisotropy = 4
          const { width, height } = t.image
          fondo = fondoDifuso(t.image, GRADOS, 2 * Math.PI * (height / width), horizonte)
          // Si hay una versión completada con IA (scripts/completar-360.py), el techo y el piso salen de ahí en vez
          // del relleno borroso. La foto real sigue encima, igual.
          new THREE.TextureLoader().load(url.replace(/\.jpg$/, '-completa.jpg'), (c) => {
            if (!vivo) return c.dispose()
            c.colorSpace = THREE.SRGBColorSpace
            fondo?.dispose()
            fondo = c
            setEstado((e) => (e.tex === t ? { ...e, fondo: c, completa: true } : e))
          })
        } else {
          // Si el horizonte de la foto no está a media altura, se corre para que quede al nivel de los ojos
          t.offset.y = 0.5 - (sitio.horizonte ?? 0.5)
        }
        cargada = t
        setEstado({ tex: t, real: true, fondo })
        useStore.setState({ cargando: false })
      },
      undefined,
      () => {
        if (!vivo) return
        cargada = texturaProvisional(sitio)
        setEstado({ tex: cargada, real: false, fondo: null })
        useStore.setState({ cargando: false })
      },
    )
    return () => {
      vivo = false
      cargada?.dispose()
      fondo?.dispose()
      useStore.setState({ cargando: false })
    }
  }, [sitio, archivo, cilindrica, horizonte])
  return estado
}

// Panorámica de 360° del celular (proyección cilíndrica, unos 90° de alto): se pega por dentro de un cilindro
// centrado en los ojos. Así no se deforma; con un radio grande, caminar por el piso casi no se nota.
const RADIO_CILINDRO = 20

// Bordes de arriba y abajo difuminados, para que la foto se funda con el fondo (alphaMap usa el canal verde)
function bordeSuave() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  const v = g.createLinearGradient(0, 0, 0, 256)
  v.addColorStop(0, '#000')
  v.addColorStop(0.06, '#fff')
  v.addColorStop(0.94, '#fff')
  v.addColorStop(1, '#000')
  g.fillStyle = v
  g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

function FotoCilindrica({ tex, grados = GRADOS, horizonte = 0.5 }) {
  const borde = useMemo(() => bordeSuave(), [])
  useEffect(() => () => borde.dispose(), [borde])
  const geo = useMemo(() => {
    const L = THREE.MathUtils.degToRad(grados)
    const { width, height } = tex.image
    const alto = RADIO_CILINDRO * L * (height / width)
    const g = new THREE.CylinderGeometry(RADIO_CILINDRO, RADIO_CILINDRO, alto, 128, 1, true, Math.PI - L / 2, L)
    g.scale(-1, 1, 1) // vista por dentro, sin espejo
    return g
  }, [tex, grados])
  useEffect(() => () => geo.dispose(), [geo])
  // El horizonte de la foto queda a la altura de los ojos (1,6 m)
  const alto = geo.parameters.height
  return (
    <mesh geometry={geo} position={[0, ALTURA_CAMARA + alto * (horizonte - 0.5), 0]}>
      <meshBasicMaterial
        map={tex}
        alphaMap={borde}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  )
}

function Hotspot({ sitio, sala, lista, h, i }) {
  const abrirInfo = useStore((s) => s.abrirInfo)
  const visitado = useStore((s) => s.visitados.includes(h.id))
  const [hover, setHover] = useState(false)
  const { az, el } = posicionHotspot(lista, i, sala)
  const pos = aVector(az, el, 6)
  return (
    <group position={pos}>
      <Billboard>
        <mesh
          onClick={(e) => {
            e.stopPropagation()
            abrirInfo(sitio.id, h.id)
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHover(true)
          }}
          onPointerOut={() => setHover(false)}
        >
          <circleGeometry args={[hover ? 0.3 : 0.25, 32]} />
          <meshBasicMaterial color={visitado ? '#6FBF8E' : '#E8B84A'} />
        </mesh>
        <Text
          font={FONT_BOLD}
          fontSize={visitado ? 0.2 : 0.28}
          position={[0, 0, 0.01]}
          color="#16241D"
          anchorX="center"
          anchorY="middle"
        >
          {visitado ? 'ok' : 'i'}
        </Text>
      </Billboard>
    </group>
  )
}

// Busca un punto informativo, un cuadro o un avatar por id y le calcula posición
function itemInfo(sitio, sala, lista, id) {
  const hi = lista.findIndex((x) => x.id === id)
  if (hi >= 0) {
    const { az, el } = posicionHotspot(lista, hi, sala)
    return { ...lista[hi], az, el, r: 4.2 }
  }
  const e = sitio.escenario?.items?.find((x) => x.id === id)
  return e ? { ...e, el: 6, r: 3.8 } : null
}

function PanelInfo({ sitio, sala, lista }) {
  const info = useStore((s) => s.info)
  const cerrar = useStore((s) => s.cerrarInfo)
  const h = itemInfo(sitio, sala, lista, info?.hotspotId)
  // Al tocar el punto se abre y se lee (si lo tocaste, lo quieres oír). Al cerrar el panel se calla
  useEffect(() => {
    if (!h) return
    hablar(loc.item(h))
    return () => detener(loc.item(h))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info?.hotspotId])
  if (!h) return null
  const pos = aVector(h.az, h.el, h.r)
  return (
    <group position={pos} scale={0.8}>
      <Billboard>
        <Panel ancho={3.2} alto={2.3} radio={0.14} opacidad={0.85} position={[0, 0, -0.01]} />
        <Text
          renderOrder={2}
          font={FONT_BOLD}
          fontSize={0.17}
          maxWidth={2.9}
          position={[-1.45, 0.95, 0]}
          anchorX="left"
          anchorY="top"
          color="#E8B84A"
        >
          {h.titulo}
        </Text>
        <Text
          renderOrder={2}
          font={FONT}
          fontSize={0.125}
          maxWidth={2.9}
          lineHeight={1.3}
          position={[-1.45, 0.45, 0]}
          anchorX="left"
          anchorY="top"
          color="#F4F0E6"
        >
          {h.texto}
        </Text>
        <BotonPlay locuciones={loc.item(h)} alto={0.25} position={[-0.6, -0.95, 0.01]} />
        <Boton3D
          texto="Cerrar"
          ancho={1.0}
          alto={0.24}
          size={0.08}
          color="#7a3b3b"
          colorHover="#a85555"
          position={[0.6, -0.95, 0.01]}
          onClick={() => {
            callar()
            cerrar()
          }}
        />
      </Billboard>
    </group>
  )
}

function Narracion({ sitio }) {
  const idx = useStore((s) => s.narracionIdx)
  const siguiente = useStore((s) => s.siguienteNarracion)
  const cerrar = useStore((s) => s.cerrarNarracion)
  const info = useStore((s) => s.info)
  const lineas = [FRASES.entrada, ...sitio.narracion]
  const i = Math.min(idx, lineas.length - 1)
  const visible = idx >= 0 && !info
  // Lo que se oye con "Escuchar": al llegar, el relator anuncia el lugar y sigue el guía. Luego, una línea por "Siguiente".
  const voces = i <= 0 ? [loc.llegada(sitio), loc.entrada(sitio)] : loc.narracion(sitio, i - 1)
  // Si narra el guía, habla solo, una vez por línea (no la repite al cerrar un punto). Sucre espera al botón.
  const dicha = useRef(-1)
  useEffect(() => {
    if (!visible) return
    if (!sitio.narrador && dicha.current !== i) {
      dicha.current = i
      hablarSolo(voces)
    }
    return () => detener(voces)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, visible])
  if (!visible) return null
  const texto = lineas[i]
  const ultima = idx >= lineas.length - 1
  return (
    <group position={aVector(0, -8, 2.9)} scale={0.72}>
      <Billboard>
        <Panel ancho={3.0} alto={1.05} radio={0.12} opacidad={0.8} position={[0, 0, -0.01]} />
        <Text
          renderOrder={2}
          font={FONT_BOLD}
          fontSize={0.09}
          position={[-1.38, 0.43, 0]}
          anchorX="left"
          anchorY="top"
          color="#E8B84A"
        >
          {`${sitio.narrador?.nombre ?? GUIA}  ·  ${idx + 1}/${lineas.length}`}
        </Text>
        <Text
          renderOrder={2}
          font={FONT}
          fontSize={0.125}
          maxWidth={2.76}
          lineHeight={1.3}
          position={[-1.38, 0.28, 0]}
          anchorX="left"
          anchorY="top"
          color="#F4F0E6"
        >
          {texto}
        </Text>
        <BotonPlay locuciones={voces} alto={0.2} position={[-0.95, -0.4, 0.01]} />
        <Boton3D
          texto={ultima ? 'Entendido' : 'Siguiente'}
          ancho={0.9}
          alto={0.2}
          size={0.075}
          position={[0.95, -0.4, 0.01]}
          onClick={() => {
            if (ultima) {
              callar()
              cerrar()
            } else siguiente(lineas.length)
          }}
        />
        {!ultima && (
          <Boton3D
            texto="Saltar"
            ancho={0.7}
            alto={0.2}
            size={0.075}
            color="#5a4a30"
            colorHover="#8a7348"
            position={[0.2, -0.4, 0.01]}
            onClick={() => {
              callar()
              cerrar()
            }}
          />
        )}
      </Billboard>
    </group>
  )
}

// Piso pequeño bajo el visitante. Debajo de unos -45° la foto ya no tiene nada (solo el fondo difuminado),
// así que el piso tapa solo eso: un disco de piedra que se desvanece hacia el borde, casi imperceptible.
// Hasta dónde se puede caminar: RADIO_PASEO en App.jsx (poco, para que la foto no se deforme).
export const RADIO_PISO = 2.2
function texturaPiedra() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  const tonos = ['#8d8478', '#958c80', '#857c70', '#9a9184']
  for (let y = 0; y < 8; y++)
    for (let x = -1; x < 8; x++) {
      g.fillStyle = tonos[(((x * 3 + y * 5) % 4) + 4) % 4]
      g.fillRect(x * 64 + (y % 2) * 32, y * 64, 64, 64)
      g.strokeStyle = 'rgba(40,32,24,0.3)'
      g.lineWidth = 2
      g.strokeRect(x * 64 + (y % 2) * 32, y * 64, 64, 64)
    }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 2)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
// Transparencia radial: opaco en el centro y nada en el borde
function bordeRadial() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  r.addColorStop(0, '#fff')
  r.addColorStop(0.45, '#bbb')
  r.addColorStop(1, '#000')
  g.fillStyle = r
  g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}
function PisoSuave() {
  const piedra = useMemo(() => texturaPiedra(), [])
  const alfa = useMemo(() => bordeRadial(), [])
  useEffect(
    () => () => {
      piedra.dispose()
      alfa.dispose()
    },
    [piedra, alfa],
  )
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <circleGeometry args={[RADIO_PISO, 64]} />
      <meshStandardMaterial
        map={piedra}
        alphaMap={alfa}
        transparent
        opacity={0.4}
        depthWrite={false}
        roughness={0.9}
      />
    </mesh>
  )
}

// Fotos del celular: abajo de la foto queda un hueco (solo el fondo estirado, puras líneas). Ahí, y solo ahí,
// va un piso de madera que se funde con el borde de la foto, y un cordón de museo que marca el límite.
// rHueco: radio donde termina la foto en el piso; rFin: donde la foto ya es opaca (encima de su degradado).
function alfaHueco(fraccion) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  r.addColorStop(0, '#fff')
  r.addColorStop(Math.min(0.98, fraccion), '#fff')
  r.addColorStop(1, '#000')
  g.fillStyle = r
  g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}
function PisoMadera({ rHueco, rFin }) {
  const madera = usePisoMadera(rFin * 2)
  const alfa = useMemo(() => alfaHueco(rHueco / rFin), [rHueco, rFin])
  useEffect(() => () => alfa.dispose(), [alfa])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[rFin, 96]} />
      <meshStandardMaterial {...madera} alphaMap={alfa} transparent depthWrite={false} normalScale={[0.6, 0.6]} />
    </mesh>
  )
}

// Cordón de museo: postes dorados con cuerda de terciopelo rojo
export const RADIO_CORDON = 1.5
const POSTES = 10
const ORO_POSTE = { color: '#c9a24a', metalness: 0.35, roughness: 0.35 }
function Cordon() {
  const cuerdas = useMemo(() => {
    const lista = []
    for (let i = 0; i < POSTES; i++) {
      const a0 = (i / POSTES) * Math.PI * 2
      const a1 = ((i + 1) / POSTES) * Math.PI * 2
      const p0 = new THREE.Vector3(RADIO_CORDON * Math.sin(a0), 0.86, -RADIO_CORDON * Math.cos(a0))
      const p1 = new THREE.Vector3(RADIO_CORDON * Math.sin(a1), 0.86, -RADIO_CORDON * Math.cos(a1))
      const medio = p0.clone().add(p1).multiplyScalar(0.5)
      medio.y -= 0.2 // la cuerda cuelga
      lista.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, medio, p1), 16, 0.016, 6, false))
    }
    return lista
  }, [])
  useEffect(() => () => cuerdas.forEach((g) => g.dispose()), [cuerdas])
  return (
    <group>
      {Array.from({ length: POSTES }, (_, i) => {
        const a = (i / POSTES) * Math.PI * 2
        return (
          <group key={i} position={[RADIO_CORDON * Math.sin(a), 0, -RADIO_CORDON * Math.cos(a)]}>
            <mesh position={[0, 0.015, 0]}>
              <cylinderGeometry args={[0.1, 0.11, 0.03, 20]} />
              <meshStandardMaterial {...ORO_POSTE} />
            </mesh>
            <mesh position={[0, 0.45, 0]}>
              <cylinderGeometry args={[0.02, 0.024, 0.9, 12]} />
              <meshStandardMaterial {...ORO_POSTE} />
            </mesh>
            <mesh position={[0, 0.92, 0]}>
              <sphereGeometry args={[0.038, 14, 10]} />
              <meshStandardMaterial {...ORO_POSTE} />
            </mesh>
          </group>
        )
      })}
      {cuerdas.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#8a1c24" roughness={0.95} />
        </mesh>
      ))}
    </group>
  )
}


// Cuadrito con foto para ir a otro lugar: una sala del recorrido, el patio o el museo. Todas las salidas
// usan el mismo: chico, con la foto del destino y su nombre encima. La foto sale de public/cuadros/.
function CuadroSalida({ archivo, etiqueta, onClick, escala = 0.5, ...props }) {
  const [hover, setHover] = useState(false)
  return (
    <group {...props}>
      <group
        scale={hover ? escala * 1.12 : escala}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
        }}
        onPointerOut={() => setHover(false)}
      >
        <MarcoCuadro archivo={archivo} titulo={etiqueta} alto={0.5} placa={false} lampara={false} hover={hover} onClick={onClick} />
      </group>
      {/* Nombre encima, legible (la placa dorada quedaba muy chica) */}
      <Text
        font={FONT_BOLD}
        fontSize={(hover ? 0.05 : 0.042) * (escala / 0.5)}
        position={[0, 0.25 * (escala / 0.5), 0]}
        color="#F4F0E6"
        outlineWidth={0.004}
        outlineColor="#000"
        anchorX="center"
        anchorY="bottom"
      >
        {etiqueta}
      </Text>
    </group>
  )
}

// Cuadros para entrar a otra sala del recorrido. Van detrás del visitante, chicos y bajos para no tapar la foto.
const RADIO_SALAS = 1.9
function PuertaSala({ sitio, sala, az, etiqueta }) {
  const irSala = useStore((s) => s.irSala)
  const a = THREE.MathUtils.degToRad(az)
  return (
    <group position={[RADIO_SALAS * Math.sin(a), 1.0, -RADIO_SALAS * Math.cos(a)]} rotation={[0, -a, 0]}>
      <CuadroSalida
        archivo={`${sitio.id}-${sala.id}.jpg`}
        etiqueta={etiqueta ?? sala.nombre}
        rotation={[-0.35, 0, 0]}
        onClick={() => irSala(sala.id)}
      />
    </group>
  )
}

// Salidas de abajo, al frente: cuadritos con foto, inclinados hacia arriba para verlos al bajar la mirada
// Van por dentro del cordón (RADIO_CORDON), para que las cuerdas no las crucen.
function Salida({ az, ...props }) {
  const a = THREE.MathUtils.degToRad(az)
  return (
    <group position={[1.12 * Math.sin(a), 0.5, -1.12 * Math.cos(a)]} rotation={[0, -a, 0]}>
      <CuadroSalida escala={0.42} rotation={[-0.6, 0, 0]} {...props} />
    </group>
  )
}

export default function Panorama({ sitioId }) {
  const sitio = getSitio(sitioId)
  const ir = useStore((s) => s.ir)
  const irSala = useStore((s) => s.irSala)
  const salaId = useStore((s) => s.sala)
  const visitados = useStore((s) => s.visitados)
  const rec = sitio.recorrido
  const sala = rec ? (rec.salas.find((x) => x.id === salaId) ?? rec.salas[0]) : null
  const enInicio = !rec || sala.id === rec.inicio
  const archivo = sala ? sala.foto : sitio.panorama
  const horizonte = sala?.cilindrica ? (sala.horizonte ?? HORIZONTE_CILINDRICA) : 0.5
  const { tex, real, fondo, completa } = useTextura(sitio, archivo, !!sala?.cilindrica, horizonte)
  const lista = hotspotsDeSala(sitio, sala?.id)
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(40, 64, 40)
    g.scale(-1, 1, 1)
    return g
  }, [])
  const hechos = sitio.hotspots.filter((h) => visitados.includes(h.id)).length

  // Las fotos de las otras salas se bajan mientras ves esta, para que al cambiar de sala aparezcan enseguida
  useEffect(() => {
    if (!real || !rec) return
    const fotos = rec.salas.filter((x) => x.foto !== archivo).map((x) => new Image())
    rec.salas.filter((x) => x.foto !== archivo).forEach((x, i) => (fotos[i].src = `${import.meta.env.BASE_URL}panoramas/${x.foto}`))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [real, sitio.id])

  // Al cambiar de sala (o salir) se calla lo que se oía; si la nueva la cuenta el guía, habla solo
  useEffect(() => {
    if (sala?.intro && sala.narrador?.voz === 'guia') hablarSolo(loc.sala(sitio, sala))
    return () => callar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sala?.id])

  const otras = rec ? rec.salas.filter((x) => x.id !== rec.inicio) : []
  const cilindrica = real && !!sala?.cilindrica
  // Dónde termina la foto en el piso (ver PisoMadera)
  const hueco = useMemo(() => {
    if (!cilindrica || !tex?.image) return null
    const alto = 2 * Math.PI * RADIO_CILINDRO * (tex.image.height / tex.image.width)
    const abajo = alto * (1 - horizonte)
    return { r: (ALTURA_CAMARA * RADIO_CILINDRO) / abajo, rFin: (ALTURA_CAMARA * RADIO_CILINDRO) / (abajo - alto * 0.06) }
  }, [cilindrica, tex, horizonte])

  return (
    <group>
      {/* Luz para los marcos de las salas (el escenario del mirador trae la suya) */}
      {!sitio.escenario && (
        <>
          <ambientLight intensity={1.2} />
          <directionalLight position={[0, 4, 3]} intensity={1.0} color="#ffe2b8" />
        </>
      )}
      {tex && cilindrica && (
        <>
          <mesh geometry={geo} position={[0, ALTURA_CAMARA, 0]}>
            <meshBasicMaterial map={fondo} toneMapped={false} />
          </mesh>
          <FotoCilindrica tex={tex} horizonte={horizonte} />
        </>
      )}
      {tex && !cilindrica && (
        <mesh geometry={geo} position={[0, ALTURA_CAMARA, 0]}>
          <meshBasicMaterial map={tex} />
        </mesh>
      )}

      {/* Cabecera */}
      <group position={aVector(0, 28, 5)}>
        <Billboard>
          <Text
            font={FONT_BOLD}
            fontSize={0.28}
            color="#F4F0E6"
            outlineWidth={0.012}
            outlineColor="#000"
            anchorX="center"
          >
            {sala && !enInicio ? sala.nombre : sitio.nombre}
          </Text>
          <Text
            font={FONT}
            fontSize={0.14}
            position={[0, -0.38, 0]}
            color="#E8B84A"
            outlineWidth={0.008}
            outlineColor="#000"
            anchorX="center"
          >
            {`${sala && !enInicio ? sitio.nombre : sitio.lugar}  ·  Puntos vistos: ${hechos}/${sitio.hotspots.length}`}
            {real ? '' : '  ·  (foto provisional)'}
          </Text>
          {rec && enInicio && (
            <Text
              font={FONT}
              fontSize={0.12}
              position={[0, -0.66, 0]}
              color="#F4F0E6"
              outlineWidth={0.008}
              outlineColor="#000"
              anchorX="center"
            >
              Date la vuelta: detrás de ti están las demás salas
            </Text>
          )}
        </Billboard>
      </group>

      {sitio.escenario ? (
        <Escenario sitio={sitio} />
      ) : hueco ? (
        <>
          {/* con la foto completada con IA, el piso ya está en la foto */}
          {!completa && <PisoMadera rHueco={hueco.r} rFin={hueco.rFin} />}
          <Cordon />
        </>
      ) : (
        <PisoSuave />
      )}

      {lista.map((h, i) => (
        <Hotspot key={h.id} sitio={sitio} sala={sala} lista={lista} h={h} i={i} />
      ))}
      <PanelInfo sitio={sitio} sala={sala} lista={lista} />
      <Narracion sitio={sitio} />

      {/* En su casa, Sucre nos acompaña: en cada sala aparece de pie, camina hacia ti y te saluda. En la sala de
          su retrato es Calderón quien aparece (sala.narrador). Al tocarlo, o con el botón de abajo, cuenta la sala. */}
      {sala?.intro && (
        <group position={[-0.5, 0.62, -1.0]} rotation={[0, 0.46, 0]}>
          <BotonPlay locuciones={loc.sala(sitio, sala)} alto={0.1} texto="Escuchar la sala" largo={5.6} rotation={[-0.6, 0, 0]} />
        </group>
      )}
      {sitio.narrador?.voz === 'sucre' && sala && (
        <Anfitrion
          key={sala.id}
          estilo={sala.narrador?.estilo ?? 'sucre'}
          voz={sala.narrador?.voz ?? 'sucre'}
          saludar={sala.id === rec.inicio || !!sala.narrador}
          onClick={() => alternar(loc.sala(sitio, sala))}
        />
      )}

      {/* Salas del recorrido: desde el inicio, cuadros para entrar a cada una; desde una sala, uno para volver */}
      {rec &&
        enInicio &&
        otras.map((x, i) => (
          <PuertaSala key={x.id} sitio={sitio} sala={x} az={180 + (i - (otras.length - 1) / 2) * 19} />
        ))}
      {rec && !enInicio && (
        <PuertaSala sitio={sitio} sala={rec.salas.find((x) => x.id === rec.inicio)} az={180} etiqueta={rec.volver} />
      )}

      {/* Salidas al frente y abajo: volver al museo (la misma puerta por la que entraste) y, desde una sala,
          volver al inicio del recorrido */}
      <Salida az={rec && !enInicio ? 17 : 0} archivo="museo-sala.jpg" etiqueta="Volver al museo" onClick={() => ir('museo')} />
      {rec && !enInicio && (
        <Salida az={-17} archivo={`${sitio.id}-${rec.inicio}.jpg`} etiqueta={rec.volver} onClick={() => irSala(rec.inicio)} />
      )}
    </group>
  )
}
