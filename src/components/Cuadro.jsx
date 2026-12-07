import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Text, useGLTF } from '@react-three/drei'
import { FONT, FONT_BOLD } from '../fonts.js'

// Cuadro de museo: marco dorado de varias capas, paspartú, lienzo, placa con el título
// y una lámpara de galería encima (emisiva: no cuesta una luz real, importante en las gafas).
// La imagen se lee de public/cuadros/<archivo>; si falta, muestra un marcador con el nombre.

function placeholder(nombreArchivo, titulo) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 384
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 0, 384)
  grad.addColorStop(0, '#e2d8c0')
  grad.addColorStop(1, '#c9bc9c')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 384)
  g.strokeStyle = '#9b8c6a'
  g.lineWidth = 4
  g.setLineDash([14, 10])
  g.strokeRect(24, 24, 464, 336)
  g.setLineDash([])
  g.fillStyle = '#4a3f2a'
  g.textAlign = 'center'
  g.font = 'bold 34px sans-serif'
  g.fillText(titulo, 256, 160, 440)
  g.font = '24px sans-serif'
  g.fillText('Imagen pendiente', 256, 210)
  g.font = '19px monospace'
  g.fillText(`public/cuadros/${nombreArchivo}`, 256, 250, 440)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function useImagenCuadro(archivo, titulo) {
  const [estado, setEstado] = useState({ tex: null, aspecto: 4 / 3 })
  useEffect(() => {
    let vivo = true
    let cargada = null
    new THREE.TextureLoader().load(
      `${import.meta.env.BASE_URL}cuadros/${archivo}`,
      (t) => {
        if (!vivo) return t.dispose()
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 4
        cargada = t
        const { width, height } = t.image
        setEstado({ tex: t, aspecto: width && height ? width / height : 4 / 3 })
      },
      undefined,
      () => {
        if (!vivo) return
        cargada = placeholder(archivo, titulo)
        setEstado({ tex: cargada, aspecto: 4 / 3 })
      }
    )
    return () => {
      vivo = false
      cargada?.dispose()
    }
  }, [archivo, titulo])
  return estado
}

const ORO = { color: '#b8913f', metalness: 0.55, roughness: 0.38 }
const ORO_OSCURO = { color: '#7d5f24', metalness: 0.5, roughness: 0.5 }

/**
 * Marco con lienzo, centrado en (0,0,0) y mirando a +Z.
 * @param alto  alto del lienzo en metros; el ancho sale de la proporción de la imagen
 * @param placa muestra la placa con el título debajo
 * @param lampara muestra la lámpara de galería encima
 */
export function MarcoCuadro({ archivo, titulo, subtitulo, alto = 0.7, placa = true, lampara = true, hover = false, onClick }) {
  const { tex, aspecto } = useImagenCuadro(archivo, titulo)
  const ancho = alto * Math.min(Math.max(aspecto, 0.6), 2.2)
  const m = 0.075 // grosor del marco
  const p = 0.05 // paspartú
  const W = ancho + 2 * (m + p)
  const H = alto + 2 * (m + p)

  const liston = (w, h, x, y) => (
    <mesh position={[x, y, 0.035]}>
      <boxGeometry args={[w, h, 0.07]} />
      <meshStandardMaterial {...ORO} emissive={hover ? '#5a4210' : '#000'} />
    </mesh>
  )

  return (
    <group
      onClick={(e) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
    >
      {/* Fondo del marco */}
      <mesh position={[0, 0, 0.005]}>
        <boxGeometry args={[W, H, 0.01]} />
        <meshStandardMaterial {...ORO_OSCURO} />
      </mesh>
      {/* Cuatro listones dorados */}
      {liston(W, m, 0, H / 2 - m / 2)}
      {liston(W, m, 0, -H / 2 + m / 2)}
      {liston(m, H - 2 * m, -W / 2 + m / 2, 0)}
      {liston(m, H - 2 * m, W / 2 - m / 2, 0)}
      {/* Filete interior */}
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[ancho + 2 * p + 0.02, alto + 2 * p + 0.02]} />
        <meshStandardMaterial {...ORO_OSCURO} />
      </mesh>
      {/* Paspartú */}
      <mesh position={[0, 0, 0.032]}>
        <planeGeometry args={[ancho + 2 * p, alto + 2 * p]} />
        <meshStandardMaterial color="#efe7d3" roughness={0.9} />
      </mesh>
      {/* Lienzo */}
      {tex && (
        <mesh position={[0, 0, 0.034]}>
          <planeGeometry args={[ancho, alto]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      )}

      {lampara && (
        <group position={[0, H / 2 + 0.08, 0.12]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, Math.min(W * 0.6, 0.7), 12]} />
            <meshStandardMaterial color="#2a2a2a" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.025, 0.01]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, Math.min(W * 0.6, 0.7) - 0.04, 8]} />
            <meshBasicMaterial color="#fff1c9" />
          </mesh>
          <mesh position={[0, -0.04, -0.08]} rotation={[-0.6, 0, 0]}>
            <boxGeometry args={[0.02, 0.02, 0.16]} />
            <meshStandardMaterial color="#2a2a2a" />
          </mesh>
        </group>
      )}

      {placa && (
        <group position={[0, -H / 2 - 0.13, 0.01]}>
          <mesh>
            <boxGeometry args={[Math.max(0.6, Math.min(W, 1.1)), subtitulo ? 0.16 : 0.11, 0.015]} />
            <meshStandardMaterial {...ORO} />
          </mesh>
          <Text font={FONT_BOLD} fontSize={0.04} maxWidth={1.0} position={[0, subtitulo ? 0.025 : 0, 0.01]} color="#2a1f12" anchorX="center" anchorY="middle">
            {titulo}
          </Text>
          {subtitulo && (
            <Text font={FONT} fontSize={0.028} maxWidth={1.0} position={[0, -0.03, 0.01]} color="#3a2d1a" anchorX="center" anchorY="middle">
              {subtitulo}
            </Text>
          )}
        </group>
      )}
    </group>
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Marco tallado de verdad (modelo de Wilmer, scripts/marco-galeria.py): marco, lámpara de galería y placa.
// El marco se estira para que el hueco mida lo que el lienzo, y se gira 90° en los cuadros verticales (retratos);
// la lámpara va siempre arriba y la placa abajo, sin deformarse. Medidas del modelo, en metros:
const RUTA_MARCO = `${import.meta.env.BASE_URL}modelos/marco-galeria.glb`
const MR = {
  ancho: 0.928, // marco por fuera
  alto: 0.689,
  huecoAncho: 0.71, // hueco del lienzo
  huecoAlto: 0.45,
  lienzo: 0.0085, // a qué distancia de la pared va el lienzo (justo delante del fondo del marco)
  lampara: 0.054, // centro de la lámpara sobre el borde de arriba del marco
  placa: 0.097, // centro de la placa bajo el borde de abajo
  placaAncho: 0.382,
  placaFrente: 0.022,
}
const SOLAPE = 0.012 // el lienzo entra un poco bajo el marco, para que no se vea una rendija
const sinRayo = () => null

function useMarcoReal() {
  const { scene } = useGLTF(RUTA_MARCO)
  return useMemo(() => {
    const pieza = (n) => {
      const o = scene.getObjectByName(n).clone()
      o.position.set(0, 0, 0)
      o.traverse((m) => {
        if (!m.isMesh) return
        m.raycast = sinRayo // 30 mil caras: los clics van a un plano invisible
        // el modelo trae brillo doble (KHR_materials_specular ×2) y doble cara: dibujaban un filo blanco en los cantos
        const viejo = m.material
        m.material = new THREE.MeshStandardMaterial({
          map: viejo.map,
          normalMap: viejo.normalMap,
          metalnessMap: viejo.metalnessMap,
          roughnessMap: viejo.roughnessMap,
          metalness: 1,
          roughness: 1,
        })
      })
      return o
    }
    return { marco: pieza('marco'), lampara: pieza('lampara'), placa: pieza('placa') }
  }, [scene])
}

/**
 * Cuadro con el marco tallado. Mismo uso que MarcoCuadro: centrado en (0,0,0), mirando a +Z, la espalda en z = 0.
 * @param alto alto del lienzo en metros; el ancho sale de la proporción de la imagen
 * @param children va a la derecha de la placa (el botón de reproducir)
 */
export function MarcoReal({ archivo, titulo, subtitulo, alto = 0.8, onClick, children }) {
  const { tex, aspecto } = useImagenCuadro(archivo, titulo)
  const { marco, lampara, placa } = useMarcoReal()
  const ancho = alto * Math.min(Math.max(aspecto, 0.6), 2.2)
  const vertical = ancho < alto
  // escala del marco: el hueco (horizontal en el modelo) mide el lienzo; en los verticales, girado 90°
  const [lado, alto2] = vertical ? [alto, ancho] : [ancho, alto]
  const sx = (lado + SOLAPE) / MR.huecoAncho
  const sy = (alto2 + SOLAPE) / MR.huecoAlto
  const W = vertical ? MR.alto * sy : MR.ancho * sx // marco por fuera, ya en la pared
  const H = vertical ? MR.ancho * sx : MR.alto * sy
  const k = THREE.MathUtils.clamp(W / MR.ancho, 1, 1.7) // lámpara y placa: tamaño según el ancho, sin deformar
  const kp = 1.5
  return (
    <group
      onClick={(e) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
    >
      <primitive object={marco} rotation={[0, 0, vertical ? Math.PI / 2 : 0]} scale={[sx, sy, Math.min(sx, sy)]} />
      {tex && (
        <mesh position={[0, 0, MR.lienzo * Math.min(sx, sy)]}>
          <planeGeometry args={[ancho + SOLAPE, alto + SOLAPE]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      )}
      {/* Para los clics: un plano invisible del tamaño del marco */}
      <mesh position={[0, 0, 0.04]} visible={false}>
        <planeGeometry args={[W, H]} />
      </mesh>
      <primitive object={lampara} position={[0, H / 2 + MR.lampara * k, 0]} scale={k} />
      <group position={[0, -H / 2 - MR.placa * kp, 0]}>
        <primitive object={placa} scale={kp} />
        <Text font={FONT_BOLD} fontSize={0.036} maxWidth={MR.placaAncho * kp - 0.06} position={[0, subtitulo ? 0.022 : 0, MR.placaFrente * kp + 0.003]} color="#ecd9a0" anchorX="center" anchorY="middle" textAlign="center">
          {titulo}
        </Text>
        {subtitulo && (
          <Text font={FONT} fontSize={0.025} maxWidth={MR.placaAncho * kp - 0.06} position={[0, -0.03, MR.placaFrente * kp + 0.003]} color="#d6c79c" anchorX="center" anchorY="middle" textAlign="center">
            {subtitulo}
          </Text>
        )}
        <group position={[(MR.placaAncho * kp) / 2 + 0.11, 0, 0.04]}>{children}</group>
      </group>
    </group>
  )
}

useGLTF.preload(RUTA_MARCO)
