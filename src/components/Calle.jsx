import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { Sky, useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { useExiste } from '../existe.js'

// La calle alrededor de la plaza: casas coloniales, una iglesia, veredas y montañas (scripts/calle-museo.py →
// public/modelos/calle.glb), y el cielo.
// Sin luz horneada: MeshLambertMaterial (calcula la luz por vértice, barato en las gafas) con las luces de Edificio.jsx.
const BASE = import.meta.env.BASE_URL
const RUTA = `${BASE}modelos/calle.glb`
const TEX = (n) => `${BASE}texturas/museo/${n}-color.jpg`
const TEXTURAS = { cal: TEX('cal'), piedra: TEX('piedra'), fachada: TEX('fachada'), tejas: TEX('tejas'), viga: TEX('viga'), empedrado: TEX('empedrado') }
const MATERIALES = {
  'casa-blanca': { tex: 'cal', metros: 2.5, color: '#ffffff' },
  'casa-crema': { tex: 'cal', metros: 2.5, color: '#f3e2bd' },
  'casa-ocre': { tex: 'cal', metros: 2.5, color: '#e2b46e' },
  'casa-azul': { tex: 'cal', metros: 2.5, color: '#bcd5ec' },
  piedra: { tex: 'piedra', metros: 3 },
  sillar: { tex: 'fachada', metros: 2.2 },
  tejas: { tex: 'tejas', metros: 2.2 },
  viga: { tex: 'viga', metros: 2 },
  'madera-azul': { tex: 'cal', metros: 2.5, color: '#2f5f9a' }, // madera pintada
  'madera-verde': { tex: 'cal', metros: 2.5, color: '#2f6a4a' },
  hierro: { color: '#222222' },
  vidrio: { color: '#1b2228' },
  planta: { color: '#5e8a3c' },
  flor: { color: '#d8434f' },
  empedrado: { tex: 'empedrado', metros: 2.4, color: '#cfc8bd' },
  monte: { color: '#6d7a58' },
  campo: { color: '#7a8758' },
}

// Cielo: si hay una foto 360° del cielo en public/cielos/cielo.jpg (equirectangular, por ejemplo un HDRI de Poly Haven
// bajado como JPG), se usa de fondo; si no, un cielo de día calculado (sin archivos).
const CIELO_FOTO = `${BASE}cielos/cielo.jpg`
function CieloFoto() {
  const tex = useTexture(CIELO_FOTO)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    tex.mapping = THREE.EquirectangularReflectionMapping
    tex.colorSpace = THREE.SRGBColorSpace
    const antes = scene.background
    scene.background = tex
    return () => {
      scene.background = antes
    }
  }, [tex, scene])
  return null
}
// Sol de la mañana, como el de la luz horneada (scripts/edificio-museo.py)
const SOL = [120, 140, 100]
export function Cielo() {
  const hayFoto = useExiste(CIELO_FOTO)
  if (hayFoto) return <CieloFoto />
  if (hayFoto === null) return null
  return <Sky distance={900} sunPosition={SOL} turbidity={4} rayleigh={2} mieCoefficient={0.004} mieDirectionalG={0.8} />
}

const RELLENO = 0.38

export default function Calle() {
  const { scene } = useGLTF(RUTA)
  const texturas = useTexture(TEXTURAS)
  const modelo = useMemo(() => {
    const hechos = {}
    const material = (nombre) => {
      if (hechos[nombre]) return hechos[nombre]
      const d = MATERIALES[nombre] ?? { color: '#999999' }
      // de los dos lados: los hastiales de las casas son una sola cara
      const m = new THREE.MeshLambertMaterial({ name: nombre, color: d.color ?? '#ffffff', side: THREE.DoubleSide })
      if (d.tex) {
        const t = texturas[d.tex].clone()
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.repeat.set(1 / d.metros, 1 / d.metros)
        t.anisotropy = 4
        t.colorSpace = THREE.SRGBColorSpace
        t.needsUpdate = true
        m.map = t
        m.emissiveMap = t
      }
      // un poco de luz propia: sin esto, las fachadas a la sombra quedaban casi negras
      m.emissive = new THREE.Color(d.color ?? '#ffffff').multiplyScalar(RELLENO)
      return (hechos[nombre] = m)
    }
    const c = scene.clone()
    c.traverse((o) => {
      if (!o.isMesh) return
      o.material = material(o.material.name)
      o.raycast = () => null // nada que tocar: así los clics no recorren miles de caras
    })
    return { c, hechos }
  }, [scene, texturas])
  useEffect(
    () => () =>
      Object.values(modelo.hechos).forEach((m) => {
        m.map?.dispose()
        m.dispose()
      }),
    [modelo],
  )
  return <primitive object={modelo.c} position={[0, 0, DZ]} />
}

useGLTF.preload(RUTA)
