import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { SITIOS, FRASES, BIENVENIDA, CIERRE, getSitio } from './data/sitios.js'

export const useStore = create(
  persist(
    (set, get) => ({
      // ---- Persistente ----
      medallas: [], // ids de sitios con medalla
      visitados: [], // ids de hotspots visitados
      bienvenidaVista: false,
      cierreVisto: false,
      vozActiva: true, // voces del guía y del relator
      musicaActiva: true, // música de fondo (src/musica.js)

      // ---- Volátil ----
      escena: 'museo', // 'museo' | id de sitio
      sala: null, // sala del recorrido que se está viendo (Casa de Sucre, paseo bonus)
      fade: 0, // 0 = transparente, 1 = negro
      cargando: false, // se está bajando la foto 360°: la pantalla queda en negro con "Cargando…" (Fade.jsx)
      info: null, // { sitioId, hotspotId }
      narracionIdx: 0, // línea actual de la narración al entrar a un sitio (-1 = cerrada)
      quizPendiente: null, // id del sitio cuyas preguntas hay que responder
      quizIdx: 0, // 0 o 1: pregunta actual
      mensajeGuia: null,
      pista: null,
      fallos: 0, // respuestas equivocadas: con cada una el guía repite la pista
      pasoGuia: 0, // línea actual de bienvenida / cierre
      sonando: null, // qué locución se está oyendo (id de src/voz.js), para los botones de reproducir
      hablando: null, // 'guia' | 'relator' | null (lo maneja src/voz.js)
      infoMuseo: null, // id del cuadro del museo abierto
      espada: null, // dónde está la espada de Bolívar: null = en su vitrina, 'mano' = computador, 'left'/'right' = gafas
      guiaLlego: false, // false mientras el asistente entra caminando a dar la bienvenida
      afuera: true, // al abrir la app el visitante aparece en la plaza, frente al museo (deja de valer al cruzar una puerta)
      entradas: 0, // cuenta las veces que el asistente entra caminando (para repetir la entrada)

      entradaAsistente: () => set((s) => ({ guiaLlego: false, entradas: s.entradas + 1 })),
      asistenteLlego: () => set({ guiaLlego: true }),

      alternarVoz: () => set((s) => ({ vozActiva: !s.vozActiva })),
      alternarMusica: () => set((s) => ({ musicaActiva: !s.musicaActiva })),
      abrirInfoMuseo: (id) => set({ infoMuseo: id }),
      cerrarInfoMuseo: () => set({ infoMuseo: null }),
      tomarEspada: (donde) => set({ espada: donde }),
      soltarEspada: () => set({ espada: null }),

      desbloqueado: (idx) =>
        idx === 0 || get().medallas.includes(SITIOS[idx - 1].id),

      ir: (escena) => {
        if (get().fade > 0) return
        set({ fade: 1, info: null, infoMuseo: null })
        setTimeout(() => {
          set({ afuera: false })
          const previa = get().escena
          set({ escena, sala: getSitio(escena)?.recorrido?.inicio ?? null })
          // Al volver de una puerta toca su pregunta (el paseo bonus no tiene)
          if (escena === 'museo' && SITIOS.some((x) => x.id === previa)) {
            const ya = get().medallas.includes(previa)
            set({
              quizPendiente: ya ? null : previa,
              quizIdx: 0,
              pista: null,
              mensajeGuia: ya ? null : FRASES.regreso,
            })
          } else if (escena !== 'museo') {
            set({ quizPendiente: null, mensajeGuia: null, pista: null, narracionIdx: 0 })
          }
          setTimeout(() => set({ fade: 0 }), 120)
        }, 450)
      },

      // Pasar a otra sala del recorrido (sin repetir la narración de llegada)
      irSala: (sala) => {
        if (get().fade > 0 || get().sala === sala) return
        set({ fade: 1, info: null })
        setTimeout(() => {
          set({ sala, narracionIdx: -1 })
          setTimeout(() => set({ fade: 0 }), 120)
        }, 450)
      },

      puertaBloqueada: () => set({ mensajeGuia: FRASES.bloqueada }),

      siguienteNarracion: (total) =>
        set((s) => ({ narracionIdx: s.narracionIdx + 1 >= total ? -1 : s.narracionIdx + 1 })),
      cerrarNarracion: () => set({ narracionIdx: -1 }),

      abrirInfo: (sitioId, hotspotId) =>
        set((s) => ({
          info: { sitioId, hotspotId },
          visitados: s.visitados.includes(hotspotId) ? s.visitados : [...s.visitados, hotspotId],
        })),
      cerrarInfo: () => set({ info: null }),

      responder: (opcion) => {
        const id = get().quizPendiente
        const sitio = SITIOS.find((s) => s.id === id)
        if (!sitio) return
        const q = sitio.preguntas[get().quizIdx]
        if (opcion !== q.correcta) {
          set((s) => ({ mensajeGuia: FRASES.falla, pista: q.pista, fallos: s.fallos + 1 }))
          return
        }
        if (get().quizIdx + 1 < sitio.preguntas.length) {
          set((s) => ({ quizIdx: s.quizIdx + 1, mensajeGuia: FRASES.acierta, pista: null }))
        } else {
          set((s) => ({
            medallas: s.medallas.includes(id) ? s.medallas : [...s.medallas, id],
            quizPendiente: null,
            quizIdx: 0,
            pista: null,
            mensajeGuia: sitio.alAcertar,
            pasoGuia: 0,
          }))
        }
      },

      siguientePasoGuia: () => {
        const s = get()
        const todas = s.medallas.length === SITIOS.length
        if (!s.bienvenidaVista && s.medallas.length === 0) {
          if (s.pasoGuia + 1 >= BIENVENIDA.length) set({ bienvenidaVista: true, pasoGuia: 0 })
          else set({ pasoGuia: s.pasoGuia + 1 })
        } else if (todas && !s.cierreVisto) {
          if (s.pasoGuia + 1 >= CIERRE.length) set({ cierreVisto: true, pasoGuia: 0 })
          else set({ pasoGuia: s.pasoGuia + 1 })
        }
      },

      reiniciar: () =>
        set({
          medallas: [],
          visitados: [],
          bienvenidaVista: false,
          cierreVisto: false,
          quizPendiente: null,
          quizIdx: 0,
          mensajeGuia: null,
          pista: null,
          pasoGuia: 0,
        }),
    }),
    {
      name: 'ruta-libertad-progreso-v2',
      // Quien aún no tiene insignias recibe la bienvenida cada vez que abre la app
      merge: (p, s) => ({ ...s, ...p, bienvenidaVista: !!p?.bienvenidaVista && p.medallas?.length > 0 }),
      partialize: (s) => ({
        medallas: s.medallas,
        visitados: s.visitados,
        bienvenidaVista: s.bienvenidaVista,
        cierreVisto: s.cierreVisto,
        vozActiva: s.vozActiva,
        musicaActiva: s.musicaActiva,
      }),
    }
  )
)
