# Recursos: avatares, muebles, cuadros y voces

Dónde conseguir cada cosa, cómo prepararla y en qué carpeta va. La app funciona sin ninguno de estos
archivos: mientras falten, usa el personaje de primitivas, el marcador "Imagen pendiente" y la voz del navegador.

| Qué | Carpeta | Nombre | Dónde se configura |
|-----|---------|--------|--------------------|
| Avatares | `public/modelos/` | `guia.glb`, `sucre.glb`, `manuela.glb` | `ESTILOS` en `src/components/Avatar.jsx` |
| Muebles y objetos | `public/modelos/` | el que quieras | `escenario.items` en `src/data/sitios.js` (tipo `modelo`) |
| Cuadros de la galería | `public/cuadros/` | `museo-*.jpg` | `MUSEO_CUADROS` en `src/data/sitios.js` |
| Cuadros del mirador | `public/cuadros/` | `cuadro-1.jpg` a `cuadro-3.jpg` | `escenario` de la puerta 4 en `sitios.js` |
| Voces | `public/audio/` | ver `docs/GUION_AUDIO.md` | `src/data/locuciones.js` |
| Fotos 360° | `public/panoramas/` | ver `docs/PANORAMAS.md` | `panorama` de cada puerta |

Con Docker, estas carpetas se montan desde fuera: basta con copiar el archivo y recargar la página.

Anota en `docs/CREDITOS.md` el autor y la licencia de todo lo que descargues: lo van a preguntar.

---

## 1. Avatares (personajes en 3D)

### Opción recomendada: MakeHuman + Mixamo + Blender (todo gratis)

1. **MakeHuman** (makehumancommunity.org): crea un personaje con rasgos mestizos o andinos y ropa básica.
   Lo que exportas es tuyo (licencia CC0). Exporta en FBX.
2. **Mixamo** (mixamo.com, gratis con cuenta de Adobe): sube el FBX, el sitio le pone esqueleto solo.
   Descarga estas animaciones:
   - `Idle` (de pie, respirando) con la opción **With Skin**.
   - `Talking` y, si quieres, `Salute` o `Pointing`, con **Without Skin**.
3. **Blender** (blender.org): importa el personaje y las animaciones, junta las animaciones en el mismo
   esqueleto y renómbralas para que su nombre **contenga** `idle` y `talk` (la app busca esas palabras).
   Exporta en **glTF Binary (.glb)**, con "Animation" marcado.

Para el uniforme de 1822 (casaca azul, botones dorados, bicornio de Sucre) se pinta la textura en Blender o se
modelan piezas simples encima. Si no hay tiempo, un personaje de Mixamo con ropa militar ya se ve mucho mejor que las primitivas.

### Otras fuentes

| Sitio | Qué tiene | Licencia (revisa cada modelo) |
|-------|-----------|-------------------------------|
| **Mixamo** (mixamo.com) | Personajes ya animados y cientos de animaciones | Uso libre en proyectos, incluido educativo |
| **Sketchfab** (sketchfab.com) | Busca "napoleonic soldier", "19th century soldier", "colonial uniform". Filtra por *Downloadable* | Muchos CC-BY (hay que dar crédito); algunos CC0 |
| **Quaternius** (quaternius.com) | Personajes low-poly animados, muy livianos | CC0 |
| **Poly Pizza** (poly.pizza) | Personajes y objetos low-poly | CC0 o CC-BY |
| **VRoid Studio** (vroid.com) | Editor gratis para crear tu personaje (estilo anime). Exporta VRM; en Blender, con el complemento VRM, pásalo a .glb | Lo que creas es tuyo |

### Convertir un FBX de Mixamo (lo más fácil)

Deja el FBX en `recursos-fuente/modelos/` (fuera de `public/`, para que no se copie entero a la app) y corre:

```bash
blender -b --factory-startup -P scripts/fbx2glb.py -- "recursos-fuente/modelos/Start Walking.fbx" public/modelos/asistente.glb caminar
```

Reduce las texturas a 1024 px en WebP (el asistente pasó de 55 MB a 3 MB) y le pone a la animación el nombre
del último argumento. Así se hizo el asistente (hoy guardado en `recursos-fuente/modelos/`; el guía actual es Abdón Calderón).

### Modelos hechos con IA (sin esqueleto)

Los generadores de personajes con IA entregan una sola malla, sin huesos ni animaciones, y muy pesada
(el guía del museo venía con 1,5 millones de caras y 76 MB). Para usarlos:

```bash
blender -b --factory-startup -P scripts/optimizar-modelo.py -- recursos-fuente/modelos/original.glb public/modelos/x.glb recursos-fuente/modelos/x-para-mixamo.fbx
```

Lo deja en 1,75 m, ~60 mil caras y texturas de 1024 px (el guía quedó en 2 MB), y además saca un FBX para Mixamo.
Sin esqueleto, la app lo hace caminar con un balanceo por código (se desliza y se mece; no mueve las piernas).

**Para que camine de verdad**: sube el FBX a Mixamo (*Upload Character*), marca barbilla, muñecas, codos, rodillas
e ingle, y descarga con el mismo personaje: `Walking` con **In Place** marcado, `Idle` y `Talking`.
Conviértelos con `scripts/fbx2glb.py` (nombres `walk`, `idle`, `talk`) y júntalos en un solo .glb en Blender.
Reemplaza `public/modelos/abdon-calderon.glb` y listo: la app usa esas animaciones sola.

### Juntar lo que devuelve Mixamo (personaje + animaciones + colores)

Mixamo a veces muestra el personaje **en gris**: no lee las texturas que exporta Blender. No importa, porque
conserva el mapa UV y se le vuelve a poner el material del original:

```bash
blender -b --factory-startup -P scripts/juntar-mixamo.py -- public/modelos/abdon-calderon.glb \
  recursos-fuente/modelos/calderonT-original.glb \
  "recursos-fuente/modelos/calderonT/Start Walking (1).fbx:arranque" \
  recursos-fuente/modelos/calderonT/Walking.fbx:walk \
  "recursos-fuente/modelos/calderonT/Standing Idle.fbx:idle" \
  recursos-fuente/modelos/calderonT/Talking.fbx:talk \
  recursos-fuente/modelos/calderonT/Salute.fbx:saludo
```

Para **Sucre** ya está listo el FBX: `recursos-fuente/modelos/sucre-para-mixamo.fbx` (pose T, 60 mil caras).
Deja lo que bajes de Mixamo en `recursos-fuente/modelos/sucreT/` y júntalo igual, con `sucre-original.glb`
como original y salida `public/modelos/sucre.glb`.

**Mariana Carcelén** (ya hecha): `public/modelos/mariana.glb`. Su vestido largo se deformaba con las piernas, así que
se junta con `--falda` (la falda y los zapatos los mueve la cadera) y sin animación de caminar:

```bash
blender -b --factory-startup -P scripts/juntar-mixamo.py -- public/modelos/mariana.glb \
  recursos-fuente/modelos/mariana-original.glb \
  "recursos-fuente/modelos/marianacarcelen/mariana carcelen.fbx:idle" \
  recursos-fuente/modelos/calderonT/Talking.fbx:talk --falda
```

**Simón Bolívar** (ya hecho): `public/modelos/bolivar.glb`. Su animación de parado es la de su FBX de Mixamo; caminar,
hablar y saludar son las de Calderón:

```bash
C=recursos-fuente/modelos/calderonT
blender -b --factory-startup -P scripts/juntar-mixamo.py -- public/modelos/bolivar.glb \
  recursos-fuente/modelos/bolivar-original.glb recursos-fuente/modelos/bolivar/bolivarAriculaciones.fbx:idle \
  $C/Walking.fbx:walk $C/Talking.fbx:talk $C/Salute.fbx:saludo
```

**Cuerpo del visitante** (manos con manga y torso, recortados de Calderón): `public/modelos/jugador/`.

```bash
blender -b --factory-startup -P scripts/cuerpo-jugador.py -- public/modelos/abdon-calderon.glb public/modelos/jugador
```

**Sucre de ahora** (ya hecho): `public/modelos/sucre.glb` usa su cuerpo de la animación de sentado de Mixamo
(`recursos-fuente/modelos/sucre/sucreSentado.fbx`) y le suma las animaciones de Calderón. Tienen el mismo esqueleto
de Mixamo, así que sirven tal cual. Lleva el color del original:

```bash
C=recursos-fuente/modelos/calderonT
blender -b --factory-startup -P scripts/juntar-mixamo.py -- public/modelos/sucre.glb \
  recursos-fuente/modelos/sucre-original.glb recursos-fuente/modelos/sucre/sucreSentado.fbx:sentado \
  "$C/Start Walking (1).fbx:arranque" $C/Walking.fbx:walk "$C/Standing Idle.fbx:idle" \
  $C/Talking.fbx:talk $C/Salute.fbx:saludo
```

Sucre siempre está de pie: en su casa camina hacia el visitante (`src/components/Anfitrion.jsx`) y en la Sala de la
Libertad saluda cuando te acercas. El modelo trae también la animación `sentado`, pero hoy no se usa.
Cuando llegue el Sucre real con sus propias animaciones, basta con reemplazar `sucre.glb` usando los mismos nombres.
Ojo: este `sucre.glb` mide 1,28 m y en `ESTILOS.sucre` lleva `escala: 1.33` para medir 1,70 m. Si cambias el modelo,
mide su altura y ajusta esa escala.
La versión anterior, solo sentado, quedó en
`recursos-fuente/modelos/sucre/sucre-sentado.glb`.

El primer FBX es el que se bajó **With Skin**; los demás, **Without Skin**. Si la caminata es "Start Walking"
(arranca desde parado), la app recorta sola su último paso para repetirlo en bucle.

### Prepararlo para las gafas (si no usaste el script)

El navegador de las Quest es exigente. Cada avatar debería pesar **menos de 2 MB**, con texturas de 1024 px.
Comprímelo con `gltf-transform` (una sola línea, no hay que instalar nada):

```bash
npx @gltf-transform/cli optimize entrada.glb public/modelos/guia.glb --compress meshopt --texture-compress webp --texture-size 1024
```

Usa `meshopt`, **no Draco**: la app no carga Draco, porque Draco necesita descargar un decodificador de internet.

### Ajustarlo en la app

En `src/components/Avatar.jsx`, cada estilo tiene:

```js
soldado: { ..., modelo: 'guia.glb', escala: 1, giro: 0, quieto: 'idle', hablando: 'talk' },
```

- **Si se ve gigante o diminuto**: Mixamo a veces exporta en centímetros; prueba `escala: 0.01`.
- **Si te da la espalda**: `giro: 180`.
- **Si no anima**: abre el .glb en https://gltf-viewer.donmccurdy.com (funciona en tu navegador, no sube el archivo)
  y mira cómo se llaman sus animaciones; pon parte de ese nombre en `quieto` y `hablando`.

**Caminar**: si la animación de caminar avanza sola (en Mixamo, sin marcar "In Place"), la app le quita el avance
y mueve al personaje por la sala al mismo ritmo, así los pies no patinan. Abdón Calderón entra así,
desde la puerta 4, cuando todavía no se ha visto la bienvenida; al llegar, empieza a hablar.

**Para que se vea más vivo**, baja de Mixamo con el mismo personaje (Without Skin): `Idle` (parado),
`Talking` (hablando) y `Waving` (saludo). Conviértelos con el script (nombres `idle`, `talk`) y júntalos en un
solo .glb en Blender. Mientras no estén, se queda en la pose de parado del primer cuadro de la caminata.

El guía del museo y el del mirador **giran para mirarte** y cambian a la animación de hablar mientras suena su voz.

Avatares que valen la pena para el enfoque intercultural: el soldado guía, Sucre (venezolano), Manuela Sáenz
o Mariana Carcelén (quiteñas), un soldado del batallón Albión (británico) y Abdón Calderón (cuencano).
Hoy existen los estilos `soldado`, `sucre` y `manuela`; para otro, copia uno en `ESTILOS` y cámbiale el nombre.

---

## 2. Muebles y objetos (mesas, cañones, banderas, vitrinas)

| Sitio | Qué buscar | Licencia |
|-------|-----------|----------|
| **Poly Haven** (polyhaven.com/models) | Muebles antiguos, marcos, lámparas; también texturas de madera, piedra y yeso | CC0 |
| **Kenney** (kenney.nl, "Furniture Kit") | Muebles low-poly muy livianos | CC0 |
| **Sketchfab** | "cannon 19th century", "colonial table", "museum showcase", "flag" | Revisa cada uno |
| **Poly Pizza** | Objetos low-poly | CC0 o CC-BY |

Se comprimen igual que los avatares. Para ponerlos en el escenario de una puerta, en `sitios.js`:

```js
{ tipo: 'modelo', id: 'cima-canon', archivo: 'canon.glb', az: 120, r: 3.2, escala: 1, giro: 0 },
```

`az` es el ángulo alrededor del visitante (0 al frente, 180 atrás) y `r` la distancia en metros. Si el archivo
falta, simplemente no aparece.

La Sala de la Libertad ya tiene columnas, lámpara, bancas, la vitrina del cráneo de Sucre y la galería. Todo está
en `src/components/SalaMobiliario.jsx`.

### Columnas, luces y mesa de exhibición

```bash
blender -b --factory-startup -Y -P scripts/museo-columna-luces.py -- recursos-fuente/modelos/museo public/modelos
```

Salen `columna.glb`, `luz-techo.glb`, `foco-riel.glb` y `mesa-exhibicion.glb`. Las dos luces son de Evermotion
Archmodels vol. 152 (colección comercial): revisar la licencia antes de publicarlas en GitHub.

### Cráneo de Sucre

```bash
blender -b --factory-startup -P scripts/craneo-sucre.py -- recursos-fuente/modelos/CraneoSucre.glb public/modelos/craneo-sucre.glb
```

Sale `public/modelos/craneo-sucre.glb` (1,9 MB, 40 mil caras). Es un modelo hecho con IA: en la sala dice
"representación", no es una copia del cráneo verdadero.

### Espada de Bolívar y su estante

Los modelos (hechos con IA, 1,5 millones de caras y texturas de 4096 px cada uno) están en
`recursos-fuente/modelos/espadaBolivar.glb` y `estanteDEespada.glb`. Para las gafas:

```bash
blender -b --factory-startup -P scripts/espada-bolivar.py -- recursos-fuente/modelos/espadaBolivar.glb \
    recursos-fuente/modelos/estanteDEespada.glb public/modelos/espada-bolivar.glb public/modelos/estante-espada.glb
```

- `espada-bolivar.glb` (4,5 MB): la espada (0,95 m, 100 mil caras, texturas de 2048 px, origen en la empuñadura) y
  la vaina, como dos objetos `espada` y `vaina`.
- `estante-espada.glb` (1,9 MB): 1,5 m de ancho, 50 mil caras. No trae vidrio: lo pone `EspadaBolivar.jsx`. Si
  cambias el estante, copia las medidas que imprime el script (`MARCO ...`) en `VIDRIO` de ese archivo.

---

## 3. Cuadros

### Molduras de pared

Los paneles con moldura de la Sala de la Libertad salen de
`recursos-fuente/modelos/PARED/Neo_Classical_Wall_Panels/Neo_Classical_Wall_Panels.blend`:

```bash
blender -b --factory-startup -P scripts/molduras-pared.py -- \
    recursos-fuente/modelos/PARED/Neo_Classical_Wall_Panels/Neo_Classical_Wall_Panels.blend public/modelos/molduras-pared.glb
```

Sale `public/modelos/molduras-pared.glb` (13 KB): un panel, con `moldura` y `filete`. `Molduras` (en
`SalaMobiliario.jsx`) arma con él un panel alto detrás de cada cuadro y uno bajo sobre el zócalo (lista `PANELES`),
los curva sobre la pared y los junta en dos mallas.

### Piso de madera

Los pisos (Sala de la Libertad, hueco de abajo de las fotos 360° y terraza del mirador) usan el juego de texturas de
`recursos-fuente/modelos/pisomadera/Wood_Floor_001/tex/` (color, normal y brillo, 4096 px). Para las gafas:

```bash
python3 scripts/piso-madera.py recursos-fuente/modelos/pisomadera/Wood_Floor_001/tex public/texturas
```

Salen `public/texturas/piso-madera-{color,normal,rugosidad}.jpg` (1 MB en total). Las usa `usePisoMadera(metros)`
de `src/components/pisoMadera.js`: las tablas miden lo mismo en todos los pisos. Falta anotar de dónde es el juego de
texturas en `CREDITOS.md`.

### Puertas de madera tallada

Las 6 puertas de la sala (las 5 y la dorada del bonus) usan `recursos-fuente/modelos/puertamadera.glb` (hecho con IA,
1,5 millones de caras; marco y hoja lado a lado). Para las gafas:

```bash
blender -b --factory-startup -P scripts/puerta-madera.py -- recursos-fuente/modelos/puertamadera.glb public/modelos/puerta-madera.glb
```

Sale `public/modelos/puerta-madera.glb` (1,8 MB): `marco` (15 mil caras) y `hoja` (12 mil). `PuertaMuseo`
(`src/components/Museo.jsx`) los escala parejo para que el vano mida 0,91 × 2,1 m y refleja la hoja según el lado de
la bisagra. Si cambias el modelo, copia las medidas que imprime el script en `PM`.

### Marco tallado de la galería

Los cuadros de la Sala de la Libertad usan el marco tallado de `recursos-fuente/modelos/CuadroGaleria.glb` (hecho con
IA, 1,5 millones de caras), con su lámpara y su placa. Para las gafas:

```bash
blender -b --factory-startup -P scripts/marco-galeria.py -- recursos-fuente/modelos/CuadroGaleria.glb public/modelos/marco-galeria.glb
```

Sale `public/modelos/marco-galeria.glb` (1,9 MB, 30 mil caras) con tres objetos: `marco`, `lampara` y `placa`.
`MarcoReal` (en `src/components/Cuadro.jsx`) estira el marco para que el hueco mida lo que la imagen y lo gira en
los retratos verticales. Si cambias el modelo, revisa las medidas de `MR` en ese archivo. Las salidas con foto y los
cuadros de las salas siguen con el marco sencillo (`MarcoCuadro`), que es más liviano.

**Wikimedia Commons** (commons.wikimedia.org) es la mejor fuente: los retratos y pinturas del siglo XIX suelen
ser de dominio público, y cada archivo dice su licencia en su página. Búsquedas útiles:

- "Antonio José de Sucre retrato"
- "Batalla de Pichincha pintura"
- "Abdón Calderón"
- "Mariana Carcelén" o "Marquesa de Solanda"
- "Primer Grito de Independencia Quito 1809"
- "Batallón Albión" o "British Legion Bolívar"

Otras fuentes: fotos propias de los cuadros en la Casa de Sucre o el Templo de la Patria (pide permiso),
o el repositorio del Ministerio de Cultura y Patrimonio.

Formato: **JPG de unos 1200 px de ancho**. La proporción no importa: el marco se adapta a la imagen.
Nombres de la galería: `museo-primer-grito.jpg`, `museo-sucre.jpg`, `museo-carcelen.jpg`,
`museo-pichincha.jpg`, `museo-albion.jpg`, `museo-calderon.jpg`. Para cambiar títulos, textos u orden,
edita `MUSEO_CUADROS` en `src/data/sitios.js`.

---

## 4. Voces: guía y relator

Hay tres voces:

- **Guía** (el soldado): bienvenida, narración de cada puerta, preguntas, pistas y felicitaciones.
- **Relator** (voz en off): anuncia el lugar al llegar y lee los puntos informativos y los cuadros.
- **Sucre**: narra la Puerta 2 en primera persona, presenta cada sala de su casa y lee sus placas.
  La voz de Sucre la graba Wilmer: la hoja para grabar, con el nombre de cada archivo, es `docs/GRABAR_SUCRE.md`.
  Si grabas en el celular, `python3 scripts/convertir-voces.py <carpeta> [voz]` convierte y renombra todo de una vez.
  Primero puedes probar con `--probar`. Sirve igual para las voces `guia` y `relator`.

Primero genera el guion con los nombres de archivo:

```bash
npm run guion-audio
```

Eso crea `docs/GUION_AUDIO.md` (152 líneas, en tablas para grabar) y `audio-fuente/*.tsv`.
Si cambias un texto en `sitios.js`, vuelve a correrlo.

### Opción A: grabar con sus propias voces (recomendada)

Es lo que mejor se ve al exponer, y le da un toque humano: por ejemplo, Wilmer como guía y Jefferson como relator.

1. Graba con el celular o con Audacity, en un cuarto sin eco. Una línea por archivo.
2. Nombra cada archivo como dice la columna "Archivo" de `docs/GUION_AUDIO.md`.
3. Pásalos a MP3 liviano con volumen parejo. Si los grabaste en `grabaciones/` (wav o m4a):

   ```bash
   mkdir -p public/audio
   for f in grabaciones/*; do n=$(basename "${f%.*}"); ffmpeg -loglevel error -y -i "$f" -af loudnorm -ac 1 -ar 22050 -b:a 64k "public/audio/$n.mp3"; done
   ```

Se pueden mezclar: lo que no esté grabado lo dice la otra opción.

**Idea intercultural**: que el guía salude también en kichwa al inicio (por ejemplo, "Alli shamushka", bienvenido).
Validen la frase con un hablante de kichwa antes de grabarla.

### Opción B: generarlas con Piper (sin internet, gratis)

Piper es un lector de texto libre que corre en tu PC con Linux y tiene voces en español.

1. Instálalo: `pipx install piper-tts` (o mira las instrucciones actuales en el repositorio de Piper, en GitHub).
2. Descarga dos voces en español desde la lista oficial de voces de Piper (en Hugging Face, `rhasspy/piper-voices`):
   una masculina para el guía y otra distinta para el relator. Cada voz son dos archivos, `.onnx` y `.onnx.json`;
   déjalos juntos. Escucha las muestras antes de elegir.
3. Genera todo:

   ```bash
   npm run guion-audio
   scripts/generar-voces-piper.sh voces/<voz-guia>.onnx voces/<voz-relator>.onnx [voces/<voz-sucre>.onnx]
   ```

   El tercer modelo, para Sucre, es opcional: sin él, Sucre usa la voz del guía.

   El script no pisa los audios que ya existen, así que puedes grabar algunos y generar el resto.

### Opción C: la voz del navegador (ya funciona)

Si no hay MP3, la app usa la voz sintética del navegador (`speechSynthesis`), con tono distinto para guía y relator.
En Chrome y Edge de escritorio funciona; **en el navegador de las Quest hay que probarlo**, porque puede no tener
voces en español. Por eso conviene la opción A o B para la exposición.

### Controles de voz

- Botón **Voz: sí / no** arriba a la izquierda (computador) y en el Pasaporte (dentro de las gafas).
- **Repetir** en el panel del guía y **Escuchar** en cada punto o cuadro.
- Los textos siguen en pantalla siempre (subtítulos).

---

## 5. Fotos 360°

El espacio ya está listo: cada puerta muestra "FOTO 360° PENDIENTE" hasta que pongas la foto.
Nombres, formato y cómo tomarlas: `docs/PANORAMAS.md`. Al subir una foto, revisa en qué altura queda su horizonte
y ajusta `horizonte` en `sitios.js` si hace falta (ver `docs/ESCENARIO.md`).
Las panorámicas de 180° del celular también sirven: ver la sección final de `docs/PANORAMAS.md`.
