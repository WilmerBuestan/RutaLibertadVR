# Completar las fotos 360° con IA

Las panorámicas del celular no llegan al techo ni al piso. Hoy la app rellena ese hueco con la misma foto estirada y
borrosa. Con estos pasos, ese hueco se completa con una imagen hecha con IA.

**La foto real no se reemplaza.** La app la sigue mostrando encima, igual que ahora. La IA solo completa lo que
falta alrededor: el techo o el cielo, el piso y los bordes.

## 1. Preparar (ya está hecho para todas las fotos)

```bash
python3 scripts/completar-360.py preparar casa-sucre/patio.jpg
```

El script corta la foto en las 6 caras de un cubo y las deja en
`recursos-fuente/completar-360/casa-sucre-patio/`:

- `frente`, `derecha`, `atras` e `izquierda`: casi completas; les faltan solo unas esquinas.
- `arriba`: el techo o el cielo, más o menos la mitad vacía.
- `abajo`: el piso, casi todo vacío.

**Lo que falta queda transparente.** Eso es lo que hay que rellenar.

## 2. Rellenar con IA

**Ya está hecho para las 10 fotos (2026-12-17)** con `scripts/rellenar-360-ia.py`, que usa Stable Diffusion en este
computador. Hace solo lo que se describe abajo:

```bash
~/.cache/ruta-libertad-ia/venv/bin/python scripts/rellenar-360-ia.py            # todas
~/.cache/ruta-libertad-ia/venv/bin/python scripts/rellenar-360-ia.py casa-sucre-patio   # solo una
```

- Qué pinta en cada sala (techo o cielo y piso) está en `DESCRIPCION`, dentro del script. Para otro resultado,
  cambia la descripción o la semilla y vuelve a correrlo. Las caras sin rellenar quedan guardadas en
  `originales/`.
- Tarda unos 6 minutos por foto con la tarjeta de 4 GB del portátil.
- Usa mucha memoria: cierra Docker Desktop antes (la primera vez el sistema lo cerró solo para liberar memoria).
- La instalación (unos 6 GB) está en las primeras líneas del script.

### A mano (otra herramienta)

Abre cada cara en Photoshop (Relleno generativo), Krita con IA u otra herramienta parecida:

1. Selecciona lo transparente (en Photoshop: Ctrl + clic en la miniatura de la capa, y luego invertir la selección).
2. Escribe qué quieres. Por ejemplo:
   - patio, `arriba`: «cielo de Quito con nubes, aleros de teja vistos desde abajo»
   - patio, `abajo`: «piso de piedra de patio colonial, sin personas»
   - salas, `arriba`: «techo de madera colonial con vigas»
   - salas, `abajo`: «piso de madera antigua» o «baldosa de barro»
3. Guarda con el **mismo nombre** (PNG o JPG) en la misma carpeta. **No cambies el tamaño** de la imagen.

Sobre lo que ya tiene la foto, no hace falta tocar nada.

## 3. Unir

```bash
python3 scripts/completar-360.py unir casa-sucre/patio.jpg
```

El script escribe `public/panoramas/casa-sucre/patio-completa.jpg`. La app la usa sola, sin reconstruir Docker, y
quita el piso de madera de relleno porque el piso ya está en la imagen.

Para volver al relleno borroso, basta con borrar el archivo `-completa.jpg`.

## Recomendaciones

- No pongas personas en las fotos: en 360° se ven planas y falsas. Para eso están los personajes 3D.
- En los créditos (`docs/CREDITOS.md`) anota: «techo y piso completados con IA (herramienta)».
- Revisa en las gafas: la unión entre la foto real y lo generado se suaviza sola, pero conviene que los colores se
  parezcan.
