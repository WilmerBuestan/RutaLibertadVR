import { useEffect, useState } from 'react'

// ¿Existe este archivo en el servidor? Evita pedir modelos que todavía no están
// (el servidor de desarrollo devuelve index.html en lugar de un 404).
const cache = new Map()

export function existeArchivo(url) {
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url, { method: 'HEAD' })
        .then((r) => r.ok && !(r.headers.get('content-type') ?? '').includes('text/html'))
        .catch(() => false)
    )
  }
  return cache.get(url)
}

// Devuelve null mientras pregunta, luego true o false
export function useExiste(url) {
  const [ok, setOk] = useState(url ? null : false)
  useEffect(() => {
    let vivo = true
    if (url) existeArchivo(url).then((v) => vivo && setOk(v))
    return () => {
      vivo = false
    }
  }, [url])
  return ok
}
