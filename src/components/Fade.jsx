import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../store.js'

// Esfera negra pequeña pegada a la cabeza: funciona en pantalla y en VR.
export default function Fade() {
  const mesh = useRef()
  const mat = useRef()
  const pos = new THREE.Vector3()
  useFrame((state) => {
    const cam = state.gl.xr.isPresenting ? state.gl.xr.getCamera() : state.camera
    cam.getWorldPosition(pos)
    if (mesh.current) mesh.current.position.copy(pos)
    const objetivo = useStore.getState().fade
    if (mat.current) {
      mat.current.opacity = THREE.MathUtils.lerp(mat.current.opacity, objetivo, 0.25)
      mesh.current.visible = mat.current.opacity > 0.01
    }
  })
  return (
    <mesh ref={mesh} renderOrder={1000} frustumCulled={false}>
      <sphereGeometry args={[0.4, 16, 16]} />
      <meshBasicMaterial
        ref={mat}
        color="black"
        side={THREE.BackSide}
        transparent
        opacity={0}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  )
}
