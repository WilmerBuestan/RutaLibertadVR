import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { XROrigin, useXR, useXRControllerLocomotion } from '@react-three/xr'
import * as THREE from 'three'
import { ALTURA_CAMARA } from '../escala.js'

// Movimiento del visitante.
//  - Gafas: joystick izquierdo para caminar, joystick derecho para girar a saltos de 30°
//    (el giro a saltos marea menos que el giro suave).
//  - Computador: W A S D o flechas para caminar; arrastrar con el mouse para mirar.
// `radio` es hasta dónde se puede alejar del centro (0 = no se mueve).
// `obstaculos`: círculos { x, z, r } del piso (columnas, bancas, vitrinas...) y paredes { ax, az, bx, bz, r }. Se empuja
// la cabeza fuera de ellos; en las gafas se corre el origen, así también vale si caminas de verdad en tu cuarto.
// `alturaPiso(x, z)`: altura del piso donde estás (en el museo: la plataforma, las gradas y la plaza, más abajo).

const VELOCIDAD = 1.6 // m/s
const CORRER = 2.6 // con Shift (computador) se corre: 1,6 × 2,6 ≈ 4,2 m/s

const teclas = new Set()
const ADELANTE = ['KeyW', 'ArrowUp']
const ATRAS = ['KeyS', 'ArrowDown']
const IZQ = ['KeyA', 'ArrowLeft']
const DER = ['KeyD', 'ArrowRight']
const algun = (lista) => lista.some((k) => teclas.has(k))
const RAPIDO = ['ShiftLeft', 'ShiftRight']

// Devuelve cuánto hay que correr (en x, z) el punto p para sacarlo de los obstáculos
const corr = { x: 0, z: 0 }
function salirDeObstaculos(px, pz, obstaculos) {
  corr.x = 0
  corr.z = 0
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    for (const o of obstaculos) {
      // círculo { x, z, r } o pared { ax, az, bx, bz, r }: se mide al punto más cercano de la pared
      let cx = o.x
      let cz = o.z
      if (o.ax !== undefined) {
        const sx = o.bx - o.ax
        const sz = o.bz - o.az
        const t = Math.max(0, Math.min(1, ((px + corr.x - o.ax) * sx + (pz + corr.z - o.az) * sz) / (sx * sx + sz * sz)))
        cx = o.ax + sx * t
        cz = o.az + sz * t
      }
      const dx = px + corr.x - cx
      const dz = pz + corr.z - cz
      const d = Math.hypot(dx, dz)
      if (d < o.r && d > 1e-6) {
        corr.x += (dx / d) * (o.r - d)
        corr.z += (dz / d) * (o.r - d)
      }
    }
  }
  return corr
}

// caja: { x0, x1, z0, z1 } rectángulo donde se puede caminar (en el museo: la plaza, hasta las veredas)
function limitar(v, radio, caja) {
  if (caja) {
    v.x = THREE.MathUtils.clamp(v.x, caja.x0, caja.x1)
    v.z = THREE.MathUtils.clamp(v.z, caja.z0, caja.z1)
    return
  }
  const d = Math.hypot(v.x, v.z)
  if (d > radio) {
    v.x *= radio / d
    v.z *= radio / d
  }
}

// inicio: [x, z] donde aparece el visitante al entrar a la escena (por defecto, el centro)
export default function Jugador({ radio = 0, caja = null, escena, obstaculos = [], alturaPiso = null, inicio = null }) {
  const origen = useRef()
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
  const controls = useThree((s) => s.controls)
  const enVR = useXR((s) => s.session != null)
  const tmp = useRef(new THREE.Vector3()).current
  const der = useRef(new THREE.Vector3()).current

  useXRControllerLocomotion(origen, radio > 0 ? { speed: VELOCIDAD } : false, { type: 'snap', degrees: 30 }, 'left')

  // Teclado (solo escritorio)
  useEffect(() => {
    const abajo = (e) => teclas.add(e.code)
    const arriba = (e) => teclas.delete(e.code)
    const limpiar = () => teclas.clear()
    window.addEventListener('keydown', abajo)
    window.addEventListener('keyup', arriba)
    window.addEventListener('blur', limpiar)
    return () => {
      window.removeEventListener('keydown', abajo)
      window.removeEventListener('keyup', arriba)
      window.removeEventListener('blur', limpiar)
    }
  }, [])

  const piso = useRef(0)
  // Al cambiar de escena se vuelve al centro (o a inicio)
  const [ix, iz] = inicio ?? [0, 0]
  useEffect(() => {
    const y = alturaPiso ? alturaPiso(ix, iz) : 0
    piso.current = y
    origen.current?.position.set(ix, y, iz)
    if (controls) {
      tmp.set(camera.position.x - ix, camera.position.y - ALTURA_CAMARA - y, camera.position.z - iz)
      camera.position.sub(tmp)
      controls.target.sub(tmp)
      controls.update()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escena, controls, camera, tmp, ix, iz])

  // Sube o baja al visitante según el piso (suave, como bajar gradas)
  const subirBajar = () => {
    if (enVR) camera.getWorldPosition(tmp)
    else tmp.copy(camera.position)
    const meta = alturaPiso(tmp.x, tmp.z)
    const antes = piso.current
    piso.current += (meta - piso.current) * 0.25
    const d = piso.current - antes
    if (Math.abs(d) < 1e-5) return
    if (enVR) {
      if (origen.current) origen.current.position.y = piso.current
    } else if (controls) {
      camera.position.y += d
      controls.target.y += d
      controls.update()
    }
  }

  useFrame((_, dt) => {
    if (window.__store) {
      // ?debug: cámara y "mirar hacia un punto" para las pruebas
      window.__camara = camera
      window.__escena = scene
      window.__mirar = (x, y, z) => {
        if (!controls) return
        tmp.set(x, y, z).sub(camera.position).normalize().multiplyScalar(0.01)
        controls.target.copy(camera.position).add(tmp)
        controls.update()
      }
    }
    if (origen.current) limitar(origen.current.position, radio, caja)
    if (alturaPiso) subirBajar()
    if (enVR && origen.current && obstaculos.length) {
      // en las gafas: la cabeza manda (puede estar lejos del origen si caminas en tu cuarto)
      camera.getWorldPosition(tmp)
      const c = salirDeObstaculos(tmp.x, tmp.z, obstaculos)
      origen.current.position.x += c.x
      origen.current.position.z += c.z
    }
    if (enVR || !controls || radio <= 0) return
    // computador: se empuja después de caminar, para no quedar metido un paso dentro del obstáculo
    const empujar = () => {
      if (!obstaculos.length) return
      const c = salirDeObstaculos(camera.position.x, camera.position.z, obstaculos)
      if (c.x || c.z) {
        camera.position.x += c.x
        camera.position.z += c.z
        controls.target.x += c.x
        controls.target.z += c.z
        controls.update()
      }
    }
    const f = (algun(ADELANTE) ? 1 : 0) - (algun(ATRAS) ? 1 : 0)
    const l = (algun(DER) ? 1 : 0) - (algun(IZQ) ? 1 : 0)
    if (!f && !l) return empujar()
    camera.getWorldDirection(tmp)
    tmp.y = 0
    tmp.normalize()
    der.crossVectors(tmp, camera.up).normalize()
    tmp.multiplyScalar(f).addScaledVector(der, l).normalize().multiplyScalar(VELOCIDAD * (algun(RAPIDO) ? CORRER : 1) * Math.min(dt, 0.1))
    const antes = camera.position.clone()
    camera.position.add(tmp)
    limitar(camera.position, radio, caja)
    controls.target.add(camera.position.clone().sub(antes))
    controls.update()
    empujar()
  })

  return <XROrigin ref={origen} />
}
