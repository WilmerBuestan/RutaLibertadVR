import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS } from '../plaza.js'
import { LUZ } from '../ambiente.js'
import { preparar } from '../mate.js'

// Las dos fuentes de la Plaza Grande, del lado del palacio, cada una en un claro del jardín (su lugar lo escribe
// scripts/calle-museo.py en plaza.json). La piedra es de «fountain water simulation» (UJJWAL CHAUHAN, CC BY), aligerada
// con scripts/fuente.py. El agua se hace aquí: tres espejos con ondas y gotas que caen, movidas por la tarjeta
// gráfica (dos llamadas de dibujo por fuente).
const RUTA = `${import.meta.env.BASE_URL}modelos/fuente.glb`
// medidas del modelo, en metros: radio y alto del agua en cada taza, de abajo a arriba
const TAZAS = [
  [1.94, 0.27],
  [1.07, 1.22],
  [0.71, 1.66],
]
const PUNTA = 2.5 // de donde sale el chorro
const G = 9.8

const tiempo = { value: 0 } // el mismo reloj para las dos fuentes

// Discos de agua, uno por taza, en una sola malla
function geometriaAgua() {
  const pos = []
  const borde = [] // 0 en el centro, 1 en el borde
  const lados = 40
  for (const [r, y] of TAZAS)
    for (let i = 0; i < lados; i++) {
      const a = (i / lados) * Math.PI * 2
      const b = ((i + 1) / lados) * Math.PI * 2
      pos.push(0, y, 0, Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(b) * r, y, Math.cos(b) * r)
      borde.push(0, 1, 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('borde', new THREE.Float32BufferAttribute(borde, 1))
  return g
}

// Gotas: cada una sale de un punto con una velocidad, cae y vuelve a empezar
function geometriaGotas() {
  let semilla = 1809
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646
  const pos = []
  const vel = []
  const dato = [] // duración, desfase, tamaño
  const gota = (a, r, y, vr, vy, hasta, tam) => {
    const dura = (vy + Math.sqrt(vy * vy + 2 * G * (y - hasta))) / G
    pos.push(Math.sin(a) * r, y, Math.cos(a) * r)
    vel.push(Math.sin(a) * vr, vy, Math.cos(a) * vr)
    dato.push(dura, azar() * dura, tam)
  }
  // chorro de la punta, que se abre y cae en la taza de en medio
  for (let i = 0; i < 260; i++) gota(((i % 14) / 14) * Math.PI * 2 + azar() * 0.07, 0.03, PUNTA, 0.78 + azar() * 0.12, 3.0 + azar() * 0.3, TAZAS[1][1], 0.03)
  // hilos que rebosan de las dos tazas de arriba
  for (const [t, hilos, n] of [[2, 22, 340], [1, 34, 760]]) {
    const [r, y] = TAZAS[t]
    for (let i = 0; i < n; i++) gota(((i % hilos) / hilos) * Math.PI * 2 + azar() * 0.04, r + 0.05, y, 0.22 + azar() * 0.08, 0.2, TAZAS[t - 1][1], 0.026)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('vel', new THREE.Float32BufferAttribute(vel, 3))
  g.setAttribute('dato', new THREE.Float32BufferAttribute(dato, 3))
  return g
}

const FIN = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>`

const materialAgua = () =>
  new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      tiempo,
      fondo: { value: new THREE.Color('#2f5a66') },
      cielo: { value: new THREE.Color(LUZ.cielo.medio) },
      brillo: { value: new THREE.Color(LUZ.cielo.sol) },
    },
    vertexShader: `
      attribute float borde;
      varying vec2 p; varying float b; varying vec3 ojo;
      #include <fog_pars_vertex>
      void main() {
        p = position.xz + position.y * 3.0; b = borde;
        vec4 w = modelMatrix * vec4(position, 1.0);
        ojo = cameraPosition - w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float tiempo; uniform vec3 fondo, cielo, brillo;
      varying vec2 p; varying float b; varying vec3 ojo;
      #include <fog_pars_fragment>
      void main() {
        // ondas: pendiente de varias olas cruzadas, más fuertes donde cae el agua
        vec2 q = p * 7.0;
        vec2 n = vec2(cos(q.x * 1.3 + q.y * 0.7 + tiempo * 2.6) + cos(q.x * 2.9 - q.y * 1.7 - tiempo * 3.4) * 0.6,
                      cos(q.y * 1.6 - q.x * 0.5 + tiempo * 2.2) + cos(q.y * 3.1 + q.x * 2.1 + tiempo * 3.9) * 0.6);
        vec3 nor = normalize(vec3(n.x * 0.12, 1.0, n.y * 0.12));
        vec3 v = normalize(ojo);
        float f = 0.12 + 0.75 * pow(1.0 - max(dot(nor, v), 0.0), 3.0);
        vec3 c = mix(fondo, cielo, f);
        // destellos finos y desparejos: crestas de olas que no se repiten juntas
        float cresta = sin(q.x * 2.3 + n.y * 1.9 + tiempo * 1.7) * sin(q.y * 1.9 - n.x * 2.3 - tiempo * 1.3) * sin((q.x - q.y) * 0.83 + tiempo);
        c += brillo * smoothstep(0.55, 0.95, cresta) * 0.22;
        c = mix(c, vec3(0.8, 0.85, 0.88), smoothstep(0.93, 1.0, b) * 0.35); // espuma del borde
        gl_FragColor = vec4(c, 1.0);
        ${FIN}
      }`,
  })

const materialGotas = () =>
  new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tiempo, alto: { value: 800 } },
    vertexShader: `
      attribute vec3 vel, dato; uniform float tiempo, alto; varying float vida;
      #include <fog_pars_vertex>
      void main() {
        float t = mod(tiempo + dato.y, dato.x);
        vida = t / dato.x;
        vec3 q = position + vel * t - vec3(0.0, ${(G / 2).toFixed(2)} * t * t, 0.0);
        vec4 mvPosition = modelViewMatrix * vec4(q, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        // tamaño real en metros, también en las gafas (cada ojo con su proyección)
        gl_PointSize = max(1.5, dato.z * 2.2 * projectionMatrix[1][1] * alto * 0.5 / -mvPosition.z);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying float vida;
      #include <fog_pars_fragment>
      void main() {
        vec2 c = (gl_PointCoord - 0.5) * vec2(3.6, 2.0); // alargada hacia abajo
        float a = 1.0 - dot(c, c);
        if (a <= 0.0) discard;
        gl_FragColor = vec4(0.82, 0.86, 0.92, a * 0.6 * smoothstep(0.0, 0.06, vida));
        ${FIN}
      }`,
  })

export default function Fuentes() {
  const { scene } = useGLTF(RUTA)
  const { piedras, agua, gotas, mAgua, mGotas } = useMemo(
    () => ({
      piedras: PLAZA_DATOS.fuentes.map(() => preparar(scene.clone(true), 1.2)),
      agua: geometriaAgua(),
      gotas: geometriaGotas(),
      mAgua: materialAgua(),
      mGotas: materialGotas(),
    }),
    [scene],
  )
  useEffect(() => () => [agua, gotas, mAgua, mGotas].forEach((x) => x.dispose()), [agua, gotas, mAgua, mGotas])
  useFrame(({ gl, clock }) => {
    tiempo.value = clock.elapsedTime % 3600
    const capa = gl.xr.isPresenting ? gl.xr.getBaseLayer() : null
    mGotas.uniforms.alto.value = capa?.framebufferHeight ?? capa?.textureHeight ?? gl.domElement.height
  })
  return PLAZA_DATOS.fuentes.map(([x, z], i) => (
    <group key={i} position={[x, PLAZA_DATOS.piso, z + DZ]}>
      <primitive object={piedras[i]} />
      <mesh geometry={agua} material={mAgua} raycast={() => null} />
      {/* las gotas se mueven en el shader: la caja de recorte no las sigue */}
      <points geometry={gotas} material={mGotas} raycast={() => null} frustumCulled={false} />
    </group>
  ))
}

useGLTF.preload(RUTA)
