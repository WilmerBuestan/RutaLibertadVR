import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { LUZ, SOL } from '../ambiente.js'

// Nubes con volumen en el cielo del atardecer: seis cúmulos retratados de «Fluffy Cloud» (scripts/nubes.py) repartidos en
// una cúpula, detrás de las montañas. La lámina trae la luz del sol (R) y la del cielo (G) ya calculadas; aquí se les
// pone el color de la hora (ambiente.json). Una sola malla: una llamada de dibujo. Detrás quedan las nubes altas y
// finas del cielo (Calle.jsx).
const RUTA = `${import.meta.env.BASE_URL}texturas/nubes.webp`
const R = 620

// [cuántas, altura mínima y máxima en grados, ancho mínimo y máximo en metros]
const CAPAS = [
  [26, 13, 20, 130, 230],
  [20, 22, 34, 190, 300],
  [10, 40, 62, 240, 340],
]

function geometria() {
  let s = 1822
  const azar = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  const pos = []
  const uv = []
  const alto = []
  const ind = []
  const sol = new THREE.Vector3(...SOL(1, LUZ.solCielo)).normalize()
  const n = new THREE.Vector3()
  const lado = new THREE.Vector3()
  const arriba = new THREE.Vector3()
  for (const [cuantas, e0, e1, a0, a1] of CAPAS) {
    for (let i = 0; i < cuantas; i++) {
      const az = ((i + azar() * 0.8) / cuantas) * Math.PI * 2 + e0
      const el = THREE.MathUtils.degToRad(e0 + azar() * (e1 - e0))
      n.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el))
      lado.set(-n.z, 0, n.x).normalize() // a la derecha de quien la mira desde abajo
      arriba.crossVectors(lado, n).normalize()
      const w = a0 + azar() * (a1 - a0)
      const h = w * 0.75 * (0.75 + azar() * 0.3)
      const tipo = Math.floor(azar() * 6)
      const u0 = (tipo % 3) / 3
      const v0 = Math.floor(tipo / 3) / 2
      // el lado con sol de la lámina es el derecho: se voltea si el sol está a la izquierda
      const volteada = lado.dot(sol) < 0
      const k = pos.length / 3
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(...[0, 1, 2].map((c) => n.getComponent(c) * R + (lado.getComponent(c) * x * w + arriba.getComponent(c) * y * h) / 2))
        const f = ((volteada ? -x : x) + 1) / 2
        uv.push(u0 + (0.004 + f * 0.992) / 3, v0 + (0.004 + ((y + 1) / 2) * 0.992) / 2)
        alto.push(Math.sin(el))
      }
      ind.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('alto', new THREE.Float32BufferAttribute(alto, 1))
  g.setIndex(ind)
  return g
}

export default function Nubes() {
  const lamina = useTexture(RUTA)
  const malla = useRef()
  const geo = useMemo(geometria, [])
  const material = useMemo(() => {
    lamina.colorSpace = THREE.NoColorSpace
    lamina.premultiplyAlpha = false
    const color = (c) => ({ value: new THREE.Color(c) })
    const k = LUZ.cielo
    return new THREE.ShaderMaterial({
      uniforms: {
        lamina: { value: lamina },
        luz: color('#ffe0bd'),
        tibia: color(k.nubeLuz),
        sombra: color('#75678f'),
        azul: color('#b9a9c9'),
        horizonte: color(k.horizonte),
        halo: color(k.halo),
        dirSol: { value: new THREE.Vector3(...SOL(1, LUZ.solCielo)).normalize() },
      },
      vertexShader: `
        attribute float alto; varying vec2 vUv; varying float vAlto; varying vec3 vDir;
        void main() {
          vUv = uv; vAlto = alto;
          vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D lamina; uniform vec3 luz, tibia, sombra, azul, horizonte, halo, dirSol;
        varying vec2 vUv; varying float vAlto; varying vec3 vDir;
        void main() {
          vec4 t = texture2D(lamina, vUv);
          if (t.a < 0.01) discard;
          vec3 c = mix(sombra, azul, t.g * 0.8);
          c = mix(c, tibia, smoothstep(0.1, 0.75, t.r) * 0.85);
          c = mix(c, luz, smoothstep(0.6, 1.0, t.r) * 0.8);
          // cerca del sol, los bordes finos se encienden
          float a = pow(max(dot(normalize(vDir), dirSol), 0.0), 5.0);
          c = mix(c, halo * 1.2 + 0.15, a * 0.55 * (1.0 - t.a * 0.6));
          // las más bajas se pierden en la bruma del horizonte
          c = mix(horizonte, c, smoothstep(0.1, 0.42, vAlto) * 0.5 + 0.5);
          gl_FragColor = vec4(c, t.a * 0.95);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    })
  }, [lamina])
  useEffect(
    () => () => {
      geo.dispose()
      material.dispose()
    },
    [geo, material],
  )
  // se mueven despacio, como con viento
  useFrame(({ clock }) => {
    if (malla.current) malla.current.rotation.y = Math.sin(clock.elapsedTime * 0.004) * 0.25
  })
  return <mesh ref={malla} geometry={geo} material={material} renderOrder={-1} frustumCulled={false} raycast={() => null} />
}

useTexture.preload(RUTA)
