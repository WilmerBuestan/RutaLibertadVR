// Voces de la experiencia: el guía (Calderón), el relator, Sucre y Mariana.
//
// Cada locución { clave, voz, texto } (src/data/locuciones.js) es el archivo public/audio/<clave>.mp3: grabado por una
// persona o generado con scripts/generar-voces-piper.sh. Si falta, no suena: el texto siempre está en pantalla.
// No se usa la voz sintética del navegador: en Linux se montaba con los MP3 y en las gafas puede no existir.
//
// Calderón habla solo (hablarSolo); lo demás empieza con un botón (BotonPlay.jsx) o al tocar un personaje.
// Hay un solo reproductor para todo, así que dos voces no pueden sonar a la vez.

import { useStore } from './store.js'

const audio = new Audio()
const RUTA = `${import.meta.env.BASE_URL}audio/`

// Precarga: los audios se bajan antes de que hagan falta y quedan en memoria (unos 12 MB en total). Así suenan al
// instante aunque la red sea lenta. Primero los de la escena actual (precargar los pone al frente de la fila).
const listos = new Map() // clave -> url del audio en memoria
let fila = []
let bajando = 0
function bajarSiguiente() {
  while (bajando < 3 && fila.length) {
    const clave = fila.shift()
    if (listos.has(clave)) continue
    bajando++
    fetch(RUTA + clave + '.mp3')
      .then((r) => (r.ok && r.headers.get('content-type')?.startsWith('audio') ? r.blob() : null))
      .then((b) => b && !listos.has(clave) && listos.set(clave, URL.createObjectURL(b)))
      .catch(() => {})
      .finally(() => {
        bajando--
        bajarSiguiente()
      })
  }
}
export function precargar(claves) {
  const nuevas = claves.filter((c) => c && !listos.has(c))
  fila = [...nuevas, ...fila.filter((c) => !nuevas.includes(c))]
  bajarSiguiente()
}
let turno = 0 // cada hablar() o callar() invalida lo anterior

// El navegador no deja sonar nada hasta el primer clic o tecla: lo que iba a sonar espera a ese momento
function alPrimerToque(f) {
  const eventos = ['pointerup', 'keydown']
  const listo = () => {
    eventos.forEach((e) => window.removeEventListener(e, listo))
    f()
  }
  eventos.forEach((e) => window.addEventListener(e, listo))
}

function decir(l, fin, vivo) {
  if (!l.clave) return fin()
  audio.onended = fin
  audio.onerror = fin // no hay grabación: sigue con lo que viene
  audio.src = listos.get(l.clave) ?? RUTA + l.clave + '.mp3'
  const sonar = () => {
    if (!vivo()) return
    audio.play().catch((e) => {
      if (vivo() && e.name === 'NotAllowedError') alPrimerToque(sonar)
    })
  }
  sonar()
}

export function callar() {
  turno++
  audio.onended = audio.onerror = null
  audio.pause()
  const s = useStore.getState()
  if (s.sonando || s.hablando) useStore.setState({ hablando: null, sonando: null })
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
      if (paso || !vivo()) return
      paso = true
      siguiente(i + 1)
    }
    decir(cola[i], fin, vivo)
  }
  siguiente(0)
}

// Lo que se dice sin que lo pidan (Calderón, el guía): respeta "Voz: no"
export function hablarSolo(locuciones) {
  if (useStore.getState().vozActiva && lista(locuciones).length) hablar(locuciones)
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
