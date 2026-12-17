import { useMemo } from 'react'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { FONT, FONT_BOLD } from '../fonts.js'
import { Panel } from './ui3d.jsx'
import { enPared } from '../sala.js'

// Armería (ala este del museo): un cañón, armeros con fusiles, sables cruzados y tres maniquíes con uniformes de la
// época. Son representaciones hechas con formas simples (Claude), para reemplazarlas por modelos cuando haya.
// La espada de Bolívar y el cráneo de Sucre (en la bóveda) están en SalaMobiliario.jsx.

const mat = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const M = {
  bronce: mat('#6b5230', 0.45, 0.6),
  hierro: mat('#2a2622', 0.5, 0.6),
  madera: mat('#5a3c22'),
  maderaOscura: mat('#3a2614'),
  acero: mat('#b8bcc0', 0.3, 0.8),
  dorado: mat('#c9a45a', 0.4, 0.7),
  negro: mat('#15140f', 0.6),
  blanco: mat('#ece6d6'),
  cabeza: mat('#c9b08a', 0.6),
}

// Dónde va cada cosa (paredes de src/sala.js)
const CANON = { pared: 'armeriaNorte', s: 1.6, dentro: 1.5 }
const ARMEROS = [
  { pared: 'armeriaNorte', s: -3.6, dentro: 0.22 },
  { pared: 'armeriaNorte', s: 5.0, dentro: 0.22 },
]
const PANOPLIAS = [
  { pared: 'armeriaOeste', s: 3.9 },
  { pared: 'armeriaOeste', s: -3.9 },
]
const UNIFORMES = [
  { s: 3.6, nombre: 'Soldado patriota', casaca: '#1f3a6b', vivo: '#b5262b', pantalon: '#e8e2d0', pluma: '#b5262b' },
  { s: 0, nombre: 'Batallón Albión', casaca: '#a3262a', vivo: '#1f2a4a', pantalon: '#e8e2d0', pluma: '#ece6d6' },
  { s: -3.6, nombre: 'Soldado realista', casaca: '#ddd6c4', vivo: '#8a1f2a', pantalon: '#ddd6c4', pluma: '#8a1f2a' },
].map((u) => ({ ...u, pared: 'armeriaSur', dentro: 0.9 }))

const CUERPO = 0.25
export const OBSTACULOS_ARMERIA = (() => {
  const o = []
  const circulo = (l, r, lado = 0, frente = 0) => {
    const { position: p, rotation } = enPared(l.pared, l.s, l.dentro ?? 0)
    const g = rotation[1]
    o.push({
      x: p[0] + lado * Math.cos(g) + frente * Math.sin(g),
      z: p[2] - lado * Math.sin(g) + frente * Math.cos(g),
      r: r + CUERPO,
    })
  }
  circulo(CANON, 0.6, 0, -0.3)
  circulo(CANON, 0.4, 0, 0.7)
  ARMEROS.forEach((a) => [-0.6, 0, 0.6].forEach((l) => circulo(a, 0.2, l, 0.1)))
  UNIFORMES.forEach((u) => circulo(u, 0.35))
  return o
})()

function Canon() {
  return (
    <group {...enPared(CANON.pared, CANON.s, CANON.dentro)}>
      {/* cureña */}
      <mesh position={[0, 0.42, -0.3]} rotation={[0.12, 0, 0]} material={M.madera}>
        <boxGeometry args={[0.5, 0.22, 1.5]} />
      </mesh>
      {[-0.36, 0.36].map((x) => (
        <group key={x} position={[x, 0.45, 0.05]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={M.madera}>
            <cylinderGeometry args={[0.45, 0.45, 0.08, 20]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={M.hierro}>
            <torusGeometry args={[0.45, 0.025, 6, 24]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.45, 0.05]} rotation={[0, 0, Math.PI / 2]} material={M.hierro}>
        <cylinderGeometry args={[0.04, 0.04, 0.9, 8]} />
      </mesh>
      {/* tubo de bronce, apuntando a la sala */}
      <group position={[0, 0.66, 0.1]} rotation={[Math.PI / 2 - 0.06, 0, 0]}>
        <mesh material={M.bronce}>
          <cylinderGeometry args={[0.11, 0.16, 1.7, 20]} />
        </mesh>
        <mesh position={[0, 0.86, 0]} material={M.bronce}>
          <cylinderGeometry args={[0.14, 0.14, 0.08, 20]} />
        </mesh>
        <mesh position={[0, -0.88, 0]} material={M.bronce}>
          <sphereGeometry args={[0.13, 14, 10]} />
        </mesh>
      </group>
      {/* balas */}
      {[[-0.5, 0.75], [-0.32, 0.8], [-0.41, 0.95]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.07, z]} material={M.hierro}>
          <sphereGeometry args={[0.07, 10, 8]} />
        </mesh>
      ))}
    </group>
  )
}

// Fusil de chispa parado: culata de madera, cañón de hierro y bayoneta
function Fusil(props) {
  return (
    <group {...props}>
      <mesh position={[0, 0.25, 0]} material={M.madera}>
        <boxGeometry args={[0.05, 0.5, 0.11]} />
      </mesh>
      <mesh position={[0, 0.85, 0.02]} material={M.madera}>
        <boxGeometry args={[0.04, 0.75, 0.05]} />
      </mesh>
      <mesh position={[0, 0.95, -0.01]} material={M.hierro}>
        <cylinderGeometry args={[0.012, 0.014, 1.0, 6]} />
      </mesh>
      <mesh position={[0, 1.6, -0.01]} material={M.acero}>
        <coneGeometry args={[0.012, 0.32, 4]} />
      </mesh>
    </group>
  )
}

function Armero({ pared, s, dentro }) {
  return (
    <group {...enPared(pared, s, dentro)}>
      <mesh position={[0, 0.06, 0.1]} material={M.maderaOscura}>
        <boxGeometry args={[1.7, 0.12, 0.3]} />
      </mesh>
      <mesh position={[0, 1.25, 0.03]} material={M.maderaOscura}>
        <boxGeometry args={[1.7, 0.1, 0.16]} />
      </mesh>
      {[-0.82, 0.82].map((x) => (
        <mesh key={x} position={[x, 0.7, 0.05]} material={M.maderaOscura}>
          <boxGeometry args={[0.08, 1.4, 0.2]} />
        </mesh>
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <Fusil key={i} position={[-0.6 + i * 0.2, 0.12, 0.13]} rotation={[-0.08, 0, 0]} />
      ))}
    </group>
  )
}

// Dos sables cruzados sobre un escudo de madera
function Panoplia({ pared, s }) {
  return (
    <group {...enPared(pared, s, 0.04, 2.3)}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={M.maderaOscura}>
        <cylinderGeometry args={[0.32, 0.32, 0.04, 24]} />
      </mesh>
      {[-1, 1].map((k) => (
        <group key={k} rotation={[0, 0, k * 0.75]} position={[0, 0, 0.04]}>
          <mesh position={[0, 0.1, 0]} material={M.acero}>
            <boxGeometry args={[0.035, 0.9, 0.008]} />
          </mesh>
          <mesh position={[0, -0.4, 0]} material={M.dorado}>
            <boxGeometry args={[0.16, 0.03, 0.03]} />
          </mesh>
          <mesh position={[0, -0.48, 0]} material={M.negro}>
            <cylinderGeometry args={[0.018, 0.018, 0.13, 6]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// Maniquí con uniforme: casaca con vivos, correajes blancos cruzados, pantalón, botas y chacó con pluma
function Uniforme({ pared, s, dentro, nombre, casaca, vivo, pantalon, pluma }) {
  const m = useMemo(() => ({ casaca: mat(casaca), vivo: mat(vivo), pantalon: mat(pantalon), pluma: mat(pluma) }), [casaca, vivo, pantalon, pluma])
  return (
    <group {...enPared(pared, s, dentro)}>
      <mesh position={[0, 0.03, 0]} material={M.maderaOscura}>
        <cylinderGeometry args={[0.3, 0.32, 0.06, 20]} />
      </mesh>
      {[-0.09, 0.09].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.27, 0]} material={M.negro}>
            <cylinderGeometry args={[0.065, 0.07, 0.42, 10]} />
          </mesh>
          <mesh position={[x, 0.75, 0]} material={m.pantalon}>
            <cylinderGeometry args={[0.08, 0.07, 0.55, 10]} />
          </mesh>
        </group>
      ))}
      {/* casaca y faldones */}
      <mesh position={[0, 1.22, 0]} material={m.casaca}>
        <cylinderGeometry args={[0.2, 0.17, 0.58, 14]} />
      </mesh>
      <mesh position={[0, 0.88, -0.1]} rotation={[0.12, 0, 0]} material={m.casaca}>
        <boxGeometry args={[0.3, 0.42, 0.04]} />
      </mesh>
      <mesh position={[0, 1.53, 0]} material={m.vivo}>
        <cylinderGeometry args={[0.09, 0.11, 0.07, 12]} />
      </mesh>
      {/* correajes cruzados y botones */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[0, 1.22, 0.165]} rotation={[0, 0, k * 0.6]} material={M.blanco}>
          <boxGeometry args={[0.04, 0.62, 0.01]} />
        </mesh>
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} position={[0.06, 1.42 - i * 0.09, 0.172]} material={M.dorado}>
          <sphereGeometry args={[0.012, 6, 4]} />
        </mesh>
      ))}
      {/* mangas con bocamanga */}
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.24, 1.45, 0]} rotation={[0, 0, k * 0.1]}>
          <mesh position={[0, -0.27, 0]} material={m.casaca}>
            <cylinderGeometry args={[0.06, 0.055, 0.54, 10]} />
          </mesh>
          <mesh position={[0, -0.52, 0]} material={m.vivo}>
            <cylinderGeometry args={[0.062, 0.062, 0.07, 10]} />
          </mesh>
          <mesh position={[0, 0.02, 0]} material={m.vivo}>
            <boxGeometry args={[0.13, 0.03, 0.13]} />
          </mesh>
        </group>
      ))}
      {/* cabeza de maniquí y chacó */}
      <mesh position={[0, 1.67, 0]} scale={[1, 1.2, 1]} material={M.cabeza}>
        <sphereGeometry args={[0.1, 14, 10]} />
      </mesh>
      <mesh position={[0, 1.86, 0]} material={M.negro}>
        <cylinderGeometry args={[0.12, 0.105, 0.2, 14]} />
      </mesh>
      <mesh position={[0, 1.8, 0.1]} material={M.negro}>
        <boxGeometry args={[0.18, 0.02, 0.08]} />
      </mesh>
      <mesh position={[0, 1.86, 0.113]} material={M.dorado}>
        <circleGeometry args={[0.035, 12]} />
      </mesh>
      <mesh position={[0, 2.03, 0.02]} material={m.pluma}>
        <cylinderGeometry args={[0.025, 0.012, 0.16, 8]} />
      </mesh>
      {/* placa */}
      <group position={[0, 0.55, 0.5]} rotation={[-0.6, 0, 0]}>
        <Panel ancho={0.6} alto={0.16} radio={0.03} opacidad={0.85} position={[0, 0, -0.005]} />
        <Text renderOrder={2} font={FONT_BOLD} fontSize={0.045} position={[0, 0.025, 0]} color="#E8B84A" anchorX="center" anchorY="middle">
          {nombre}
        </Text>
        <Text renderOrder={2} font={FONT} fontSize={0.03} position={[0, -0.035, 0]} color="#F4F0E6" anchorX="center" anchorY="middle">
          Representación · 1822
        </Text>
      </group>
    </group>
  )
}

export default function Armeria() {
  return (
    <group>
      <Canon />
      {ARMEROS.map((a) => (
        <Armero key={a.s} {...a} />
      ))}
      {PANOPLIAS.map((p) => (
        <Panoplia key={p.s} {...p} />
      ))}
      {UNIFORMES.map((u) => (
        <Uniforme key={u.nombre} {...u} />
      ))}
    </group>
  )
}
