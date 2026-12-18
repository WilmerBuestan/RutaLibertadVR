# Modelos descargados: dónde buscarlos y dónde ponerlos

Las personas que caminan, las bancas, mesas, sillas, faroles, la pileta y el cielo se pueden bajar ya hechos. Esta
guía dice dónde buscarlos, qué licencia sirve y cómo ponerlos en la plaza o en el museo sin tocar el código.

## 1. Dónde buscar

| Qué | Sitio | Licencia | Cómo buscar |
|-----|-------|----------|-------------|
| Gente caminando (con animación) | [Quaternius](https://quaternius.com) | CC0 | Packs "Ultimate Animated Character Pack", "Universal Animation Library". Vienen en glTF y con animación *Walk* |
| Gente caminando | [Mixamo](https://www.mixamo.com) | Gratis con cuenta Adobe | Personaje + animación "Walking". Bajar en FBX y convertir (abajo). Así se hizo Calderón |
| Gente, muebles, cosas | [Kenney](https://kenney.nl/assets) | CC0 | "Animated Characters", "Furniture Kit". Estilo simple |
| Muebles y objetos realistas | [Poly Haven, modelos](https://polyhaven.com/models) | CC0 | Sillas, mesas, bancas, macetas, faroles. Bajar en **glTF** y **1k** |
| De todo | [Sketchfab](https://sketchfab.com/search?features=downloadable&type=models) | Mirar cada uno | Filtrar por "Downloadable" y licencia CC0 o CC BY. Buscar: `colonial bench`, `wooden chair`, `street lamp`, `fountain`, `peasant walking`, `poncho`, `19th century` |
| Cielos y atardeceres | [Poly Haven, HDRIs](https://polyhaven.com/hdris/outdoor) | CC0 | Categorías "Sunrise/Sunset" o "Partly Cloudy". Bajar **Tonemapped JPG** en 4K |
| Texturas | [ambientCG](https://ambientcg.com) | CC0 | Si hace falta otra piedra, madera o tela |

**Licencias.** El repositorio es público, así que solo sirven modelos que se puedan compartir:
- **CC0:** se usa sin más.
- **CC BY:** hay que anotar el autor en `docs/CREDITOS.md`.
- **No usar:**
  - Sketchfab "Standard" o "Editorial"
  - modelos sacados de juegos
  - modelos que dicen "no redistribuir"

**Para que corra bien en las Quest 2:**
- Formato `.glb` (glTF binario).
- Menos de 5 MB por modelo y texturas de 1k o 2k.
- Un mueble: menos de 20 mil caras. Una persona: menos de 30 mil.
- Si un modelo viene en **FBX** (Mixamo), conviértelo:
  `blender -b --factory-startup -P scripts/fbx2glb.py -- archivo.fbx public/modelos/decorado/archivo.glb walk`
  (el último dato es el nombre de la animación: con `walk` el paseante la encuentra).
- Si pesa mucho: `scripts/optimizar-modelo.py` (ver `docs/RECURSOS.md`). Ese script lo deja de 1,75 m: sirve para
  personas, no para muebles.

**Época.** La batalla de Pichincha fue en 1822. Para la gente de la plaza busca ropa de la época, de campo o andina:
poncho, sombrero, falda larga o capa. Evita la ropa moderna o de fantasía. Para muebles, madera oscura y hierro forjado.

## 2. Dónde ponerlos

1. Copia el `.glb` en `public/modelos/decorado/`.
2. Anótalo en `public/modelos/decorado/lista.json`.
3. Recarga la página. No hace falta reconstruir Docker: esa carpeta está montada.

Si un archivo no carga, se salta y lo demás sigue. En la consola del navegador sale un aviso con su nombre.

### El mapa (metros)

El centro de la rotonda es (0, 0). **x** crece al este (derecha al entrar por el portón mirando al norte) y **z** al
sur. Si no pones **y**, el modelo se apoya en el piso: sobre el museo o abajo en la plaza.

```
            z = -30  casas del norte
  x = -42                                                   x = 46
  casas      galerías (-22..-10)  ROTONDA (0,0)  armería (10..22)     casas del este
  del oeste (z -23..26)   vestíbulo (z 10..20)                          (z -23..26)
                          portón z = 20, gradas hasta z = 23
            calle Venezuela z 24..32
  PALACIO     calle  ┌──────── PLAZA x -32..32, z 33..97 ────────┐  calle    CATEDRAL
  ARZOBISPAL  Chile  │ paseo alrededor, 8 jardines en cuña,       │  Espejo   atrio x 40..46
  x = -42     -38..-32│ MONUMENTO en (0, 65), anillo de radio 11,5 │  32..40   z 30..104,
  cafés x -40         └────────────────────────────────────────────┘           escalinata en z 78
            calle García Moreno z 97..105, vereda hasta 106,5
            PALACIO DE CARONDELET (terraza desde z = 106,5)
```

Las medidas exactas las escribe `scripts/calle-museo.py` en `src/data/plaza.json`.

Ya hay gente caminando (`Paseantes.jsx`, figuras simples) y carretas por las calles (`Carretas.jsx`). Los paseantes
descargados se suman a ellos.

### Carretas

La carreta es la «Wooden cart» de amanmelle; el caballo, los bueyes y el jinete son modelos animados. Para cambiar
la carreta basta otro `.glb` de dos ruedas con el eje a lo largo de x:
`blender -b --factory-startup -P scripts/carreta.py -- public/modelos/carreta.glb otra.glb` separa solas las ruedas.

Lugares buenos:
- **Paseantes:** por los caminos en cruz del jardín (x = 0 o z = 47) y frente al museo (z 25..34).
- **Bancas y faroles:** ya hay alrededor de los jardines; agrega más frente al museo, en z = 30.
- **Mesas y sillas de café:** frente a las casas del este (x ≈ 33).
- **Dentro del museo:**
  - galerías: x de -21 a -11, z de -5 a 5
  - armería: x de 11 a 18, z de -5 a 5
  - vestíbulo: x de -4 a 4, z de 11 a 19

### `lista.json`

```json
{
  "objetos": [
    { "archivo": "pileta.glb", "x": 0, "z": 36 },
    { "archivo": "banca.glb", "x": -4, "z": 30, "giro": 180 },
    { "archivo": "banca.glb", "x": 4, "z": 30, "giro": 180 },
    { "archivo": "farol.glb", "x": -30, "z": 46, "escala": 1.2 },
    { "archivo": "silla.glb", "x": 1.5, "z": 13, "y": 0 }
  ],
  "paseantes": [
    { "archivo": "campesino.glb", "ruta": [[-30, 28], [30, 28], [30, 45], [-30, 45]], "velocidad": 1.1 },
    { "archivo": "senora.glb", "ruta": [[36, -20], [36, 45]], "velocidad": 0.9 }
  ]
}
```

- **giro:** en grados. Con 0, el modelo mira al sur (hacia +z); con 180, al norte, hacia el museo.
- **escala:** si sale gigante, es que viene en centímetros: prueba `0.01`. Si sale chico, `1.5` o `2`.
- **ruta:** puntos [x, z] por donde camina. Al llegar al último, vuelve al primero. Si una ruta es de ida y vuelta,
  pon los puntos de ida y luego los de vuelta.
- **velocidad:** m/s. Una persona camina a 1,0–1,4.
- Si camina de espaldas o de lado, agrega `"giro": 180` o `90` al paseante.
- El mismo archivo se puede usar muchas veces.
- Un paseante usa la animación que tenga "walk" en el nombre. Si no tiene ninguna, se desliza quieto.

## 3. El cielo

- Guarda el JPG del cielo como `public/cielos/cielo.jpg` (equirectangular, 2:1) y recarga.
- Sin ese archivo, se ve el cielo pintado del atardecer (degradado con sol y halo, sin archivos).

La hora del día está en `src/data/ambiente.json`: el sol, sus colores, la bruma y los colores del cielo. La luz del
edificio está horneada con ese mismo sol. Si cambias el sol (por ejemplo, a mediodía), vuelve a hornear con
`scripts/edificio-museo.py` (unos 4 minutos); si solo cambias los colores del cielo (`app.cielo`), basta con recargar.
Una foto de cielo en `public/cielos/cielo.jpg` debe ser de la misma hora (atardecer), o no calzará con la luz.

## 4. Modelos muy pesados

Si un modelo tiene cientos de miles de caras o texturas de 4K (por ejemplo, los hechos con IA), bájalo antes con:

```
blender -b --factory-startup -P scripts/optimizar-decorado.py -- entrada.glb public/modelos/salida.glb 90000 1024 ancho=15
```

Acepta `.glb`, `.fbx` y `.obj`. Los números son las caras, el tamaño de textura y la medida real (`ancho=` o `alto=`,
en metros). Archivos de Cinema 4D (`.c4d`) no se pueden abrir: expórtalos antes como `.fbx` u `.obj`.

## 4b. Modelos animados (animales, jinetes)

Con esqueleto y animaciones no sirve Blender (al reexportar se torcían): se usa gltf-transform.

```bash
npm i --prefix ~/.cache/ruta-libertad-gltf @gltf-transform/cli@4      # una vez
node scripts/optimizar-animado.mjs entrada.glb public/modelos/caballo.glb 9000 512 alto=2.0 Walk,"6 Eat" cuerpo
```

Después se usan con `useAnimado('caballo', 'Walk')` (`src/components/Animado.js`). Mirar en la app hacia dónde
quedan mirando; en `Carretas.jsx` está `GIRO` por si alguno viene al revés.

## 4c. Busto de Bolívar y maqueta de la Rotonda

```bash
G=~/.cache/ruta-libertad-gltf/node_modules/.bin/gltf-transform
blender -b --factory-startup -P scripts/busto-bolivar.py -- day63_simon_bolivar.glb b1.glb
$G simplify b1.glb b2.glb --ratio 0.4 --error 0.001 --lock-border && $G resize b2.glb b3.glb --width 1024 --height 1024
$G prune b3.glb public/modelos/busto-bolivar.glb
blender -b --factory-startup -P scripts/maqueta-rotonda.py -- roundabout_monument__monumento_a_la_rotonda.glb r1.glb
$G resize r1.glb r2.glb --width 512 --height 512 && $G jpeg r2.glb r3.glb --formats "*" --quality 85
$G prune r3.glb public/modelos/maqueta-rotonda.glb
```

## 5. Si prefieres no editar la lista

Deja los archivos en `public/modelos/decorado/` y dime qué es cada uno: yo los acomodo, ajusto escalas y rutas y los
reviso con capturas.
