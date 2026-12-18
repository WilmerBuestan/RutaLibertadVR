import { Suspense, useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Text, useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS } from '../plaza.js'
import { FONT_BOLD } from '../fonts.js'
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

// Nubes: un ruido suave que se repite sin costura, calculado una sola vez al cargar (sin archivos). El shader del cielo
// solo lee esta imagen dos veces por píxel: calcular el ruido en cada cuadro sería caro en las gafas.
function texturaNubes(n = 256) {
  let semilla = 1809
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646
  const suma = new Float32Array(n * n)
  for (let celdas = 4, peso = 0.5; celdas <= 64; celdas *= 2, peso *= 0.5) {
    const red = Float32Array.from({ length: celdas * celdas }, azar)
    const suave = (t) => t * t * (3 - 2 * t)
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const u = (x / n) * celdas
        const v = (y / n) * celdas
        const [i, j] = [Math.floor(u), Math.floor(v)]
        const [a, b] = [suave(u - i), suave(v - j)]
        const en = (p, q) => red[(q % celdas) * celdas + (p % celdas)]
        const arriba = en(i, j) * (1 - a) + en(i + 1, j) * a
        const abajo = en(i, j + 1) * (1 - a) + en(i + 1, j + 1) * a
        suma[y * n + x] += peso * (arriba * (1 - b) + abajo * b)
      }
    }
  }
  const datos = new Uint8Array(n * n * 4)
  suma.forEach((s, i) => datos.fill(Math.min(255, s * 255), i * 4, i * 4 + 4))
  const t = new THREE.DataTexture(datos, n, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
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
uniform sampler2D nubes; uniform float tiempo; uniform vec3 nubeLuz; uniform vec3 nubeSombra;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 c = mix(horizonte, medio, smoothstep(0.0, 0.18, h));
  c = mix(c, cenit, smoothstep(0.15, 0.7, h));
  float a = max(dot(d, dirSol), 0.0);
  c = mix(c, halo, pow(a, 6.0) * 0.55 * (1.0 - smoothstep(0.0, 0.5, h)));
  c += sol * smoothstep(0.9993, 0.9997, a) + sol * pow(a, 400.0) * 0.6;
  // nubes en una capa plana a lo alto: se juntan hacia el horizonte y se encienden del lado del sol
  vec2 p = d.xz / (h + 0.22) * 0.26;
  float n = texture2D(nubes, p + tiempo * vec2(0.0011, 0.0004)).r * 0.7
          + texture2D(nubes, p * 2.7 - tiempo * vec2(0.0007, 0.0013)).r * 0.3;
  float densa = smoothstep(0.50, 0.68, n);
  vec3 nube = mix(nubeSombra, nubeLuz, clamp(0.25 + 0.6 * pow(a, 2.0) + 0.45 * (1.0 - densa), 0.0, 1.0));
  c = mix(c, nube, densa * 0.85 * smoothstep(0.02, 0.16, h));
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
        nubes: { value: texturaNubes() },
        tiempo: { value: 0 },
        nubeLuz: { value: color(k.nubeLuz) },
        nubeSombra: { value: color(k.nubeSombra) },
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
  useEffect(
    () => () => {
      material.uniforms.nubes.value.dispose()
      material.dispose()
    },
    [material]
  )
  useFrame((s) => {
    material.uniforms.tiempo.value = s.clock.elapsedTime // las nubes se mueven despacio
  })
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
  return (
    <>
      <primitive object={modelo.c} position={[0, 0, DZ]} />
      <PlacaAmazonas />
      <Suspense fallback={null}>
        <VirgenPanecillo />
      </Suspense>
    </>
  )
}

// La placa clásica de la esquina de la Catedral con la calle Venezuela: «Es gloria de Quito el descubrimiento del
// río Amazonas» (letras de la placa de piedra, sin tilde, como en el original). Debajo, la otra placa de la pared.
function PlacaAmazonas() {
  const p = PLAZA_DATOS.placa_amazonas
  return (
    <group position={[p.x, p.h, p.z - 0.04 + DZ]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[3.5, 1.85, 0.08]} />
        <meshLambertMaterial color="#8f8574" emissive="#8f8574" emissiveIntensity={RELLENO} />
      </mesh>
      <mesh position={[0, 0, 0.015]}>
        <planeGeometry args={[3.25, 1.6]} />
        <meshLambertMaterial color="#c9bea8" emissive="#c9bea8" emissiveIntensity={RELLENO} />
      </mesh>
      <Text font={FONT_BOLD} fontSize={0.36} lineHeight={1.12} letterSpacing={0.04} textAlign="center" position={[0, 0, 0.02]} color="#3b342b" anchorX="center" anchorY="middle">
        {'ES GLORIA DE QUITO\nEL DESCUBRIMIENTO\nDEL RIO AMAZONAS'}
      </Text>
      <mesh position={[0, -2.05, -0.03]}>
        <boxGeometry args={[2.6, 1.4, 0.06]} />
        <meshLambertMaterial color="#9c9382" emissive="#9c9382" emissiveIntensity={RELLENO} />
      </mesh>
    </group>
  )
}

// La Virgen del Panecillo en la cima de la loma (escaneo de Jose Burbano, CC BY; bajado de 2 millones a 17 mil caras
// con gltf-transform). El modelo mide unos 23 m: se escala a 13 m para que se vea desde la calle. Mira a la plaza.
const RUTA_VIRGEN = `${BASE}modelos/virgen-panecillo.glb`
const ALTO_VIRGEN = 13
function VirgenPanecillo() {
  const { scene } = useGLTF(RUTA_VIRGEN)
  const p = PLAZA_DATOS.panecillo
  const e = ALTO_VIRGEN / 22.9
  return (
    <group position={[p.x, p.cima - 1, p.z + DZ]} rotation={[0, -Math.PI / 2, 0]} scale={e}>
      <primitive object={scene} position={[34.43, -1951.14, 9.9]} />
    </group>
  )
}

useGLTF.preload(RUTA)
