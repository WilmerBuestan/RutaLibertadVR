# Ruta de la Libertad VR

App WebXR (React + Three.js + Vite) en Docker. Lee `README.md` y `docs/` antes de cambiar nada.

- Contenido (guion real, preguntas): `src/data/sitios.js`. Viene del doc de Claude Docs; ver `docs/CONTENIDO.md`.
- Reglas del juego: `src/store.js`.
- Escena del museo: `src/components/Museo.jsx`; fotos 360°: `src/components/Panorama.jsx`.
- No usar CDN para fuentes o recursos: debe funcionar sin internet.
- Después de cada cambio importante, anota en `docs/BITACORA.md`.
- Probar sin gafas: abrir con `?debug` y usar `window.__store.getState()` en la consola.
