import { useEffect, useMemo } from 'react'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { LUZ, SOL } from '../ambiente.js'

// Edificio del museo: materiales coloniales, fachada de piedra, tejados y luz horneada.
// Modelo y luz: scripts/edificio-museo.py → public/modelos/edificio.glb + edificio-luz.png (ver docs/EDIFICIO.md).
// La luz ya viene calculada en la imagen (sol, cielo, linterna y lámparas, con sombras y rebotes): el edificio usa
// MeshBasicMaterial, que no calcula luces, y así las gafas solo pintan. Las luces de abajo son para los personajes.
const BASE = import.meta.env.BASE_URL
const RUTA = `${BASE}modelos/edificio.glb`
const RUTA_LUZ = `${BASE}modelos/edificio-luz.png`
const TEX = (n) => `${BASE}texturas/museo/${n}-color.jpg`

// Textura de cada material del modelo y cuántos metros mide una baldosa de la textura (la UV del modelo va en metros)
const TEXTURAS = {
  cal: TEX('cal'),
  fachada: TEX('fachada'),
  barro: TEX('barro'),
  viga: TEX('viga'),
  empedrado: TEX('empedrado'),
  piedra: TEX('piedra'),
  tejas: TEX('tejas'),
  madera: `${BASE}texturas/piso-madera-color.jpg`,
  'salon-pared': TEX('salon-pared'),
  'salon-piso': TEX('salon-piso'),
}
const MATERIALES = {
  cal: { tex: 'cal', metros: 2.5 },
  cupula: { tex: 'cal', metros: 2.5, color: '#fffaf0' },
  almagre: { tex: 'cal', metros: 2.5, color: '#b2513c' }, // zócalo rojo colonial: la cal teñida
  sillar: { tex: 'fachada', metros: 2.2 },
  barro: { tex: 'barro', metros: 1.6 },
  madera: { tex: 'madera', metros: 1.9 },
  viga: { tex: 'viga', metros: 2 },
  hierro: { color: '#2a2622' },
  empedrado: { tex: 'empedrado', metros: 2.4, sinLuz: true, color: '#d8d2c8' },
  cielo: { color: '#cfe6ff', sinLuz: true },
  piedra: { tex: 'piedra', metros: 3 },
  tejas: { tex: 'tejas', metros: 2.2 },
  planta: { color: '#5e8a3c' },
  flor: { color: '#d8434f' },
  // Galerías al estilo del Salón de época: la textura de pared va del piso al techo (4,8 m), sin repetirse en alto
  'salon-pared': { tex: 'salon-pared', metros: 2.93, metrosV: 4.8 },
  'salon-piso': { tex: 'salon-piso', metros: 2.6, metrosV: 2.3 },
  'salon-techo': { tex: 'cal', metros: 2.5, color: '#f6f3ec' },
}
// La imagen de luz se guardó a la mitad; MeshBasic divide la luz entre π: 2π la deja como la calculó Blender
const INTENSIDAD_LUZ = 2 * Math.PI

export default function Edificio() {
  const { scene } = useGLTF(RUTA)
  const luz = useTexture(RUTA_LUZ)
  const texturas = useTexture(TEXTURAS)
  const modelo = useMemo(() => {
    luz.channel = 1 // segunda capa de UV del modelo
    luz.flipY = false // como las texturas del .glb
    luz.colorSpace = THREE.SRGBColorSpace
    luz.needsUpdate = true
    const hechos = {}
    const material = (nombre) => {
      if (hechos[nombre]) return hechos[nombre]
      const d = MATERIALES[nombre] ?? { color: '#888' }
      const m = new THREE.MeshBasicMaterial({ name: nombre, color: d.color ?? '#fff' })
      if (d.tex) {
        const t = texturas[d.tex].clone() // cada material con su repetición; la imagen se comparte
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.repeat.set(1 / d.metros, 1 / (d.metrosV ?? d.metros))
        if (d.metrosV) {
          // la UV del .glb va con v = 1 - altura: con flipY falso, la fila de arriba de la imagen queda en el techo
          t.flipY = false
          t.offset.y = 1 - 1 / d.metrosV
        }
        t.anisotropy = 8
        t.colorSpace = THREE.SRGBColorSpace
        t.needsUpdate = true
        m.map = t
      }
      if (!d.sinLuz) {
        m.lightMap = luz
        m.lightMapIntensity = INTENSIDAD_LUZ
      }
      if (nombre === 'cielo') m.toneMapped = false
      return (hechos[nombre] = m)
    }
    const c = scene.clone()
    c.traverse((o) => {
      if (!o.isMesh) return
      // el suelo de la plaza lo pone la calle (calle.glb), con los jardines y el monumento
      if (o.material.name === 'empedrado') o.visible = false
      o.material = material(o.material.name)
    })
    return { c, hechos }
  }, [scene, luz, texturas])
  useEffect(
    () => () =>
      Object.values(modelo.hechos).forEach((m) => {
        m.map?.dispose()
        m.dispose()
      }),
    [modelo],
  )
  return (
    <group>
      {/* solo para los personajes: el edificio ya trae su luz */}
      {/* la misma hora que la luz horneada (src/data/ambiente.json) */}
      <hemisphereLight args={LUZ.hemisferio} />
      <directionalLight position={SOL(50)} intensity={LUZ.intensidadSol} color={LUZ.luzSol} />
      <primitive object={modelo.c} position={[0, 0, DZ]} />
    </group>
  )
}

useGLTF.preload(RUTA)
useTexture.preload([RUTA_LUZ, ...Object.values(TEXTURAS)])
