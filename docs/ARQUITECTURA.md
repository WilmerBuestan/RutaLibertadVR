# Arquitectura

## Stack

| Pieza | Para qué |
|-------|----------|
| React 18 + Vite 5 | Aplicación y empaquetado |
| Three.js + `@react-three/fiber` | Escena 3D declarativa |
| `@react-three/drei` | Texto 3D (`Text`), `Billboard`, `OrbitControls` |
| `@react-three/xr` v6 | Sesión WebXR, rayo de los controles y manos |
| Zustand (con `persist`) | Estado: escena actual, medallas, puntos visitados |
| Docker (nginx, Caddy opcional) | Empaquetado y HTTPS local |

No hay backend: es una app estática. El progreso se guarda en `localStorage` del navegador de las gafas.

## Estructura

```
src/
  main.jsx              Punto de entrada (con ?debug expone window.__store)
  App.jsx               Canvas, XR, botón "Entrar en VR", controles de escritorio
  store.js              Estado global y reglas del juego
  fonts.js              Rutas de las fuentes (Roboto en public/fonts, sin CDN)
  voz.js                Voces: MP3 grabado o, si falta, voz del navegador. Suena una cosa a la vez y solo si se pide (BotonPlay.jsx)
  existe.js             Comprueba si un archivo (modelo .glb) existe antes de cargarlo
  data/sitios.js        Guion real: bienvenida, cierre, 5 puertas, cuadros de la galería (MUSEO_CUADROS)
  data/locuciones.js    Qué dice cada voz y el nombre de su audio (lo usa también el script del guion)
  components/
    Museo.jsx           Sala circular, 5 puertas, soldado guía, panel del guía
    ZonaTest.jsx        Pedestal de las preguntas (tarjetas con imagen de public/test/) y pasaporte
    EspadaBolivar.jsx   Vitrina con la espada de Bolívar flotando; se toma con E o con el botón lateral (VR)
    Anfitrion.jsx       Sucre en la galería y anfitrión que pasea por las salas de su casa
    SalaMobiliario.jsx  Paredes, piso, columnas, lámpara, galería de cuadros, bancas, vitrinas
    Cuadro.jsx          Marco dorado con paspartú, placa y lámpara (se usa en la sala y en el mirador)
    Panorama.jsx        Foto 360°, puntos informativos, panel, salidas con foto (CuadroSalida)
    Escenario.jsx       Salón mirador: piso, baranda, mesa con maqueta, cuadros, avatares, modelos .glb
    Avatar.jsx          Modelo .glb si existe (con animaciones); si no, personaje de primitivas
    Jugador.jsx         Movimiento: joysticks en las gafas, W A S D en el computador
    Boton3D.jsx         Botón en 3D (funciona con rayo, mano y mouse)
    ui3d.jsx            Paneles y formas con esquinas redondeadas
    Fade.jsx            Fundido a negro al cambiar de escena (esfera pegada a la cabeza)
public/
  panoramas/            Fotos 360° (equirectangulares)
  cuadros/              Imágenes de los cuadros del salón y de las salidas (museo-sala.jpg)
  test/                 Imágenes de las tarjetas de la Zona de test (docs/IMAGENES_TEST.md)
  audio/                Voces en MP3 (nombres en docs/GUION_AUDIO.md)
  modelos/              Avatares y muebles .glb (opcionales)
  fonts/                Roboto Regular y Bold (.woff)
scripts/
  guion-audio.mjs       npm run guion-audio: lista de locuciones para grabar o generar
  generar-voces-piper.sh  Genera los MP3 con Piper, sin internet
docker/                 nginx.conf y Caddyfile
```

## Flujo de estado

1. `escena = 'museo'`. El guía da la bienvenida (7 líneas, botón Siguiente). Solo la puerta 1 está abierta.
2. Clic en una puerta abierta: `ir(id)` hace fundido a negro y cambia a `Panorama`. Una puerta bloqueada
   solo hace que el guía diga que primero completes la anterior.
3. En el panorama, el guía narra (tarjeta con Siguiente / Saltar) y cada punto informativo abre un panel
   y queda marcado como visto.
4. "Volver al museo": `ir('museo')`. Si el sitio aún no tiene insignia, queda `quizPendiente = id`
   y el guía hace la pregunta 1 de 2.
5. `responder(i)`: si falla, muestra la pista y deja reintentar. Si acierta ambas se guarda la insignia
   y se desbloquea la puerta siguiente.
6. Con las 5 insignias el guía da el cierre (5 líneas).

La regla de desbloqueo es `desbloqueado(idx) = idx === 0 || hay insignia del sitio anterior`.
El progreso (insignias, puntos vistos, bienvenida y cierre vistos) se guarda en `localStorage`.

## Decisiones técnicas

- **Fotos 360° en una esfera** de radio 40 con la geometría invertida en X. No hay modelado
  3D de los sitios, solo de la sala del museo (primitivas: cilindros, cajas, cápsulas).
- **Fuentes locales.** `Text` de drei descarga por defecto una fuente de un CDN; aquí se
  pasa siempre `font` con archivos propios para que funcione sin internet.
- **Fundido** con una esfera negra pequeña que sigue a la cabeza, porque la cámara en VR la mueve el visor.
- **Interacción unificada.** Los `onClick` de los meshes funcionan igual con el rayo del control,
  con la mano (hand tracking) y con el mouse en escritorio.
- **Imagen provisional** si falta la foto: se genera en un canvas y avisa "(foto provisional)".
- **Texturas** recomendadas de 4096×2048: las de 8192 pueden fallar en el navegador de las gafas.
- **Movimiento** con `XROrigin` y `useXRControllerLocomotion` de `@react-three/xr`: joystick izquierdo para caminar,
  giro a saltos de 30° (marea menos que el suave). Se limita a 5 m en la sala y 3,6 m en el mirador; en una foto 360°
  sin escenario no se camina, porque la foto se deformaría.
- **Voces** con una cola: cada locución intenta `public/audio/<clave>.mp3` y, si no existe, usa `speechSynthesis`.
  El texto siempre está en pantalla. Los avatares cambian a la animación de hablar mientras suena su voz.
- **Modelos glTF** sin Draco (necesitaría un decodificador de internet); se usa compresión meshopt, que va incluida.
  Antes de cargar un .glb se comprueba que exista, para no llenar la consola de errores.

## Cómo agregar una puerta (Fase 2)

1. Agrega un objeto en `src/data/sitios.js` (ver los existentes; los puntos se reparten solos).
2. Agrega su ángulo en `ANGULOS` de `src/components/Museo.jsx` (hoy hay 5 puertas a ±64°).
3. Pon `public/panoramas/<archivo>.jpg`.
