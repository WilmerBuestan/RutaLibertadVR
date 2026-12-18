import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DZ } from '../edificio.js'
import { PLAZA_DATOS } from '../plaza.js'
import { mate } from '../mate.js'

// Árboles de los jardines de la Plaza Grande. Modelos del paquete «Gravel rally tree pack» (juego de verano), sacados
// con scripts/arboles-plaza.py; las posiciones las escribe scripts/calle-museo.py en plaza.json. Cada tipo de árbol
// se dibuja con InstancedMesh: una llamada por material aunque haya muchos árboles.
const RUTA = `${import.meta.env.BASE_URL}modelos/arboles.glb`
const TIPOS = ['roble', 'carpe', 'acacia']
const ALTO_MODELO = { roble: 11.2, carpe: 9.2, acacia: 11.3 }

export default function Arboles() {
  const { scene } = useGLTF(RUTA)
  const mallas = useMemo(() => {
    const lista = []
    TIPOS.forEach((tipo, t) => {
      const puestos = PLAZA_DATOS.arboles.filter((a) => a[3] === t)
      const nodo = scene.getObjectByName(tipo)
      if (!nodo || !puestos.length) return
      const m = new THREE.Matrix4()
      const partes = []
      nodo.traverse((o) => o.isMesh && partes.push(o))
      partes.forEach((p) => {
        const im = new THREE.InstancedMesh(p.geometry, mate(p.material, 1.3), puestos.length)
        puestos.forEach(([x, z, alto], i) => {
          // un poco más chicos que el modelo (los de la plaza son de 7 a 10 m) y girados al azar
          const s = (alto + 1.5) / ALTO_MODELO[tipo]
          const giro = (x * 7.3 + z * 3.1) % (Math.PI * 2)
          m.compose(
            new THREE.Vector3(x, PLAZA_DATOS.cesped, z + DZ),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro),
            new THREE.Vector3(s, s, s),
          )
          im.setMatrixAt(i, m)
        })
        im.raycast = () => null
        im.computeBoundingSphere()
        lista.push(im)
      })
    })
    return lista
  }, [scene])
  return (
    <group>
      {mallas.map((im) => (
        <primitive key={im.uuid} object={im} />
      ))}
    </group>
  )
}

useGLTF.preload(RUTA)
