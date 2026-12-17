// Planta de la Sala de la Libertad: un salón rectangular de casa colonial quiteña (paredes gruesas de adobe
// encaladas, zócalo pintado, vigas de madera en el techo, ventanas hondas con postigos).
//
//            frente (z = -LARGO/2): las cinco puertas de los sitios
//   izquierda: puerta bonus y ventanas          derecha: salida, ventanas y el cráneo de Sucre
//            atrás (z = +LARGO/2): la galería de cuadros, con más cuadros en el fondo de los lados
//
// El visitante empieza en el centro mirando al frente (-Z). Cada cosa colgada o apoyada en una pared se ubica con
// enPared(pared, s, dentro, y): s es el corrimiento a lo largo de la pared, de izquierda a derecha visto desde el
// centro de la sala; dentro, cuánto se separa de la pared hacia la sala. El objeto queda mirando a la sala (+Z local).
import * as THREE from 'three'
import { ANCHO_SALA, LARGO_SALA } from './escala.js'

export const MEDIO_X = ANCHO_SALA / 2
export const MEDIO_Z = LARGO_SALA / 2
export const GROSOR_PARED = 0.55 // adobe: las ventanas quedan hondas

const PAREDES = {
  // centro de la pared, giro (para que +Z local mire a la sala) y hacia dónde crece s
  frente: { x: 0, z: -MEDIO_Z, giro: 0, sx: 1, sz: 0, largo: ANCHO_SALA },
  derecha: { x: MEDIO_X, z: 0, giro: -Math.PI / 2, sx: 0, sz: 1, largo: LARGO_SALA },
  atras: { x: 0, z: MEDIO_Z, giro: Math.PI, sx: -1, sz: 0, largo: ANCHO_SALA },
  izquierda: { x: -MEDIO_X, z: 0, giro: Math.PI / 2, sx: 0, sz: -1, largo: LARGO_SALA },
}
export const NOMBRES_PAREDES = Object.keys(PAREDES)
export const largoPared = (pared) => PAREDES[pared].largo

/** { position: [x, y, z], rotation: [0, giro, 0] } de algo en una pared */
export function enPared(pared, s, dentro = 0, y = 0) {
  const p = PAREDES[pared]
  const n = [Math.sin(p.giro), Math.cos(p.giro)] // normal hacia la sala
  return {
    position: [p.x + p.sx * s + n[0] * dentro, y, p.z + p.sz * s + n[1] * dentro],
    rotation: [0, p.giro, 0],
  }
}
/** Lo mismo, como matriz (para unir copias de un modelo en una malla) */
export function matrizEnPared(pared, s, dentro = 0, y = 0) {
  const { position, rotation } = enPared(pared, s, dentro, y)
  return new THREE.Matrix4().makeRotationY(rotation[1]).setPosition(...position)
}
/** Punto del piso [x, z] frente a la pared */
export function pisoEnPared(pared, s, dentro) {
  const { position } = enPared(pared, s, dentro)
  return [position[0], position[2]]
}

// ---- Dónde va cada cosa ----
export const PUERTAS = [-4.8, -2.4, 0, 2.4, 4.8].map((s) => ({ pared: 'frente', s })) // sitios 1 a 5
export const PUERTA_BONUS = { pared: 'izquierda', s: MEDIO_Z - 2.5 }
export const PUERTA_SALIDA = { pared: 'derecha', s: -(MEDIO_Z - 2.5) }
// Ventanas en la mitad de adelante de los lados: a la izquierda dan a la calle; a la derecha, al patio
export const VENTANAS = [
  { pared: 'izquierda', s: 3.0, vista: 0.11 },
  { pared: 'izquierda', s: -0.6, vista: 0.31 },
  { pared: 'derecha', s: -3.0, vista: 0.56 },
  { pared: 'derecha', s: 0.6, vista: 0.85 },
]
// Galería: los cuadros de MUSEO_CUADROS, en su orden, del lado derecho al izquierdo pasando por atrás
const LUGARES_CUADROS = [
  { pared: 'derecha', s: 3.2 },
  { pared: 'derecha', s: 5.8 },
  ...[-4.4, -2.2, 0, 2.2, 4.4].map((s) => ({ pared: 'atras', s })),
  { pared: 'izquierda', s: -5.8 },
  { pared: 'izquierda', s: -3.2 },
]
export const lugarCuadro = (i) => LUGARES_CUADROS[i] ?? { pared: 'atras', s: 0 }
export const VITRINA_CRANEO = { pared: 'derecha', s: -1.2, dentro: 1.5 }
