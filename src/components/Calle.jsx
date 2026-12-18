import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { useExiste } from '../existe.js'
import { LUZ, SOL } from '../ambiente.js'

// La Plaza Grande alrededor del museo: el Palacio de Carondelet al frente, la Catedral al este, el Palacio Arzobispal
// al oeste, los jardines del Monumento a la Independencia (Monumento.jsx) en el centro, casas coloniales, una iglesia y montañas (scripts/calle-museo.py → public/modelos/calle.glb),
// y el cielo del atardecer (src/data/ambiente.json).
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
  marmol: { tex: 'cal', metros: 3, color: '#f4efe6' },
  bronce: { color: '#5a4a2e' },
  cesped: { color: '#4f7f34' },
  seto: { color: '#2f5a26' },
  tronco: { color: '#5a4330' },
  hoja: { color: '#3d6b2c' },
  luz: { color: '#ffe2a0', propia: true }, // faroles encendidos
  'bandera-amarillo': { color: '#f2c200' },
  'bandera-azul': { color: '#1f3f9a' },
  'bandera-rojo': { color: '#d0202a' },
  'tejas-gris': { tex: 'tejas', metros: 2.2, color: '#8fb0c4' }, // techo de la Catedral
  'piedra-oscura': { tex: 'piedra', metros: 3, color: '#a8b0b4' }, // andesita de la portada y el atrio
  'cupula-verde': { tex: 'ajedrez', metros: 0.7 }, // azulejos verdes y amarillos de las cúpulas
  sombra: { color: '#6e675e' }, // adentro de los portales y la galería del Palacio Arzobispal
  lona: { color: '#2f6a4a' }, // sombrillas de los cafés
  calzada: { tex: 'empedrado', metros: 1.8, color: '#8d8a86' }, // adoquín de andesita de las calles
  losa: { tex: 'piedra', metros: 2.5, color: '#c4c0b8' }, // losas grises de la plaza
}

// Azulejo de las cúpulas: un tablero verde y amarillo de 2×2 píxeles, hecho aquí (sin archivo)
function texturaAjedrez() {
  const verde = [70, 110, 60, 255]
  const amarillo = [196, 190, 110, 255]
  const datos = new Uint8Array([...verde, ...amarillo, ...amarillo, ...verde])
  const t = new THREE.DataTexture(datos, 2, 2)
  t.magFilter = THREE.NearestFilter
  t.needsUpdate = true
  return t
}

// Cielo: si hay una foto 360° del cielo en public/cielos/cielo.jpg (equirectangular, por ejemplo un HDRI de Poly Haven
// bajado como JPG), se usa de fondo; si no, un cielo calculado con el sol de ambiente.json (sin archivos).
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
export function Cielo() {
  const hayFoto = useExiste(CIELO_FOTO)
  if (hayFoto) return <CieloFoto />
  if (hayFoto === null) return null
  return <CieloAtardecer />
}

// Cielo pintado con un degradado (cenit → horizonte) y el sol con su halo: una esfera con un shader pequeño, sin
// archivos y barato en las gafas. Los colores salen de ambiente.json (app.cielo).
const SOMBREADO_V = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // siempre al fondo
}`
const SOMBREADO_F = `
uniform vec3 cenit; uniform vec3 medio; uniform vec3 horizonte; uniform vec3 sol; uniform vec3 halo; uniform vec3 dirSol;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 c = mix(horizonte, medio, smoothstep(0.0, 0.18, h));
  c = mix(c, cenit, smoothstep(0.15, 0.7, h));
  float a = max(dot(d, dirSol), 0.0);
  c = mix(c, halo, pow(a, 6.0) * 0.55 * (1.0 - smoothstep(0.0, 0.5, h)));
  c += sol * smoothstep(0.9993, 0.9997, a) + sol * pow(a, 400.0) * 0.6;
  if (d.y < 0.0) c = mix(horizonte, horizonte * 0.8, smoothstep(0.0, -0.2, d.y));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`
function CieloAtardecer() {
  const material = useMemo(() => {
    const k = LUZ.cielo
    const color = (h) => new THREE.Color(h)
    return new THREE.ShaderMaterial({
      uniforms: {
        cenit: { value: color(k.cenit) },
        medio: { value: color(k.medio) },
        horizonte: { value: color(k.horizonte) },
        sol: { value: color(k.sol) },
        halo: { value: color(k.halo) },
        dirSol: { value: new THREE.Vector3(...SOL(1, LUZ.solCielo)).normalize() },
      },
      vertexShader: SOMBREADO_V,
      fragmentShader: SOMBREADO_F,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
  }, [])
  useEffect(() => () => material.dispose(), [material])
  // 500 m de radio y dibujado al fondo (xyww): el visitante nunca se acerca a su borde
  return (
    <mesh material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[500, 32, 16]} />
    </mesh>
  )
}

const RELLENO = LUZ.relleno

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
        const t = d.tex === 'ajedrez' ? texturaAjedrez() : texturas[d.tex].clone()
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.repeat.set(1 / d.metros, 1 / d.metros)
        t.anisotropy = 4
        t.colorSpace = THREE.SRGBColorSpace
        t.needsUpdate = true
        m.map = t
        m.emissiveMap = t
      }
      // un poco de luz propia: sin esto, las fachadas a la sombra quedaban casi negras
      m.emissive = new THREE.Color(d.color ?? '#ffffff').multiplyScalar(d.propia ? 1 : RELLENO)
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
