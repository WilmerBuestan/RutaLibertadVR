# Fotos 360°

## Nombres de archivo

Deja cada foto en `public/panoramas/` (con Docker se monta desde fuera, sin reconstruir):

| Puerta | Archivo |
|--------|---------|
| 1. Museo de Cera | `museo-cera.jpg` |
| 2. Casa Museo de Sucre | `casa-sucre.jpg` |
| 3. Museo Templo de la Patria | `templo-patria.jpg` |
| 4. Mirador de la Cima de la Libertad | `cima-libertad.jpg` |
| 5. Ruco Pichincha | `ruco-pichincha.jpg` |

## Formato

- **Equirectangular**, proporción 2:1 (la panorámica 360° normal de cualquier cámara o app).
- **4096×2048** recomendado. 8192×4096 puede fallar en el navegador de las gafas.
- JPG calidad 80-85; idealmente menos de 5 MB cada una.
- El **centro de la imagen** es lo que ve el usuario al entrar. Apunta hacia el elemento principal del sitio.

## Cómo tomarlas

- **Exteriores (Cima de la Libertad, Ruco Pichincha):** dron DJI Mini 3 en modo panorámica de esfera.
  La app DJI Fly entrega la imagen ya unida.
- **Interiores (museos):** Samsung S22 Ultra con una app de foto 360° (por ejemplo Google Street View
  en modo foto 360°). Gira despacio, con el celular vertical y sin mover los pies. Con poca luz,
  quédate quieto: las imágenes salen borrosas.
- Evita personas cerca del lente; se deforman al unir.
- Pide el permiso de cada museo antes de fotografiar.

## Reducir el tamaño

```bash
# Con ImageMagick
magick entrada.jpg -resize 4096x2048 -quality 85 public/panoramas/museo-cera.jpg
```

## Foto de Quito de la puerta 4

`public/panoramas/cima-libertad.jpg` es una foto de Quito al atardecer con los volcanes rotulados
(Pululahua, Cotacachi, Mojanda, Cayambe). Mide 1560×1028 px (proporción 3:2, no 2:1) y es de baja resolución,
así que dentro de las gafas se verá algo estirada y borrosa. Para mejor calidad:

- Usa el archivo original que entrega la app DJI Fly en modo esfera (proporción 2:1, mucho más grande).
- Si las etiquetas de los volcanes se quedan, que sean texto 3D en la escena y no parte de la foto.
- El horizonte de esta foto está al 42% desde arriba; el parámetro `horizonte` de `sitios.js` lo corrige.

## Cómo se ve si falta una foto

La app muestra una imagen provisional con el nombre del sitio y el aviso "(foto provisional)".

## Panorámicas del celular (Casa de Sucre y paseo bonus)

Las fotos del 5-dic-2026 (Galaxy S25 Ultra, modo Panorámica) dan la **vuelta completa (360°)** pero solo cubren
**unos 90° de alto** (proyección cilíndrica). Ojo: los datos GPano de la foto dicen 180°, y es falso. Además, la vuelta
termina "de más": el final repite parte del comienzo. La app las pega por dentro de un cilindro de 20 m de radio (sin deformarlas) y
rellena el cielo y el piso que faltan con la misma foto estirada y desenfocada.

- Carpetas: `public/panoramas/casa-sucre/` y `public/panoramas/centro-historico/`, una foto por sala.
- En `sitios.js`, cada sala del `recorrido` lleva `cilindrica: true`. Una foto en modo esfera (equirectangular 2:1)
  va sin ese campo.
- Bajo el visitante hay un disco de piedra que se desvanece (`PisoSuave`, 2,2 m). Solo tapa la parte de abajo,
  donde la foto ya no tiene imagen. Se camina 1 m, para que la foto no se deforme.
- Se preparan con `python3 scripts/unir-panoramas.py`, desde los originales de `recursos-fuente/modelos/centroHistorico/`.
  El script corta lo repetido del final, funde la unión con un degradado y las deja de 6144 px de ancho (JPG 82).
  En la tabla `FOTOS` del script va, para cada sala, la fracción del ancho donde empieza la repetición (1 = no repite).
  Se mide a ojo: busca un mismo objeto al final y al comienzo de la foto. Después de correrlo, copia en `sitios.js`
  la `proporcion` que imprime y divide la u de los puntos `foto: [u, v]` de esa sala por esa fracción.
- Con fotos en modo esfera nada de esto hace falta: el celular ya las cierra bien.
- Miniatura de cada sala (el cuadro para entrar): `public/cuadros/<sitio>-<sala>.jpg`, 640×480, centro de la foto.
