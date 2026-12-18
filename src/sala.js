// Dónde va cada cosa del museo dentro del edificio (planta en src/data/planta.json, ver docs/EDIFICIO.md).
//
//                       N: Puerta 3 (Templo de la Patria)
//        NO: Puerta 2 (Casa de Sucre)        NE: Puerta 4 (Cima de la Libertad)
//  O: Galerías de la Memoria    ROTONDA (pedestal con el mapa)    E: Armería (sala de armas; al fondo, espada y cráneo)
//        SO: Puerta 1 (Museo de Cera)        SE: Puerta 5 (Rucu Pichincha)
//                       S: Vestíbulo (bonus, tienda, baños, control) y el portón a la plaza
//
// El visitante empieza en la rotonda, al sur del pedestal, mirando al norte (src/edificio.js, DZ).
// Cada cosa colgada o apoyada en una pared se ubica con enPared(pared, s, dentro, y): s es el corrimiento a lo largo
// de la pared, de izquierda a derecha mirándola desde la sala; dentro, cuánto se separa de la pared hacia la sala.
// El objeto queda mirando a la sala (+Z local).
import * as THREE from 'three'
import { planta, DZ } from './edificio.js'

const AP = planta.rotonda.apotema
const { galerias: GA, armeria: AR, vestibulo: VE } = planta

// Pared: punto de su cara (x, z de la planta) y hacia dónde mira la sala (nx, nz)
const pared = (x, z, nx, nz) => {
  const giro = Math.atan2(nx, nz)
  return { x, z: z + DZ, giro, sx: Math.cos(giro), sz: -Math.sin(giro) }
}
const PAREDES = {
  galeriasOeste: pared(GA.x0, 0, 1, 0),
  galeriasNorte: pared((GA.x0 + GA.x1) / 2, GA.z0, 0, 1),
  galeriasSur: pared((GA.x0 + GA.x1) / 2, GA.z1, 0, -1),
  galeriasEste: pared(GA.x1, 0, -1, 0),
  armeriaEste: pared(AR.x1, 0, -1, 0),
  armeriaNorte: pared((AR.x0 + AR.x1) / 2, AR.z0, 0, 1),
  armeriaSur: pared((AR.x0 + AR.x1) / 2, AR.z1, 0, -1),
  armeriaOeste: pared(AR.x0, 0, 1, 0),
  vestibuloNorte: pared(0, VE.z0, 0, 1),
  vestibuloSur: pared(0, VE.z1, 0, -1),
  vestibuloEste: pared(VE.x1, (VE.z0 + VE.z1) / 2, -1, 0),
  vestibuloOeste: pared(VE.x0, (VE.z0 + VE.z1) / 2, 1, 0),
}
// Las ocho caras de la rotonda: rotonda-n, rotonda-ne, ...
for (const [k, c] of Object.entries(planta.rotonda.caras)) {
  const a = THREE.MathUtils.degToRad(c.angulo)
  PAREDES[`rotonda-${k}`] = pared(AP * Math.cos(a), AP * Math.sin(a), -Math.cos(a), -Math.sin(a))
}

/** { position: [x, y, z], rotation: [0, giro, 0] } de algo en una pared */
export function enPared(nombre, s, dentro = 0, y = 0) {
  const p = PAREDES[nombre]
  const n = [Math.sin(p.giro), Math.cos(p.giro)] // normal hacia la sala
  return {
    position: [p.x + p.sx * s + n[0] * dentro, y, p.z + p.sz * s + n[1] * dentro],
    rotation: [0, p.giro, 0],
  }
}
/** Lo mismo, como matriz (para unir copias de un modelo en una malla) */
export function matrizEnPared(nombre, s, dentro = 0, y = 0) {
  const { position, rotation } = enPared(nombre, s, dentro, y)
  return new THREE.Matrix4().makeRotationY(rotation[1]).setPosition(...position)
}
/** Punto del piso [x, z] frente a la pared */
export function pisoEnPared(nombre, s, dentro) {
  const { position } = enPared(nombre, s, dentro)
  return [position[0], position[2]]
}
/** Punto de la planta (x, z) en la escena */
export const enPlanta = (x, z) => [x, z + DZ]

// ---- Rotonda: los cinco portales, de la Puerta 1 a la 5 en el sentido del reloj desde el suroeste ----
export const PUERTAS = ['so', 'no', 'n', 'ne', 'se'].map((c) => ({ pared: `rotonda-${c}`, s: 0 }))
// Letreros sobre los pasos con arco
export const LETREROS = [
  { pared: 'rotonda-o', texto: 'Galerías de la Memoria' },
  { pared: 'rotonda-e', texto: 'Armería' },
  { pared: 'rotonda-s', texto: 'Vestíbulo · Salida' },
]
export const PEDESTAL = { x: planta.pedestal.x, z: planta.pedestal.z + DZ, radio: planta.pedestal.radio, alto: 1.0 }

// ---- Vestíbulo ----
export const PUERTA_BONUS = { pared: 'vestibuloNorte', s: -3.1 }
export const PORTON = { pared: 'vestibuloSur', s: 0 }
// Salón de época (escaneo 3D, Salon.jsx): se entra desde el vestíbulo, junto a los baños
export const PUERTA_SALON = { pared: 'vestibuloOeste', s: 3.0 }
export const PUERTAS_CERRADAS = [
  { pared: 'vestibuloEste', s: -2.0, titulo: 'Tienda' },
  { pared: 'vestibuloEste', s: 2.6, titulo: 'Sala de control' },
  { pared: 'vestibuloOeste', s: 0, titulo: 'Baños' },
]
// Calderón entra desde el centro del vestíbulo
export const ENTRADA_GUIA = enPlanta(0, (VE.z0 + VE.z1) / 2)
// Al abrir la app el visitante aparece en la calle, frente a las gradas del museo, mirando al portón (al norte).
// Calderón lo espera al pie de las gradas y entra con él: portón, vestíbulo y la rotonda (Guia en Museo.jsx).
const G = planta.gradas
export const LLEGADA_PLAZA = enPlanta(0, G.z1 + 5.8)
export const CAMINO_GUIA = [
  enPlanta(1.1, G.z1 + 1.4), // al pie de las gradas, donde espera
  enPlanta(0.4, G.z0 - 0.3), // en el portón
  enPlanta(0.3, (VE.z0 + VE.z1) / 2), // en el vestíbulo
]

// ---- Galerías de la Memoria: cuadros y nichos de los personajes ----
// Cuadros, en el orden de MUSEO_CUADROS (sitios.js): cada uno junto a su personaje cuando se puede
const LUGARES_CUADROS = {
  'museo-primer-grito': { pared: 'galeriasNorte', s: 4.75 },
  'museo-bolivar': { pared: 'galeriasNorte', s: -0.85 },
  'museo-carta-bolivar': { pared: 'galeriasNorte', s: 0.85 },
  'museo-sucre': { pared: 'galeriasSur', s: -4.75 },
  'museo-carta-sucre': { pared: 'galeriasSur', s: -0.85 },
  'museo-carcelen': { pared: 'galeriasSur', s: 0.85 },
  'museo-pichincha': { pared: 'galeriasEste', s: -3.9 },
  'museo-albion': { pared: 'galeriasEste', s: 3.9 },
  'museo-calderon': { pared: 'vestibuloNorte', s: 3.1 }, // el retrato del guía, en el vestíbulo
}
export const lugarCuadro = (id) => LUGARES_CUADROS[id] ?? { pared: 'galeriasEste', s: 0 }
// Nichos del muro oeste, de norte a sur: Bolívar y Manuela, Sucre y Mariana
const nicho = (i) => ({ pared: 'galeriasOeste', s: -planta.nichos[i].z, dentro: 1.0 })
export const NICHOS = { bolivar: nicho(0), manuela: nicho(1), sucre: nicho(2), mariana: nicho(3) }
// Por dónde pasea cada personaje en las Galerías (x, z de la planta): sale de su nicho, va a su cuadro y da una
// vuelta por su mitad de la sala, sin pasar por las bancas, el busto del centro ni la entrada. Ida y vuelta.
export const PASEOS = {
  bolivar: [[-17.2, -4.5], [-12.4, -4.6], [-18.9, -2.3]],
  manuela: [[-16.3, -1.2], [-19.2, -3.3], [-13.4, -4.0]],
  sucre: [[-16.3, 1.2], [-19.2, 3.2], [-12.6, 4.6]],
  mariana: [[-17.2, 4.5], [-14.4, 4.7], [-19.6, 2.3]],
}
export const TITULO_GALERIAS = { pared: 'galeriasEste', s: 0, y: 4.0 }
export const BANCAS = [
  { position: [(GA.x0 + GA.x1) / 2 + 1.5, 0, -2.3 + DZ], rotation: [0, Math.PI / 2, 0] },
  { position: [(GA.x0 + GA.x1) / 2 + 1.5, 0, 2.3 + DZ], rotation: [0, Math.PI / 2, 0] },
]

// ---- Armería: primero la sala de armas (Armeria.jsx) y, por su puerta del fondo, la espada de Bolívar mirando a
// quien entra y el cráneo en la bóveda ----
export const LUGAR_ESPADA = { position: [19.3, 0, 4.2 + DZ], giro: -Math.PI / 2 }
export const VITRINA_CRANEO = { pared: 'armeriaEste', s: 0, dentro: 1.3 }
