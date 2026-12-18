import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text, useAnimations, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import { FONT_BOLD } from '../fonts.js'
import { useStore } from '../store.js'
import { aclararPersona } from '../mate.js'
import { useExiste } from '../existe.js'

// Personajes. Cada estilo puede tener un modelo glTF (.glb) en public/modelos/.
// Si el archivo no existe o falla, se dibuja el personaje de primitivas, así que la app
// funciona igual sin modelos. Cómo conseguir y preparar los modelos: docs/RECURSOS.md.
//
//  modelo:   archivo en public/modelos/ (null = solo primitivas)
//  escala:   para que mida ~1,75 m (Mixamo suele venir en cm: escala 0.01)
//  giro:     grados extra si el modelo mira hacia otro lado
//  quieto / hablando / caminar: nombre (o parte del nombre) de cada animación.
//  Si no hay animación de "quieto", se usa el primer cuadro de la de caminar como pose de parado.
export const ESTILOS = {
  // Teniente Abdón Calderón: el guía de toda la ruta (modelo de Wilmer, optimizado con scripts/optimizar-modelo.py).
  // Hoy no tiene esqueleto y camina con balanceo por código. Con animaciones de Mixamo
  // ('walk', 'idle', 'talk') basta con reemplazar el archivo.
  calderon: {
    uniforme: '#2f5a32',
    pantalon: '#e8e2d0',
    sombrero: '#14161c',
    tipo: 'gorra',
    modelo: 'abdon-calderon.glb',
    // el modelo mide 1,75 m (medido en la escena, del pie a la coronilla), lo que pidió Wilmer
    escala: 1,
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    caminar: 'walk',
    saludo: 'saludo',
  },
  // Asistente del museo (modelo de Mixamo "Start Walking", convertido con scripts/fbx2glb.py)
  asistente: {
    uniforme: '#2b2f3a',
    pantalon: '#1c1f26',
    sombrero: '#2a1a12',
    tipo: 'pelo',
    modelo: 'asistente.glb',
    escala: 1,
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    caminar: 'caminar',
  },
  // Guía del museo creado por Wilmer (modelo estático optimizado con scripts/optimizar-modelo.py).
  // Cuando tenga esqueleto de Mixamo, basta con reemplazar el archivo: tomará 'walk', 'idle' y 'talk'.
  guiaMuseo: {
    uniforme: '#1f2f5a',
    pantalon: '#6b6f78',
    sombrero: '#1a1410',
    tipo: 'pelo',
    modelo: 'guia-museo.glb',
    escala: 1,
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    caminar: 'walk',
  },
  soldado: {
    uniforme: '#3d4a2a',
    pantalon: '#2a331c',
    sombrero: '#2a331c',
    tipo: 'gorra',
    modelo: 'guia.glb',
    escala: 1,
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    caminar: 'walk',
  },
  sucre: {
    uniforme: '#1f3a6b',
    pantalon: '#e8e2d0',
    sombrero: '#14161c',
    tipo: 'bicornio',
    // Mariscal Sucre: su modelo con las animaciones de Calderón (mismo esqueleto de Mixamo) y una de sentado
    modelo: 'sucre.glb',
    // el modelo mide 1,75 m, igual que el de Calderón. (Con ×1,33 medía 2,33 m: por eso Calderón se veía chico.)
    escala: 1,
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    caminar: 'walk',
    saludo: 'saludo',
    sentado: 'sentado',
  },
  mariana: {
    uniforme: '#4a2a2a',
    pantalon: '#4a2a2a',
    sombrero: '#1a1210',
    tipo: 'pelo',
    // Mariana Carcelén: modelo hecho con IA, con esqueleto de Mixamo; 1,75 m × 0,914 = 1,60 m. Su "idle" es el de
    // Mixamo; "talk" y "walk" son los de Calderón (mismo esqueleto). Con el vestido largo camina con pasos cortos y
    // la falda se mece con los muslos (juntar-mixamo.py --falda --suave).
    modelo: 'mariana.glb',
    escala: 0.914,
    // que las manos no se metan en la falda (andando: lo que se adelantan al caminar)
    brazos: { abrir: 14, adelante: 18, andando: 4 },
    paso: 0.85, // camina sin prisa: ritmo de los pasos (y del avance, así los pies no patinan)
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    caminar: 'walk',
    saludo: 'saludo',
  },
  mayordomo: {
    uniforme: '#17171b',
    pantalon: '#17171b',
    sombrero: '#1a1410',
    tipo: 'pelo',
    // Mayordomo de la entrada: hombre de traje (CC BY) con animaciones de Mixamo pasadas a su esqueleto y guantes
    // blancos (scripts/mayordomo.py). El modelo mide 3,30 m × 0,53 = 1,75 m.
    modelo: 'mayordomo.glb',
    escala: 0.53,
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    saludo: 'saludo',
  },
  bolivar: {
    uniforme: '#1f2a4a',
    pantalon: '#d8d8d0',
    sombrero: '#14161c',
    tipo: 'bicornio',
    // Simón Bolívar: modelo hecho con IA, con esqueleto de Mixamo (recursos-fuente/modelos/bolivar/). Su "idle" es
    // el de Mixamo; caminar, hablar y saludar son los de Calderón (mismo esqueleto). 1,75 m × 0,95 = 1,66 m.
    modelo: 'bolivar.glb',
    escala: 0.95,
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    caminar: 'walk',
    saludo: 'saludo',
  },
  // Guardia de seguridad del museo, en la entrada. Wilmer pasará su modelo (public/modelos/guardia.glb); mientras
  // tanto se dibuja con primitivas.
  guardia: {
    uniforme: '#2b2f3a',
    pantalon: '#1c1f26',
    sombrero: '#14161c',
    tipo: 'gorra',
    modelo: 'guardia.glb',
    escala: 1,
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    caminar: 'walk',
  },
  manuela: {
    uniforme: '#7a2a3a',
    pantalon: '#7a2a3a',
    sombrero: '#2a1a12',
    tipo: 'pelo',
    modelo: 'manuela.glb',
    escala: 1,
    giro: 0,
    quieto: 'idle',
    hablando: 'talk',
    caminar: 'walk',
  },
}

const PIEL = '#d9a77c'
const objetivo = new THREE.Vector3()
const qRaiz = new THREE.Quaternion()
const qGiro = new THREE.Quaternion()
const qTmp = new THREE.Quaternion()
const qPadreH = new THREE.Quaternion()
const adelante = new THREE.Vector3()
const costado = new THREE.Vector3()
// apartarse: a menos de esto (m) del visitante se hace a un lado; vuelve cuando el visitante está a más de LEJOS_VUELVE
const CERCA_APARTA = 0.9
// Mientras habla camina más despacio, como quien conversa paseando (0,55 de su paso normal)
const RITMO_HABLANDO = 0.55
const LEJOS_VUELVE = 1.7
const propia = new THREE.Vector3()
const qPadre = new THREE.Quaternion()
const ePadre = new THREE.Euler()
const v1 = new THREE.Vector3()
const v2 = new THREE.Vector3()

// Caminata por defecto (personaje de primitivas o modelo sin animación de caminar)
const CAMINATA_SIMPLE = {
  duracion: 2.6,
  distancia: 1.9,
  curva: (t) => t * t * (3 - 2 * t),
}

// ---------- Personaje de primitivas (respaldo) ----------
// Pistola en la cartuchera del guardia (recursos-fuente/modelos/plaza grande/pistola → public/modelos/pistola.glb)
const PISTOLA = `${import.meta.env.BASE_URL}modelos/pistola.glb`
function Pistola() {
  const { scene } = useGLTF(PISTOLA)
  return <primitive object={scene.clone()} rotation={[0, 0, -Math.PI / 2]} />
}
function PistolaCinto() {
  return (
    <group position={[0.26, 0.98, 0.02]}>
      <mesh position={[0, -0.04, 0]}>
        <boxGeometry args={[0.05, 0.18, 0.13]} />
        <meshStandardMaterial color="#141414" roughness={0.6} />
      </mesh>
      <Suspense fallback={null}>
        <group position={[0.035, 0.0, 0]}>
          <Pistola />
        </group>
      </Suspense>
    </group>
  )
}

function Primitivas({ e, estilo, hablando }) {
  const cabeza = useRef()
  const brazo = useRef()
  const todo = useRef()
  useLayoutEffect(() => aclararPersona(todo.current), [])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    if (cabeza.current) cabeza.current.rotation.x = hablando ? Math.sin(t * 9) * 0.06 : 0
    if (brazo.current) brazo.current.rotation.x = hablando ? -0.9 + Math.sin(t * 3) * 0.25 : -0.9
  })
  return (
    <group ref={todo}>
      <mesh position={[-0.11, 0.45, 0]}>
        <cylinderGeometry args={[0.08, 0.07, 0.9, 12]} />
        <meshStandardMaterial color={e.pantalon} />
      </mesh>
      <mesh position={[0.11, 0.45, 0]}>
        <cylinderGeometry args={[0.08, 0.07, 0.9, 12]} />
        <meshStandardMaterial color={e.pantalon} />
      </mesh>
      {e.tipo === 'pelo' && (
        <mesh position={[0, 0.55, 0]}>
          <coneGeometry args={[0.38, 1.1, 20]} />
          <meshStandardMaterial color={e.uniforme} />
        </mesh>
      )}
      <mesh position={[0, 1.2, 0]}>
        <capsuleGeometry args={[0.2, 0.45, 8, 16]} />
        <meshStandardMaterial color={e.uniforme} />
      </mesh>
      {estilo === 'guardia' && <PistolaCinto />}
      {estilo === 'sucre' && (
        <mesh position={[0, 1.28, 0.2]}>
          <boxGeometry args={[0.12, 0.35, 0.02]} />
          <meshStandardMaterial color="#d4af37" />
        </mesh>
      )}
      <mesh position={[-0.3, 1.2, 0]} rotation={[0, 0, 0.12]}>
        <capsuleGeometry args={[0.06, 0.45, 6, 12]} />
        <meshStandardMaterial color={e.uniforme} />
      </mesh>
      <group ref={brazo} position={[0.3, 1.45, 0]} rotation={[-0.9, 0, -0.2]}>
        <mesh position={[0, -0.22, 0]}>
          <capsuleGeometry args={[0.06, 0.4, 6, 12]} />
          <meshStandardMaterial color={e.uniforme} />
        </mesh>
      </group>
      <group ref={cabeza} position={[0, 1.72, 0]}>
        <mesh>
          <sphereGeometry args={[0.15, 20, 20]} />
          <meshStandardMaterial color={PIEL} />
        </mesh>
        {e.tipo === 'gorra' && (
          <>
            <mesh position={[0, 0.08, 0]}>
              <sphereGeometry args={[0.165, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color={e.sombrero} />
            </mesh>
            <mesh position={[0, 0.07, 0.13]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[0.2, 0.015, 0.12]} />
              <meshStandardMaterial color="#1c2312" />
            </mesh>
          </>
        )}
        {e.tipo === 'bicornio' && (
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[0.42, 0.1, 0.16]} />
            <meshStandardMaterial color={e.sombrero} />
          </mesh>
        )}
        {e.tipo === 'pelo' && (
          <mesh position={[0, 0.03, -0.03]}>
            <sphereGeometry args={[0.165, 20, 12, 0, Math.PI * 2, 0, Math.PI / 1.6]} />
            <meshStandardMaterial color={e.sombrero} />
          </mesh>
        )}
      </group>
    </group>
  )
}

// ---------- Modelo glTF ----------
const buscarClip = (names, parte) => parte && names.find((n) => n.toLowerCase().includes(parte.toLowerCase()))

// Saca el avance de las caderas de una animación de caminar ("root motion"):
// devuelve el clip sin avance (para que el personaje no se vaya solo) y la curva de avance,
// que usa Avatar para mover el cuerpo por la sala al mismo ritmo de los pasos.
function extraerAvance(clip) {
  const pista = clip.tracks.find((t) => /hips\.position$/i.test(t.name))
  if (!pista) return null
  const n = pista.times.length
  const val = pista.values
  let eje = 0
  let mayor = 0
  for (let k = 0; k < 3; k++) {
    const d = Math.abs(val[(n - 1) * 3 + k] - val[k])
    if (d > mayor) {
      mayor = d
      eje = k
    }
  }
  if (mayor < 1e-3) return null
  const avance = Array.from({ length: n }, (_, i) => val[i * 3 + eje] - val[eje])
  const total = avance[n - 1]
  const tiempos = Array.from(pista.times)
  const sinAvance = clip.clone()
  const p2 = sinAvance.tracks.find((t) => t.name === pista.name)
  p2.values = p2.values.slice()
  for (let i = 0; i < n; i++) p2.values[i * 3 + eje] = val[eje]
  const curva = (f) => {
    // f: 0..1 del tiempo del clip -> 0..1 del recorrido
    const t = f * tiempos[n - 1]
    let i = 1
    while (i < n - 1 && tiempos[i] < t) i++
    const a = tiempos[i - 1]
    const b = tiempos[i]
    const u = b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 1
    return (avance[i - 1] + (avance[i] - avance[i - 1]) * u) / total
  }
  return {
    clip: sinAvance,
    curva,
    duracion: tiempos[n - 1],
    unidades: Math.abs(total),
    avance,
    tiempos,
  }
}

// Ciclo de caminata para repetir en bucle: busca, en la segunda mitad del clip, el cuadro cuya pose
// se parece más a la del último cuadro, y recorta desde ahí hasta el final. Sirve para clips como
// "Start Walking" de Mixamo (arranca desde parado y termina caminando). Devuelve también los tiempos,
// para calcular a qué velocidad avanza (así los pies no patinan).
function cicloDeCaminata(clip) {
  const quats = clip.tracks.filter((t) => t.name.endsWith('.quaternion') && t.times.length > 10)
  if (!quats.length) return null
  const n = quats[0].times.length
  const dist = (f) => {
    let d = 0
    for (const t of quats) {
      if (t.times.length !== n) continue
      const v = t.values
      const dot =
        v[f * 4] * v[(n - 1) * 4] +
        v[f * 4 + 1] * v[(n - 1) * 4 + 1] +
        v[f * 4 + 2] * v[(n - 1) * 4 + 2] +
        v[f * 4 + 3] * v[(n - 1) * 4 + 3]
      d += 1 - Math.abs(dot)
    }
    return d
  }
  let mejor = -1
  let menor = Infinity
  for (let f = Math.floor(n * 0.4); f < n - 8; f++) {
    const d = dist(f)
    if (d < menor) {
      menor = d
      mejor = f
    }
  }
  const tiempos = quats[0].times
  // Si el clip ya es un ciclo (como "Walking" de Mixamo: empieza y termina con el mismo paso), se usa entero
  if (dist(0) <= Math.max(menor * 1.5, 0.05) || mejor < 0) {
    return {
      clip: Object.assign(clip.clone(), { name: `${clip.name}-ciclo` }),
      desde: 0,
      hasta: tiempos[n - 1],
    }
  }
  const fps = (n - 1) / tiempos[n - 1]
  const ciclo = THREE.AnimationUtils.subclip(clip, `${clip.name}-ciclo`, mejor, n - 1, fps)
  return { clip: ciclo, desde: tiempos[mejor], hasta: tiempos[n - 1] }
}

// Clip quieto con el primer cuadro de otro (la pose de parado antes de echar a andar).
// Dos claves iguales: un clip de duración cero no se reproduce bien.
function primerCuadro(clip, nombre) {
  const pistas = clip.tracks.map((t) => {
    const n = t.getValueSize()
    const v = Array.from(t.values.slice(0, n))
    return new t.constructor(t.name, [0, 1], [...v, ...v])
  })
  return new THREE.AnimationClip(nombre, 1, pistas)
}

function Modelo({ e, hablando, caminando, bucle, saludando, sentado, ritmo = 1, onSaludoFin, onListo }) {
  // useGLTF(url, draco=false, meshopt=true): sin Draco para no depender de un CDN
  const { scene, animations } = useGLTF(`${import.meta.env.BASE_URL}modelos/${e.modelo}`, false, true)
  // Sin recorte por cámara: la esfera que three.js usa para decidir si un modelo con esqueleto está a la vista sale
  // de la pose de reposo (y en las unidades de Mixamo), no de donde están los huesos ahora. De cerca daba "fuera de
  // vista" y el personaje desaparecía (Sucre en la galería, al acercarse a saludarlo).
  const copia = useMemo(() => {
    aclararPersona(scene)
    const c = SkeletonUtils.clone(scene)
    c.traverse((o) => {
      if (o.isMesh) o.frustumCulled = false
    })
    return c
  }, [scene])
  const raiz = useRef()

  // Prepara los clips: el de caminar sin avance, y una "pose" de parado si no hay animación de quieto
  const { clips, avance, ciclo, tieneCaminar } = useMemo(() => {
    const names = animations.map((a) => a.name)
    const nCaminar = buscarClip(names, e.caminar)
    let av = null
    let ciclo = null
    const lista = animations.map((a) => {
      if (a.name !== nCaminar) return a
      av = extraerAvance(a)
      return av ? Object.assign(av.clip, { name: a.name }) : a
    })
    if (av) {
      // la caminata avanza sola: se arma además un ciclo para caminar largo en bucle
      ciclo = cicloDeCaminata(lista.find((a) => a.name === nCaminar))
      if (ciclo) lista.push(ciclo.clip)
    }
    if (nCaminar && !buscarClip(names, e.quieto)) {
      const base = lista.find((a) => a.name === nCaminar)
      lista.push(primerCuadro(base, 'pose-parado'))
    }
    return { clips: lista, avance: av, ciclo, tieneCaminar: !!nCaminar }
  }, [animations, e])

  const { actions, names, mixer } = useAnimations(clips, raiz)

  // Ajuste de brazos encima de cualquier animación (e.brazos = { abrir, adelante } en grados): las de Mixamo son de
  // cuerpos delgados y, con un vestido ancho, las manos se meten en la falda. Se separan del cuerpo y se adelantan.
  // Va después de useAnimations, así corre después de que el mezclador pone la pose de cada cuadro.
  const huesosBrazo = useMemo(() => {
    if (!e.brazos) return null
    const h = {}
    copia.traverse((o) => {
      if (o.isBone && /(Left|Right)Arm$/.test(o.name)) h[o.name.endsWith('LeftArm') ? 'izq' : 'der'] = o
    })
    return h.izq && h.der ? h : null
  }, [copia, e.brazos])
  const haciaAdelante = useRef(e.brazos?.adelante ?? 0)
  useFrame((_, dt) => {
    if (!huesosBrazo || !raiz.current) return
    // al caminar el braceo ya lleva las manos adelante: se cambia poco a poco para que no salte
    const meta = caminando ? (e.brazos.andando ?? e.brazos.adelante) : e.brazos.adelante
    haciaAdelante.current += (meta - haciaAdelante.current) * Math.min(1, dt * 5)
    raiz.current.getWorldQuaternion(qRaiz)
    adelante.set(0, 0, 1).applyQuaternion(qRaiz) // hacia donde mira el personaje
    costado.set(1, 0, 0).applyQuaternion(qRaiz)
    for (const [lado, hueso] of Object.entries(huesosBrazo)) {
      const s = lado === 'izq' ? 1 : -1
      // giro en el mundo: abrir (alrededor del eje de adelante) y adelantar (alrededor del eje del costado)
      qGiro.setFromAxisAngle(adelante, THREE.MathUtils.degToRad(e.brazos.abrir * s))
      qTmp.setFromAxisAngle(costado, THREE.MathUtils.degToRad(-haciaAdelante.current))
      qGiro.premultiply(qTmp)
      // pasarlo al espacio del padre del hueso: q = padre⁻¹ · giro · padre · q
      hueso.parent.getWorldQuaternion(qPadreH)
      hueso.quaternion.premultiply(qTmp.copy(qPadreH).invert().multiply(qGiro).multiply(qPadreH))
    }
  })

  // El saludo se hace una vez; al terminar, avisa para volver a hablar o quedarse quieto
  const finSaludo = useRef(onSaludoFin)
  finSaludo.current = onSaludoFin
  useEffect(() => {
    const nombre = buscarClip(names, e.saludo)
    if (saludando && !nombre) finSaludo.current?.()
    if (!nombre) return
    const alTerminar = (ev) => {
      if (ev.action === actions[nombre]) finSaludo.current?.()
    }
    mixer.addEventListener('finished', alTerminar)
    return () => mixer.removeEventListener('finished', alTerminar)
  }, [mixer, actions, names, e, saludando])

  // Le dice a Avatar cuánto y a qué ritmo avanza la caminata, en metros
  useEffect(() => {
    if (!avance) return onListo({ ...CAMINATA_SIMPLE, tieneCaminar })
    let hips = null
    copia.traverse((o) => {
      if (!hips && o.isBone && /hips$/i.test(o.name)) hips = o
    })
    raiz.current.updateWorldMatrix(true, true)
    hips.parent.getWorldScale(v1)
    raiz.current.parent.getWorldScale(v2)
    const factor = v1.x / v2.x
    // Velocidad real del ciclo en metros por segundo (para que el paseo vaya al ritmo de los pasos)
    let velocidadCiclo
    if (ciclo) {
      const en = (t) => {
        const { tiempos, avance: a } = avance
        let i = tiempos.findIndex((x) => x >= t)
        if (i < 0) i = tiempos.length - 1
        return a[i]
      }
      velocidadCiclo = (Math.abs(en(ciclo.hasta) - en(ciclo.desde)) * factor) / (ciclo.hasta - ciclo.desde)
    }
    onListo({
      duracion: avance.duracion,
      distancia: avance.unidades * factor,
      curva: avance.curva,
      tieneCaminar,
      velocidadCiclo,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avance, copia])

  // Qué animación toca ahora. Se calcula aparte para que, si no cambia (por ejemplo idle -> idle cuando
  // empieza o termina una frase), no se reinicie: reiniciarla hacía que el personaje diera un brinco.
  const ultimo = useRef(null) // para levantarse o sentarse despacio
  let nombre = null
  if (names.length) {
    const quieto = buscarClip(names, e.quieto) || (names.includes('pose-parado') ? 'pose-parado' : null)
    if (caminando) {
      const base = buscarClip(names, e.caminar)
      nombre = bucle && names.includes(`${base}-ciclo`) ? `${base}-ciclo` : base
    } else if (saludando && buscarClip(names, e.saludo)) {
      nombre = buscarClip(names, e.saludo)
    } else if (sentado && buscarClip(names, e.sentado)) {
      // de sentado a parado (o al revés) basta con el fundido entre las dos animaciones
      nombre = buscarClip(names, e.sentado)
    }
    if (!nombre) nombre = (hablando && buscarClip(names, e.hablando)) || quieto || names[0]
  }

  // Al pasear hablando, los pasos van más lentos (ritmo < 1); el avance usa el mismo ritmo y los pies no patinan
  const esCaminar = !!nombre && nombre.startsWith(buscarClip(names, e.caminar) ?? '\u0000')
  useEffect(() => {
    const accion = nombre && actions[nombre]
    if (accion) accion.timeScale = esCaminar ? ritmo : 1
  }, [actions, nombre, esCaminar, ritmo])

  useEffect(() => {
    const accion = nombre && actions[nombre]
    if (!accion) return
    accion.reset()
    if (nombre === buscarClip(names, e.saludo)) {
      accion.setLoop(THREE.LoopOnce, 1)
      accion.clampWhenFinished = true
    } else if (nombre.startsWith(buscarClip(names, e.caminar) ?? '\u0000')) {
      // Entrada: una sola vez y se queda en el último cuadro. Paseo entre puertas: en bucle.
      if (bucle) accion.setLoop(THREE.LoopRepeat, Infinity)
      else {
        accion.setLoop(THREE.LoopOnce, 1)
        accion.clampWhenFinished = true
      }
    }
    const fundido =
      nombre === buscarClip(names, e.sentado) || ultimo.current === buscarClip(names, e.sentado) ? 0.9 : 0.35
    ultimo.current = nombre
    accion.fadeIn(fundido).play()
    // Con ?debug: window.__animaciones dice qué animación tiene cada personaje
    if (window.__store) {
      ;(window.__animaciones ??= {})[e.modelo] = nombre
      window.__reinicios = (window.__reinicios ?? 0) + 1
    }
    return () => accion.fadeOut(fundido)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nombre, bucle, actions])

  return (
    <group ref={raiz} scale={e.escala ?? 1} rotation={[0, THREE.MathUtils.degToRad(e.giro ?? 0), 0]}>
      <primitive object={copia} />
    </group>
  )
}

// Si el .glb falla al cargar, se queda con las primitivas.
class Respaldo extends Component {
  state = { fallo: false }
  static getDerivedStateFromError() {
    return { fallo: true }
  }
  componentDidCatch() {}
  render() {
    return this.state.fallo ? this.props.fallback : this.props.children
  }
}

/**
 * @param estilo     clave de ESTILOS
 * @param nombre     rótulo flotante (opcional)
 * @param children algo que va con el personaje (el botón de reproducir, sobre su cabeza)
 * @param voz        'guia' | 'relator': el personaje gesticula cuando esa voz está hablando
 * @param mirar      si es true, gira para mirar al visitante
 * @param llegarDesde [x, z]: dirección (en el espacio del padre) desde la que llega caminando hasta `position`.
 *                   La distancia la pone la animación de caminar (unos 1,9 m con "Start Walking").
 * @param onLlegada  se llama cuando termina de caminar (o enseguida, si no camina)
 * @param irA        [x, z]: punto (en el espacio del padre) al que debe caminar. Cuando cambia, camina hasta allá.
 *                   Si el modelo no tiene animación de caminar, avanza con un balanceo hecho por código.
 * @param velocidad  metros por segundo al caminar con irA
 * @param aparecerEn [x, z]: con irA, dónde aparece al montarse (si falta, aparece directamente en irA)
 * @param saludarAlLlegar si es true, al terminar de entrar caminando hace su animación de saludo
 * @param sentado    si es true (y el estilo tiene animación de sentado), se queda sentado mirando al frente
 * @param saludar    número: cada vez que sube, hace su animación de saludo
 * @param apartarse  con irA: si el visitante se le acerca demasiado, da unos pasos a un lado (sin dejar de mirarlo)
 *                   y vuelve a su sitio cuando el visitante se aleja
 * @param alturaEn   (x, z) → altura del piso en ese punto (en el espacio del padre): para subir gradas al caminar
 * @param moverRef   ref que recibe el grupo que camina (para saber dónde está el personaje)
 */
export default function Avatar({
  children,
  estilo = 'soldado',
  nombre,
  onClick,
  voz,
  mirar = false,
  llegarDesde,
  onLlegada,
  irA,
  velocidad = 1.0,
  aparecerEn,
  saludarAlLlegar = false,
  sentado = false,
  saludar = 0,
  apartarse = false,
  alturaEn,
  moverRef,
  ...props
}) {
  const mover = useRef()
  useEffect(() => {
    if (moverRef) moverRef.current = mover.current
  })
  const cuerpo = useRef()
  const e = ESTILOS[estilo] ?? ESTILOS.soldado
  const hablando = useStore((s) => voz != null && s.hablando === voz)
  const hayModelo = useExiste(e.modelo ? `${import.meta.env.BASE_URL}modelos/${e.modelo}` : null)
  const [caminata, setCaminata] = useState(null) // { duracion, distancia, curva, t }
  const [caminando, setCaminando] = useState(!!llegarDesde)
  const llegada = useRef(onLlegada)
  llegada.current = onLlegada
  const info = useRef(CAMINATA_SIMPLE) // lo que informó el modelo (si tiene animación de caminar, etc.)
  const [paseando, setPaseando] = useState(false) // caminando hacia irA
  const [saludando, setSaludando] = useState(false)
  const yaSaludo = useRef(false)
  const posicionado = useRef(false)
  const desvio = useRef(null) // [x, z] a donde se hizo a un lado (con apartarse), o null
  const ritmo = (hablando ? RITMO_HABLANDO : 1) * (e.paso ?? 1)
  useEffect(() => {
    if (saludar > 0) setSaludando(true)
  }, [saludar])

  const dir = useMemo(() => {
    if (!llegarDesde) return null
    const d = new THREE.Vector2(llegarDesde[0], llegarDesde[1])
    return d.lengthSq() ? d.normalize() : null
  }, [llegarDesde])

  const listo = (c) => {
    info.current = c
    if (!dir) {
      setCaminando(false)
      if (!irA) llegada.current?.() // con irA avisa al terminar de caminar
      return
    }
    setCaminata({ ...c, t: 0 })
  }

  useFrame((s, dt) => {
    const g = cuerpo.current
    if (!g || hayModelo === null) return
    // Caminata de entrada: avanza según la curva de la animación (los pies no patinan)
    if (caminando && caminata && dir) {
      // mismo reloj que la animación (el mezclador de animaciones usa dt sin recortar)
      caminata.t = Math.min(caminata.duracion, caminata.t + dt)
      const f = caminata.curva(caminata.t / caminata.duracion)
      const resto = caminata.distancia * (1 - f)
      mover.current.position.set(dir.x * resto, 0, dir.y * resto)
      g.rotation.y = Math.atan2(-dir.x, -dir.y)
      if (caminata.t >= caminata.duracion) {
        setCaminando(false)
        llegada.current?.()
      }
      return
    }
    if (caminando && dir && mover.current) {
      // Aún cargando: espera en el punto de partida
      mover.current.position.set(dir.x * 1.9, 0, dir.y * 1.9)
      g.rotation.y = Math.atan2(-dir.x, -dir.y)
      return
    }
    // Paseo hacia irA (por ejemplo, hasta la puerta que toca abrir)
    if (irA && mover.current) {
      const m = mover.current.position
      if (apartarse && posicionado.current) {
        // dónde está el visitante, en el espacio del padre
        const cam = s.gl.xr.isPresenting ? s.gl.xr.getCamera() : s.camera
        cam.getWorldPosition(objetivo)
        mover.current.parent.worldToLocal(objetivo)
        if (!desvio.current && !paseando && Math.hypot(objetivo.x - m.x, objetivo.z - m.z) < CERCA_APARTA) {
          // se aleja de lado (y un poco hacia atrás), por el costado contrario al que viene el visitante
          let ax = m.x - objetivo.x
          let az = m.z - objetivo.z
          const d = Math.hypot(ax, az) || 1
          ax /= d
          az /= d
          const lado = (objetivo.x - irA[0]) * az - (objetivo.z - irA[1]) * ax > 0 ? -1 : 1
          desvio.current = [irA[0] - az * lado * 0.9 + ax * 0.25, irA[1] + ax * lado * 0.9 + az * 0.25]
        } else if (desvio.current && Math.hypot(objetivo.x - irA[0], objetivo.z - irA[1]) > LEJOS_VUELVE) {
          desvio.current = null
        }
      }
      const meta = desvio.current ?? irA
      if (!posicionado.current) {
        // la primera vez aparece en aparecerEn (para entrar caminando) o directamente en su sitio
        const ini = aparecerEn ?? irA
        m.set(ini[0], alturaEn ? alturaEn(ini[0], ini[1]) : 0, ini[1])
        posicionado.current = true
        if (!aparecerEn) llegada.current?.()
      }
      const dx = meta[0] - m.x
      const dz = meta[1] - m.z
      const dist = Math.hypot(dx, dz)
      if (dist > 0.03) {
        const v = (info.current.velocidadCiclo ?? velocidad) * ritmo
        const paso = Math.min(dist, v * dt) // mismo reloj que la animación; nunca pasa del destino
        m.x += (dx / dist) * paso
        m.z += (dz / dist) * paso
        if (alturaEn) m.y += (alturaEn(m.x, m.z) - m.y) * Math.min(1, dt * 10)
        // gira hacia donde camina
        let d = Math.atan2(dx, dz) - g.rotation.y
        d = Math.atan2(Math.sin(d), Math.cos(d))
        g.rotation.y += d * Math.min(1, dt * 8)
        if (!info.current.tieneCaminar) {
          // sin animación: pasos simulados (sube y baja, y se mece un poco)
          const t = s.clock.elapsedTime * 7
          g.position.y = Math.abs(Math.sin(t)) * 0.035
          g.rotation.z = Math.sin(t) * 0.035
        }
        if (!paseando) setPaseando(true)
        return
      }
      if (paseando) {
        setPaseando(false)
        g.position.y = 0
        g.rotation.z = 0
        if (saludarAlLlegar && aparecerEn && !yaSaludo.current) {
          yaSaludo.current = true
          setSaludando(true)
        }
        llegada.current?.()
      }
    }
    if (sentado) {
      // sentado mira al frente de su silla
      g.rotation.y += Math.atan2(Math.sin(-g.rotation.y), Math.cos(-g.rotation.y)) * Math.min(1, dt * 4)
      return
    }
    if (!hayModelo) g.position.y = Math.sin(s.clock.elapsedTime * 1.6) * 0.012
    else if (!info.current.tieneCaminar && !caminando) {
      // Modelo sin esqueleto: respira y se mece un poco al hablar, para que no parezca una estatua
      const t = s.clock.elapsedTime
      g.scale.y = 1 + Math.sin(t * 1.5) * 0.006
      g.rotation.z = hablando ? Math.sin(t * 2.4) * 0.018 : 0
      g.rotation.x = hablando ? Math.sin(t * 4.1) * 0.01 : 0
    }
    if (mirar) {
      // gira suavemente (solo en el eje vertical) hacia donde está la cabeza del visitante
      const cam = s.gl.xr.isPresenting ? s.gl.xr.getCamera() : s.camera
      cam.getWorldPosition(objetivo)
      g.parent.getWorldPosition(propia)
      g.parent.getWorldQuaternion(qPadre)
      const yawPadre = ePadre.setFromQuaternion(qPadre, 'YXZ').y
      const deseado = Math.atan2(objetivo.x - propia.x, objetivo.z - propia.z) - yawPadre
      let delta = deseado - g.rotation.y
      delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      g.rotation.y += delta * Math.min(1, dt * 3)
    }
  })

  const primitivas = <PrimitivasListas e={e} estilo={estilo} hablando={hablando} onListo={listo} />

  return (
    <group {...props}>
      <group ref={mover}>
        <group
          ref={cuerpo}
          onClick={(ev) => {
            if (!onClick) return
            ev.stopPropagation()
            onClick()
          }}
        >
          {hayModelo === null ? null : hayModelo ? (
            <Respaldo fallback={primitivas}>
              <Suspense fallback={null}>
                <Modelo
                  e={e}
                  hablando={hablando}
                  caminando={caminando || paseando}
                  bucle={paseando}
                  saludando={saludando}
                  sentado={sentado && !paseando}
                  ritmo={ritmo}
                  onSaludoFin={() => setSaludando(false)}
                  onListo={listo}
                />
              </Suspense>
            </Respaldo>
          ) : (
            primitivas
          )}
        </group>
        {children}
        {nombre && (
          <Billboard position={[0, 2.15, 0]}>
            <Text
              font={FONT_BOLD}
              fontSize={0.08}
              color="#F4F0E6"
              outlineWidth={0.006}
              outlineColor="#000"
              anchorX="center"
            >
              {nombre}
            </Text>
          </Billboard>
        )}
      </group>
    </group>
  )
}

function PrimitivasListas({ onListo, ...p }) {
  useEffect(() => {
    onListo(CAMINATA_SIMPLE)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <Primitivas {...p} />
}
