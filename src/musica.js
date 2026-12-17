// Música de fondo. Wilmer pone los archivos en public/musica/ (no van en git si no tienen licencia libre):
//   public/musica/<escena>.mp3   para un lugar: museo.mp3, casa-sucre.mp3, cima-libertad.mp3, …
//   public/musica/fondo.mp3      para los lugares que no tienen la suya
// Si no hay ninguno, no suena nada. Suena bajita, en bucle, y baja más cuando alguien habla (voz.js pone
// store.hablando), para no taparle la voz. Con "Música: no" se apaga.

import { useStore } from './store.js'

const RUTA = `${import.meta.env.BASE_URL}musica/`
const VOLUMEN = 0.22 // sin voces
const VOLUMEN_CON_VOZ = 0.06 // mientras alguien habla
const FUNDIDO = 1.2 // s para subir o bajar

const audio = new Audio()
audio.loop = true
audio.volume = 0
let actual = null // archivo que está puesto
let meta = 0 // volumen al que va
const existe = new Map() // archivo -> promesa de true/false

// ¿Hay ese archivo? (el servidor devuelve la página de inicio si no existe: se mira el tipo)
function hay(archivo) {
  if (!existe.has(archivo)) {
    existe.set(
      archivo,
      fetch(RUTA + archivo, { method: 'HEAD' })
        .then((r) => r.ok && !!r.headers.get('content-type')?.startsWith('audio'))
        .catch(() => false)
    )
  }
  return existe.get(archivo)
}

// Subir o bajar el volumen poco a poco hacia "meta"
let ultimo = performance.now()
function fundir() {
  const ahora = performance.now()
  const paso = ((ahora - ultimo) / 1000 / FUNDIDO) * VOLUMEN
  ultimo = ahora
  const v = audio.volume
  audio.volume = v < meta ? Math.min(meta, v + paso) : Math.max(meta, v - paso)
  if (audio.volume === 0 && meta === 0 && !audio.paused) audio.pause()
  requestAnimationFrame(fundir)
}
requestAnimationFrame(fundir)

function sonar() {
  audio.play().catch((e) => {
    // el navegador no deja sonar nada hasta el primer clic o tecla
    if (e.name !== 'NotAllowedError') return
    const listo = () => {
      window.removeEventListener('pointerup', listo)
      window.removeEventListener('keydown', listo)
      if (meta > 0) sonar()
    }
    window.addEventListener('pointerup', listo)
    window.addEventListener('keydown', listo)
  })
}

let pedido = 0
async function actualizar() {
  const s = useStore.getState()
  const n = ++pedido
  let archivo = null
  if (s.musicaActiva) {
    for (const a of [`${s.escena}.mp3`, 'fondo.mp3']) {
      if (await hay(a)) {
        archivo = a
        break
      }
    }
  }
  if (n !== pedido) return // llegó otro cambio mientras se buscaba
  if (!archivo) {
    meta = 0
    return
  }
  meta = s.hablando ? VOLUMEN_CON_VOZ : VOLUMEN
  if (archivo !== actual) {
    actual = archivo
    // cambio de lugar: baja la anterior y entra la nueva desde cero
    audio.volume = 0
    audio.src = RUTA + archivo
  }
  if (audio.paused) sonar()
}

useStore.subscribe((s, antes) => {
  if (s.escena !== antes.escena || s.musicaActiva !== antes.musicaActiva) actualizar()
  else if (!!s.hablando !== !!antes.hablando && actual && s.musicaActiva) meta = s.hablando ? VOLUMEN_CON_VOZ : VOLUMEN
})
actualizar()
