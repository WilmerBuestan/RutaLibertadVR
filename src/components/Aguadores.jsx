import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS, AGUADORES } from '../plaza.js'
import { preparar } from '../mate.js'
import { useAnimado, cambiar, modelo } from './Animado.js'

// Los aguadores de las dos pilas de la Plaza Grande: unos sacan agua y llenan el barril, otros esperan con su pondo o su
// balde y otros se la llevan a la espalda por la plaza y regresan. El modelo (scripts/aguadores.py) trae un esqueleto con
// todas las prendas y cargas: aquí se elige cuáles se ven en cada persona (2 o 3 llamadas de dibujo cada una).
const PISO = PLAZA_DATOS.piso
const AVANCE = 1.538 / 1.033 // m/s de la animación de caminar a ritmo normal
const VELOCIDAD = 0.95 // cargados, van despacio
const ESPERA = 9 // segundos que se quedan junto a la pila antes de volver a salir

// Telas: color de fondo y franjas [desde, hasta, color] a lo ancho (0 a 1; se repiten en espejo). Las teje un lienzo aquí
const TELAS = {
  azul: ['#2b3a66', [[0.15, 0.17, '#8d86a6'], [0.18, 0.21, '#5b5680'], [0.22, 0.235, '#a79fb5'], [0.25, 0.27, '#5b5680']]],
  morado: ['#4a3a63', [[0.06, 0.1, '#8b7fa8'], [0.14, 0.16, '#d8d0c4'], [0.2, 0.26, '#2f2a52'], [0.32, 0.34, '#d8d0c4'], [0.4, 0.45, '#8b7fa8']]],
  rojo: ['#7a2c28', [[0.12, 0.15, '#2a2233'], [0.17, 0.185, '#d9b46a'], [0.2, 0.23, '#2a2233']]],
  rosado: ['#a8566a', [[0.03, 0.05, '#d9a0a8'], [0.08, 0.09, '#d9a0a8']]],
  vino: ['#5a3350', [[0.03, 0.06, '#9a7a92'], [0.1, 0.11, '#9a7a92']]],
}
const tejidas = new Map()
export function tela(nombre) {
  if (tejidas.has(nombre)) return tejidas.get(nombre)
  const [fondo, franjas] = TELAS[nombre]
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = fondo
  g.fillRect(0, 0, 256, 256)
  for (const [a, b, color] of franjas) {
    g.fillStyle = color
    g.fillRect(a * 256, 0, (b - a) * 256, 256)
    g.fillRect((1 - b) * 256, 0, (b - a) * 256, 256)
  }
  // trama de la lana: hilos un poco más claros y más oscuros
  let s = 1809
  for (let i = 0; i < 256; i += 2) {
    s = (s * 16807) % 2147483647
    g.fillStyle = s % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)'
    g.fillRect(0, i, 256, 1)
    g.fillRect((s % 128) * 2, 0, 1, 256)
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: new THREE.Color(0.5, 0.5, 0.5), side: THREE.DoubleSide })
  tejidas.set(nombre, m)
  return m
}

// Copia del modelo con solo lo que lleva esta persona
function usePersona({ ver, color }, clip) {
  const datos = useAnimado('aguadores', clip, 1.5)
  useMemo(() => {
    datos.objeto.traverse((o) => {
      if (!o.isMesh) return
      o.visible = ver.includes(o.name)
      if (o.name === 'poncho' || o.name === 'rebozo') o.material = tela(color)
    })
  }, [datos, ver, color])
  return datos
}

function Quieto({ x, z, mira, clip, escala = 1, ...p }) {
  const { objeto } = usePersona(p, clip)
  return <primitive object={objeto} position={[x, PISO, z + DZ]} rotation={[0, mira, 0]} scale={escala} />
}

// Va y vuelve por su camino: sale de la pila cargado, da la vuelta en la otra punta y, al regresar, descansa un rato
function Cargador({ camino, inicio, escala = 1, ...p }) {
  const { objeto, acciones } = usePersona(p, 'carga')
  const g = useRef()
  const anda = useRef(true)
  const ruta = useMemo(() => {
    const pts = camino.map(([x, z]) => new THREE.Vector2(x, z + DZ))
    const ida = [...pts, ...pts.slice(0, -1).reverse()]
    const tramos = []
    let largo = 0
    for (let i = 1; i < ida.length; i++) {
      const l = ida[i].distanceTo(ida[i - 1])
      tramos.push({ a: ida[i - 1], b: ida[i], desde: largo, l })
      largo += l
    }
    return { tramos, largo }
  }, [camino])
  useEffect(() => {
    if (acciones.carga) acciones.carga.timeScale = VELOCIDAD / (AVANCE * escala)
  }, [acciones, escala])
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    const t = (clock.elapsedTime + inicio) % (ruta.largo / VELOCIDAD + ESPERA)
    const d = Math.min(t * VELOCIDAD, ruta.largo - 0.001)
    const camina = t * VELOCIDAD < ruta.largo
    if (camina !== anda.current) {
      cambiar(acciones, camina ? 'idle' : 'carga', camina ? 'carga' : 'idle')
      anda.current = camina
    }
    const tr = ruta.tramos.find((s) => d < s.desde + s.l)
    const f = (d - tr.desde) / tr.l
    g.current.position.set(tr.a.x + (tr.b.x - tr.a.x) * f, PISO, tr.a.y + (tr.b.y - tr.a.y) * f)
    // gira de a poco en las esquinas
    const rumbo = Math.atan2(tr.b.x - tr.a.x, tr.b.y - tr.a.y)
    const falta = Math.atan2(Math.sin(rumbo - g.current.rotation.y), Math.cos(rumbo - g.current.rotation.y))
    g.current.rotation.y += falta * Math.min(1, dt * 5)
  })
  return (
    <group ref={g}>
      <primitive object={objeto} scale={escala} />
    </group>
  )
}

// Barriles, pondos y baldes en el suelo
function Suelto({ nombre, x, z, giro = 0 }) {
  const { scene } = useGLTF(modelo('aguadores'))
  const objeto = useMemo(() => preparar(scene.getObjectByName(nombre).clone(), 1.5), [scene, nombre])
  return <primitive object={objeto} position={[x, PISO, z + DZ]} rotation={[0, giro, 0]} />
}

export default function Aguadores() {
  return (
    <group>
      {AGUADORES.quietos.map((p, i) => (
        <Quieto key={i} {...p} />
      ))}
      {AGUADORES.cargadores.map((p, i) => (
        <Cargador key={i} {...p} />
      ))}
      {AGUADORES.sueltos.map((p, i) => (
        <Suelto key={i} {...p} />
      ))}
    </group>
  )
}

useGLTF.preload(modelo('aguadores'))
