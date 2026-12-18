// Locuciones: qué dice cada voz y cómo se llama su audio grabado (public/audio/<clave>.mp3).
// Lo usan la app (src/voz.js) y el script `npm run guion-audio`, que arma la lista para grabar.
// Voces: 'guia' = Abdón Calderón; 'sucre' = el Mariscal, en su casa; 'relator' = voz en off de puntos, cuadros y llegadas.

import { SITIOS, FRASES, BIENVENIDA, CIERRE, MUSEO_CUADROS, BONUS, SUCRE_MUSEO, MARIANA_MUSEO, MANUELA_MUSEO, ESPADA_BOLIVAR, CRANEO_SUCRE, MAQUETA_ROTONDA } from './sitios.js'

const L = (clave, voz, texto) => ({ clave, voz, texto })

export const loc = {
  frase: (k) => L(`frase-${k}`, 'guia', FRASES[k]),
  bienvenida: (i) => L(`bienvenida-${i + 1}`, 'guia', BIENVENIDA[i]),
  cierre: (i) => L(`cierre-${i + 1}`, 'guia', CIERRE[i]),
  llegada: (s) => L(`${s.id}-llegada`, 'relator', `${s.nombre}. ${s.lugar}.`),
  // Al pasar a otra sala de un recorrido: el narrador de la sala (o del sitio) dice su intro, o el relator dice el nombre
  sala: (s, sala) =>
    sala.intro
      ? L(`${s.id}-${sala.id}-llegada`, sala.narrador?.voz ?? s.narrador?.voz ?? 'guia', sala.intro)
      : L(`${s.id}-${sala.id}-llegada`, 'relator', `${sala.nombre}.`),
  // Primera línea al entrar a un sitio: la frase fija de entrada, dicha por el narrador del sitio
  entrada: (s) => (s.narrador ? L(`${s.id}-entrada`, s.narrador.voz, FRASES.entrada) : loc.frase('entrada')),
  narracion: (s, i) => L(`${s.id}-narracion-${i + 1}`, s.narrador?.voz ?? 'guia', s.narracion[i]),
  pregunta: (s, q) => {
    const p = s.preguntas[q]
    const opciones = p.opciones.map((o, i) => `${i + 1}: ${o}`).join('. ')
    return L(`${s.id}-pregunta-${q + 1}`, 'guia', `${p.texto} ${opciones}.`)
  },
  pista: (s, q) => L(`${s.id}-pista-${q + 1}`, 'guia', `Pista: ${s.preguntas[q].pista}`),
  alAcertar: (s) => L(`${s.id}-al-acertar`, 'guia', s.alAcertar),
  abrePuerta: (i) => L(`guia-abre-puerta-${i + 1}`, 'guia', `Abre la Puerta ${i + 1}: ${SITIOS[i].nombre}.`),
  completo: () => L('guia-pasaporte-completo', 'guia', 'Tu pasaporte está completo. Puedes volver a cualquier puerta, o cruzar la puerta dorada: un paseo por el Centro Histórico.'),
  // Lo que dice el guía con un mensaje del panel: frase fija o felicitación de una puerta
  mensaje: (m) => {
    if (!m) return null
    const k = Object.keys(FRASES).find((x) => FRASES[x] === m)
    if (k) return loc.frase(k)
    const s = SITIOS.find((x) => x.alAcertar === m)
    return s ? loc.alAcertar(s) : null
  },
  // Puntos, cuadros y avatares: la clave es su id (o su campo `audio` sin extensión, si lo tiene)
  item: (it) =>
    L(it.audio ? it.audio.replace(/\.mp3$/, '') : it.id, it.voz ?? 'relator', it.soloTexto ? it.texto : `${it.titulo}. ${it.texto}`),
}

// Todas las locuciones, en orden de aparición (para el guion de grabación)
export function todasLasLocuciones() {
  const lista = []
  BIENVENIDA.forEach((_, i) => lista.push({ grupo: 'Bienvenida', ...loc.bienvenida(i) }))
  Object.keys(FRASES).forEach((k) => lista.push({ grupo: 'Frases fijas', ...loc.frase(k) }))
  SITIOS.forEach((_, i) => lista.push({ grupo: 'Frases fijas', ...loc.abrePuerta(i) }))
  lista.push({ grupo: 'Frases fijas', ...loc.completo() })
  MUSEO_CUADROS.forEach((c) => lista.push({ grupo: 'Galería del museo', ...loc.item(c) }))
  lista.push({ grupo: 'Galería del museo', ...loc.item(SUCRE_MUSEO) })
  lista.push({ grupo: 'Galería del museo', ...loc.item(MARIANA_MUSEO) })
  lista.push({ grupo: 'Galería del museo', ...loc.item(MANUELA_MUSEO) })
  lista.push({ grupo: 'Galería del museo', ...loc.item(ESPADA_BOLIVAR) })
  lista.push({ grupo: 'Galería del museo', ...loc.item(CRANEO_SUCRE) })
  lista.push({ grupo: 'Galería del museo', ...loc.item(MAQUETA_ROTONDA) })
  ;[...SITIOS, BONUS].forEach((s, n) => {
    const g = s.bonus ? `Bonus: ${s.nombre}` : `Puerta ${n + 1}: ${s.nombre}`
    const sitio = s.id
    lista.push({ grupo: g, sitio, ...loc.llegada(s) })
    if (s.narrador) lista.push({ grupo: g, sitio, ...loc.entrada(s) })
    ;(s.recorrido?.salas ?? []).filter((x) => x.intro || x.id !== s.recorrido.inicio).forEach((x) => lista.push({ grupo: g, sitio, ...loc.sala(s, x) }))
    s.narracion.forEach((_, i) => lista.push({ grupo: g, sitio, ...loc.narracion(s, i) }))
    s.hotspots.forEach((h) => lista.push({ grupo: g, sitio, ...loc.item(h) }))
    ;(s.escenario?.items ?? []).filter((it) => it.texto).forEach((it) => lista.push({ grupo: g, sitio, ...loc.item(it) }))
    s.preguntas.forEach((_, q) => {
      lista.push({ grupo: g, sitio, ...loc.pregunta(s, q) })
      lista.push({ grupo: g, sitio, ...loc.pista(s, q) })
    })
    if (s.alAcertar) lista.push({ grupo: g, sitio, ...loc.alAcertar(s) })
  })
  CIERRE.forEach((_, i) => lista.push({ grupo: 'Cierre', ...loc.cierre(i) }))
  return lista
}

// Claves de audio de una escena ('museo' o el id de un sitio), para precargarlas (src/voz.js)
export function clavesDe(escena) {
  return todasLasLocuciones()
    .filter((l) => (escena === 'museo' ? !l.sitio || /pregunta|pista|al-acertar/.test(l.clave) : l.sitio === escena))
    .map((l) => l.clave)
}
