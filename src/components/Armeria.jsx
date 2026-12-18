import { Suspense, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { planta, DZ } from '../edificio.js'
import datos from '../data/armeria.json'

// Armería (ala este del museo). Primero, la sala de armas: escaneo «The Armoury» del museo Hallwyl (CC BY), con
// armaduras, fusiles, pistolas, sables y espadas, puesto en el ala por scripts/sala-armas.py. Por su puerta del fondo se
// pasa a la sala de la espada de Bolívar y el cráneo de Sucre (SalaMobiliario.jsx). El escaneo ya trae su luz, así que
// se dibuja sin luces, como el salón de época. Aquí van también la portada de madera que llena el arco de la rotonda y
// el tabique que tapa el revés del escaneo.
const BASE = import.meta.env.BASE_URL
const RUTA = `${BASE}modelos/sala-armas.glb`
const { armeria: AR } = planta
const { puerta: P, fondo: F, escalera: E } = datos
const CUERPO = 0.25
const MURO = F.x + 0.15 // el tabique
const FIN = E.x1 + 0.32 // detrás de la escalera del escaneo, el tabique va más atrás
const ESQ = E.z1 + 0.1
const ZOCALO = 1.2 // alto de la franja roja, como en el resto del museo

export const OBSTACULOS_ARMERIA = (() => {
  const o = datos.obstaculos.map(([x, z]) => ({ x, z: z + DZ, r: datos.paso * 0.5 + 0.2 }))
  const muro = (ax, az, bx, bz, r = 0.1 + CUERPO) => o.push({ ax, az: az + DZ, bx, bz: bz + DZ, r })
  for (const x of [P.x, P.x + 0.25]) {
    muro(x, AR.z0, x, P.z0 - 0.08)
    muro(x, P.z1 + 0.08, x, AR.z1)
  }
  muro(MURO, ESQ, MURO, F.z0 - 0.08)
  muro(MURO, F.z1 + 0.08, MURO, AR.z1)
  muro(MURO, ESQ, FIN, ESQ)
  muro(FIN, AR.z0, FIN, ESQ)
  return o
})()

// En la planta (x, z): ¿está dentro de la sala de armas? ¿puede verla?
const dentro = (x, z) => x > P.x + 0.4 && x < F.x - 0.2 && Math.abs(z) < 5
const aLaVista = (x, z) => x > -8 && x < AR.x1 && Math.abs(z) < 8
const ojo = new THREE.Vector3()
const enPlanta = (camera) => {
  camera.getWorldPosition(ojo)
  return [ojo.x, ojo.z - DZ]
}

// Lo de la calle y la plaza: se esconde mientras el visitante está en la sala de armas, que no tiene vista afuera
export function Afuera({ children }) {
  const g = useRef()
  useFrame(({ camera }) => {
    if (g.current) g.current.visible = !dentro(...enPlanta(camera))
  })
  return <group ref={g}>{children}</group>
}

function Escaneo() {
  const { scene } = useGLTF(RUTA)
  const g = useRef()
  useMemo(() => {
    scene.traverse((o) => {
      if (!o.isMesh || o.material.isMeshBasicMaterial) return
      const { map } = o.material
      map.anisotropy = 4
      o.material = new THREE.MeshBasicMaterial({ map, toneMapped: false }) // solo el lado de adentro
      o.raycast = () => null
    })
  }, [scene])
  useFrame(({ camera }) => {
    if (g.current) g.current.visible = aLaVista(...enPlanta(camera))
  })
  return (
    <group ref={g} position={[0, 0, DZ]}>
      <primitive object={scene} />
    </group>
  )
}

// Cajas de x0 a x1, y0 a y1, z0 a z1 (planta)
function Caja({ de: [x0, y0, z0], a: [x1, y1, z1], material }) {
  return (
    <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} material={material} raycast={() => null}>
      <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
    </mesh>
  )
}

function Carpinteria() {
  const [viga, cal] = useTexture([`${BASE}texturas/museo/viga-color.jpg`, `${BASE}texturas/museo/cal-color.jpg`])
  const m = useMemo(() => {
    const hacer = (t, color, u, v) => {
      const map = t.clone()
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      map.repeat.set(u, v)
      map.colorSpace = THREE.SRGBColorSpace
      map.needsUpdate = true
      return new THREE.MeshBasicMaterial({ map, color })
    }
    return {
      panel: hacer(viga, '#d99a68', 0.4, 1.2),
      marco: hacer(viga, '#9a6038', 0.12, 1.2),
      pared: hacer(cal, '#b9a68c', 1.2, 1.6),
      zocalo: hacer(cal, '#8f1d12', 1.2, 0.4),
    }
  }, [viga, cal])
  const ALTO = planta.altoSala
  const x = P.x - 0.1 // cara de la portada hacia la rotonda
  const j = 0.42 // fondo de las jambas
  return (
    <group position={[0, 0, DZ]}>
      {/* portada: llena el arco, menos la puerta */}
      <Caja de={[x, 0, -1.75]} a={[x + 0.06, 3.9, P.z0]} material={m.panel} />
      <Caja de={[x, 0, P.z1]} a={[x + 0.06, 3.9, 1.75]} material={m.panel} />
      <Caja de={[x, P.alto, P.z0]} a={[x + 0.06, 3.9, P.z1]} material={m.panel} />
      {/* jambas y dintel */}
      <Caja de={[x - 0.05, 0, P.z0 - 0.14]} a={[x + j, P.alto, P.z0 + 0.02]} material={m.marco} />
      <Caja de={[x - 0.05, 0, P.z1 - 0.02]} a={[x + j, P.alto, P.z1 + 0.14]} material={m.marco} />
      <Caja de={[x - 0.05, P.alto - 0.02, P.z0 - 0.14]} a={[x + j, P.alto + 0.16, P.z1 + 0.14]} material={m.marco} />
      <Caja de={[x - 0.12, P.alto + 0.16, P.z0 - 0.24]} a={[x + 0.06, P.alto + 0.26, P.z1 + 0.24]} material={m.marco} />
      {/* tabique hacia la sala de la espada, con su puerta */}
      <Caja de={[MURO - 0.06, 0, ESQ]} a={[MURO + 0.06, ALTO, F.z0]} material={m.pared} />
      <Caja de={[MURO - 0.06, 0, F.z1]} a={[MURO + 0.06, ALTO, AR.z1]} material={m.pared} />
      <Caja de={[MURO - 0.06, F.alto, F.z0]} a={[MURO + 0.06, ALTO, F.z1]} material={m.pared} />
      <Caja de={[MURO - 0.06, 0, ESQ - 0.06]} a={[FIN + 0.06, ALTO, ESQ + 0.06]} material={m.pared} />
      <Caja de={[FIN - 0.06, 0, AR.z0]} a={[FIN + 0.06, ALTO, ESQ]} material={m.pared} />
      <Caja de={[MURO, 0, ESQ]} a={[MURO + 0.08, ZOCALO, F.z0 - 0.1]} material={m.zocalo} />
      <Caja de={[MURO, 0, F.z1 + 0.1]} a={[MURO + 0.08, ZOCALO, AR.z1]} material={m.zocalo} />
      <Caja de={[MURO, 0, ESQ]} a={[FIN + 0.08, ZOCALO, ESQ + 0.08]} material={m.zocalo} />
      <Caja de={[FIN, 0, AR.z0]} a={[FIN + 0.08, ZOCALO, ESQ + 0.08]} material={m.zocalo} />
      <Caja de={[F.x - 0.36, 0, F.z0 - 0.12]} a={[MURO + 0.11, F.alto, F.z0 + 0.02]} material={m.marco} />
      <Caja de={[F.x - 0.36, 0, F.z1 - 0.02]} a={[MURO + 0.11, F.alto, F.z1 + 0.12]} material={m.marco} />
      <Caja de={[F.x - 0.3, F.alto - 0.02, F.z0 - 0.12]} a={[MURO + 0.11, F.alto + 0.14, F.z1 + 0.12]} material={m.marco} />
    </group>
  )
}

export default function Armeria() {
  return (
    <>
      <Suspense fallback={null}>
        <Carpinteria />
      </Suspense>
      {/* sin preload: pesa 8 MB y no debe demorar la entrada al museo */}
      <Suspense fallback={null}>
        <Escaneo />
      </Suspense>
    </>
  )
}
