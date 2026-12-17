import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import { DZ, alturaPiso } from '../edificio.js'

// Modelos descargados (bancas, mesas, sillas, faroles, gente caminando...) que se ponen sin tocar el código:
// el archivo .glb va en public/modelos/decorado/ y se anota en public/modelos/decorado/lista.json.
// Como esa carpeta está montada en Docker, basta con guardar y recargar la página. Instrucciones: docs/MODELOS.md.
//
// Coordenadas en metros, las de la planta: el centro de la rotonda es (0, 0), x al este, z al sur (el portón está
// en z = 20 y la plaza llega hasta z = 50). y: altura; si no se pone, se apoya en el piso (museo o plaza).
const CARPETA = `${import.meta.env.BASE_URL}modelos/decorado/`
const rad = THREE.MathUtils.degToRad

// Si un archivo falla, se salta ese modelo y sigue el resto
class SinError extends Component {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  componentDidCatch(e) {
    console.warn('Decorado: no se pudo cargar', this.props.archivo, e?.message)
  }
  render() {
    return this.state.error ? null : this.props.children
  }
}

const piso = (x, z, y) => (y ?? alturaPiso(x, z + DZ))

function Objeto({ archivo, x = 0, z = 0, y, giro = 0, escala = 1 }) {
  const { scene } = useGLTF(CARPETA + archivo)
  const copia = useMemo(() => {
    const c = scene.clone()
    c.traverse((o) => o.isMesh && (o.raycast = () => null))
    return c
  }, [scene])
  return <primitive object={copia} position={[x, piso(x, z, y), z + DZ]} rotation={[0, rad(giro), 0]} scale={escala} />
}

// Persona que camina por una ruta de puntos [x, z] y vuelve a empezar. Usa la animación que tenga "walk" (o
// "caminar") en el nombre; si no hay, la primera.
function Paseante({ archivo, ruta, velocidad = 1.2, escala = 1, giro = 0, desfase = 0 }) {
  const { scene, animations } = useGLTF(CARPETA + archivo)
  const modelo = useMemo(() => {
    const c = SkeletonUtils.clone(scene)
    c.traverse((o) => {
      if (!o.isMesh) return
      o.raycast = () => null
      o.frustumCulled = false // los personajes con esqueleto a veces desaparecen al borde de la vista
    })
    return c
  }, [scene])
  const mezclador = useMemo(() => new THREE.AnimationMixer(modelo), [modelo])
  useEffect(() => {
    const clip = animations.find((a) => /walk|camin/i.test(a.name)) ?? animations[0]
    if (!clip) return
    const accion = mezclador.clipAction(clip)
    accion.time = desfase
    accion.play()
    return () => mezclador.stopAllAction()
  }, [animations, mezclador, desfase])
  const g = useRef()
  const tramos = useMemo(() => {
    const p = ruta.map(([x, z]) => new THREE.Vector2(x, z + DZ))
    const t = p.map((a, i) => ({ a, b: p[(i + 1) % p.length], largo: a.distanceTo(p[(i + 1) % p.length]) }))
    return { t, total: t.reduce((s, x) => s + x.largo, 0) }
  }, [ruta])
  const recorrido = useRef(desfase * velocidad)
  useFrame((_, dt) => {
    mezclador.update(dt)
    if (!g.current || tramos.total < 0.01) return
    recorrido.current = (recorrido.current + velocidad * Math.min(dt, 0.1)) % tramos.total
    let d = recorrido.current
    for (const { a, b, largo } of tramos.t) {
      if (d > largo) {
        d -= largo
        continue
      }
      const k = largo > 0 ? d / largo : 0
      const x = a.x + (b.x - a.x) * k
      const z = a.y + (b.y - a.y) * k
      g.current.position.set(x, alturaPiso(x, z), z)
      g.current.rotation.y = Math.atan2(b.x - a.x, b.y - a.y) + rad(giro)
      break
    }
  })
  return (
    <group ref={g}>
      <primitive object={modelo} scale={escala} />
    </group>
  )
}

export default function Decorado() {
  const [lista, setLista] = useState(null)
  useEffect(() => {
    fetch(CARPETA + 'lista.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then(setLista)
      .catch(() => console.warn('Decorado: public/modelos/decorado/lista.json no se pudo leer (¿una coma de más?)'))
  }, [])
  if (!lista) return null
  return (
    <group>
      {(lista.objetos ?? []).map((o, i) => (
        <SinError key={`o${i}`} archivo={o.archivo}>
          <Suspense fallback={null}>
            <Objeto {...o} />
          </Suspense>
        </SinError>
      ))}
      {(lista.paseantes ?? []).map((p, i) => (
        <SinError key={`p${i}`} archivo={p.archivo}>
          <Suspense fallback={null}>
            <Paseante desfase={i * 3.7} {...p} />
          </Suspense>
        </SinError>
      ))}
    </group>
  )
}
