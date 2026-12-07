// Voces de la experiencia: el "guía" (soldado) y el "relator" (voz en off de puntos, cuadros y llegadas).
//
// Para cada locución { clave, voz, texto } (ver src/data/locuciones.js):
//   1. Si existe public/audio/<clave>.mp3 (voz grabada o generada con Piper), se reproduce.
//   2. Si no, se usa la voz sintética del navegador (speechSynthesis), si la hay.
//   3. Si tampoco hay, silencio: el texto siempre está en pantalla como subtítulo.
//
// Nada suena solo: siempre empieza con un botón de reproducir (BotonPlay.jsx) o al tocar un personaje. Y suena una
// sola cosa a la vez: hablar() recibe una locución o una lista, corta lo que se oía y las dice en orden.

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

// Todas reciben `vivo`: si ya se pidió otra cosa (o se calló), lo que llegue tarde se ignora
function sintetizar({ texto, voz: tipo }, fin, vivo) {
  const synth = window.speechSynthesis
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return fin()
  const u = new SpeechSynthesisUtterance(texto)
  const voz = elegirVoz(tipo)
  if (voz) u.voice = voz
  u.lang = voz?.lang ?? 'es-EC'
  u.pitch = VOCES[tipo]?.pitch ?? 1
  u.rate = VOCES[tipo]?.rate ?? 1
  u.onend = u.onerror = fin
  // cancel() tarda un poco en algunos navegadores: si se habla enseguida, las dos frases se montan
  setTimeout(() => {
    if (!vivo()) return
    synth.cancel()
    synth.speak(u)
  }, 80)
}

function decir(l, fin, vivo) {
  if (!l.clave) return sintetizar(l, fin, vivo)
  const a = new Audio(`${import.meta.env.BASE_URL}audio/${l.clave}.mp3`)
  audioActual = a
  let respaldo = false
  // 404, o el servidor devolvió index.html: no hay grabación, se usa la voz sintética (una sola vez)
  const usarRespaldo = () => {
    if (respaldo || !vivo() || audioActual !== a) return
    respaldo = true
    sintetizar(l, fin, vivo)
  }
  a.onended = fin
  a.onerror = usarRespaldo
  a.play().then(() => {
    if (!vivo()) a.pause()
  }, usarRespaldo)
}

export function callar() {
  turno++
  if (audioActual) {
    audioActual.onended = audioActual.onerror = null
    audioActual.pause()
    audioActual = null
  }
  window.speechSynthesis?.cancel()
  if (useStore.getState().sonando) useStore.setState({ hablando: null, sonando: null })
}

const lista = (locuciones) => [].concat(locuciones).filter((l) => l?.texto)

// Con qué nombre se guarda en store.sonando lo que se está oyendo (así cada botón sabe si es el suyo)
export const idDe = (locuciones) =>
  lista(locuciones)
    .map((l) => l.clave ?? l.texto)
    .join('|')

export function hablar(locuciones) {
  callar()
  const cola = lista(locuciones)
  if (!cola.length) return
  const miTurno = turno
  const vivo = () => miTurno === turno
  // Si alguien pide escuchar algo, quiere oírlo: se prende la voz aunque estuviera apagada
  useStore.setState({ sonando: idDe(cola), vozActiva: true })
  const siguiente = (i) => {
    if (!vivo()) return
    if (i >= cola.length) return callar()
    useStore.setState({ hablando: cola[i].voz })
    let paso = false
    const fin = () => {
      if (paso) return
      paso = true
      siguiente(i + 1)
    }
    decir(cola[i], fin, vivo)
  }
  siguiente(0)
}

// Detiene solo si lo que suena es eso (por ejemplo, al cerrar su ficha)
export function detener(locuciones) {
  if (useStore.getState().sonando === idDe(locuciones)) callar()
}

// Lo que hace el botón de reproducir: empieza, o detiene si ya estaba sonando eso mismo
export function alternar(locuciones) {
  if (useStore.getState().sonando === idDe(locuciones)) callar()
  else hablar(locuciones)
}

// Algunos navegadores cargan la lista de voces tarde; esto la "despierta"
window.speechSynthesis?.getVoices()
