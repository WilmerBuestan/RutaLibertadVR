import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../store.js'
import { FONT } from '../fonts.js'

// Esfera negra pequeña pegada a la cabeza: funciona en pantalla y en VR. Se pone negra al cambiar de escena y
// mientras baja una foto 360° (con "Cargando…" delante de los ojos), para no ver la foto anterior.
const pos = new THREE.Vector3()
const giro = new THREE.Quaternion()
export default function Fade() {
  const mesh = useRef()
  const mat = useRef()
  const aviso = useRef()
  useFrame((state) => {
    const cam = state.gl.xr.isPresenting ? state.gl.xr.getCamera() : state.camera
    cam.getWorldPosition(pos)
    cam.getWorldQuaternion(giro)
    if (mesh.current) {
      mesh.current.position.copy(pos)
      mesh.current.quaternion.copy(giro)
    }
    const { fade, cargando } = useStore.getState()
    const objetivo = Math.max(fade, cargando ? 1 : 0)
    if (mat.current) {
      mat.current.opacity = THREE.MathUtils.lerp(mat.current.opacity, objetivo, 0.25)
      mesh.current.visible = mat.current.opacity > 0.01
    }
    if (aviso.current) aviso.current.visible = cargando && fade < 0.5
  })
  return (
    <group ref={mesh} frustumCulled={false}>
      <mesh renderOrder={1000} frustumCulled={false}>
        <sphereGeometry args={[0.4, 16, 16]} />
        <meshBasicMaterial ref={mat} color="black" side={THREE.BackSide} transparent opacity={0} depthTest={false} depthWrite={false} />
      </mesh>
      <Text ref={aviso} renderOrder={1001} material-depthTest={false} font={FONT} fontSize={0.025} position={[0, 0, -0.35]} color="#c9a45a" anchorX="center" anchorY="middle" visible={false}>
        Cargando…
      </Text>
    </group>
  )
}
