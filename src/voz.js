// Voces de la experiencia: el "guía" (soldado) y el "relator" (voz en off de puntos, cuadros y llegadas).
//
// Para cada locución { clave, voz, texto } (ver src/data/locuciones.js):
//   1. Si existe public/audio/<clave>.mp3 (voz grabada o generada con Piper), se reproduce.
//   2. Si no, se usa la voz sintética del navegador (speechSynthesis), si la hay.
//   3. Si tampoco hay, silencio: el texto siempre está en pantalla como subtítulo.
//
// hablar() recibe una locución o una lista; las dice en orden y corta lo que se estaba diciendo.

import { useStore } from './store.js'

const VOCES = {
  guia: { pitch: 0.85, rate: 1.0, preferida: /(male|hombre|jorge|diego|pablo|carlos|enrique|juan|raul)/i },
  sucre: { pitch: 0.7, rate: 0.92, preferida: /(male|hombre|jorge|diego|pablo|carlos|enrique|juan|raul)/i },
  relator: { pitch: 1.05, rate: 0.95, preferida: /(female|mujer|paulina|monica|sabina|helena|laura|elvira|dalia)/i },
  mariana: { pitch: 1.15, rate: 0.9, preferida: /(female|mujer|paulina|monica|sabina|helena|laura|elvira|dalia)/i },
}

let audioActual = null
let turno = 0 // cada hablar() o callar() invalida lo anterior

function elegirVoz(tipo) {
  const synth = window.speechSynthesis
  if (!synth) return null
  const es = synth.getVoices().filter((v) => v.lang?.toLowerCase().startsWith('es'))
  if (!es.length) return null
  const local = es.filter((v) => v.localService) // las locales funcionan sin internet
  const lista = local.length ? local : es
  return lista.find((v) => VOCES[tipo].preferida.test(v.name)) ?? lista[tipo === 'relator' || tipo === 'mariana' ? lista.length - 1 : 0]
}

function sintetizar({ texto, voz: tipo }, fin) {
  const synth = window.speechSynthesis
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return fin()
  const u = new SpeechSynthesisUtterance(texto)
  const voz = elegirVoz(tipo)
  if (voz) u.voice = voz
  u.lang = voz?.lang ?? 'es-EC'
  u.pitch = VOCES[tipo]?.pitch ?? 1
  u.rate = VOCES[tipo]?.rate ?? 1
  u.onend = u.onerror = fin
  synth.speak(u)
}

function decir(l, fin) {
  if (!l.clave) return sintetizar(l, fin)
  const a = new Audio(`${import.meta.env.BASE_URL}audio/${l.clave}.mp3`)
  audioActual = a
  let respaldo = false
  // 404, o el servidor devolvió index.html: no hay grabación, se usa la voz sintética (una sola vez)
  const usarRespaldo = () => {
    if (respaldo || audioActual !== a) return
    respaldo = true
    sintetizar(l, fin)
  }
  a.onended = fin
  a.onerror = usarRespaldo
  a.play().catch(usarRespaldo)
}

export function callar() {
  turno++
  audioActual?.pause()
  audioActual = null
  window.speechSynthesis?.cancel()
  if (useStore.getState().hablando) useStore.setState({ hablando: null })
}

export function hablar(locuciones) {
  callar()
  const cola = [].concat(locuciones).filter((l) => l?.texto)
  if (!cola.length || !useStore.getState().vozActiva) return
  const miTurno = turno
  const siguiente = (i) => {
    if (miTurno !== turno) return
    if (i >= cola.length) return useStore.setState({ hablando: null })
    useStore.setState({ hablando: cola[i].voz })
    decir(cola[i], () => siguiente(i + 1))
  }
  siguiente(0)
}

// Algunos navegadores cargan la lista de voces tarde; esto la "despierta"
window.speechSynthesis?.getVoices()
