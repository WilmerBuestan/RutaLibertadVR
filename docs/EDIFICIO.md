# Edificio del museo

Los planos de Wilmer están en `recursos-fuente/planos/` (arquitectónico, estructural y eléctrico).

**Los planos parecen hechos con IA:** algunos textos están deformados y las medidas cambian entre hojas. Por ejemplo,
la sala de control mide 5,00 o 6,90 m y el vestíbulo 6,5 o 9,5 m. Se usan como guía de la forma y de cómo se
reparten los espacios. Las medidas se corrigieron para que cuadren con las áreas.

![Propuesta](planta-propuesta.png)

## Qué hay en cada parte

| Parte | Medidas | Qué tiene |
|---|---|---|
| Vestíbulo (sur) | 9,5 × 9,5 m | Portón de la calle. Calderón recibe. Guardia en el control de seguridad. Tienda, baños y control con la puerta cerrada. Puerta abierta al Salón de época. Maqueta de la Rotonda de Guayaquil |
| Rotonda de los portales | octógono de 15 m, 186 m² | Cúpula colonial con linterna, 8 columnas. Portales 1 a 5 en las diagonales y al norte. Pedestal con el mapa, el pasaporte y la Zona de test; ahí se abre el bonus |
| Galerías de la Memoria (oeste) | 12,5 × 12,5 m | Los cuadros. Nichos con Sucre, Bolívar, Mariana Carcelén y Manuela Sáenz. Con el estilo del Salón de época: paneles celestes con marcos dorados, piso de tablas, techo liso y dos arañas de cristal |
| Armería (este) | 12,5 × 12,5 m | Espada de Bolívar. Bóveda con el cráneo de Sucre. Armas y uniformes de la época |
| Salón de época (escena aparte) | 8,4 × 11 m | Escaneo 3D de un salón neoclásico (`Salon.jsx`), se entra desde el vestíbulo |

Decisiones de Wilmer:
- Portales coloniales, no futuristas.
- El cuarto personaje es Manuela Sáenz. Su texto va primero al guion.
- Tienda, baños y sala de control tienen la puerta cerrada.
- El edificio reemplaza la sala rectangular.
- Los modelos de armas y uniformes los genera Claude, y Wilmer los puede reemplazar después.

## Cómo se arma

1. `python3 scripts/planta-museo.py` escribe `src/data/planta.json`, con las medidas, los muros y sus vanos, y dónde
   va cada cosa. Es la única fuente de las medidas.
2. `blender -b --factory-startup -P scripts/edificio-museo.py -- src/data/planta.json public/modelos/edificio.glb public/modelos/edificio-luz.png 96`
   arma el modelo y hornea la luz (unos 10 minutos con 96 muestras; con 8 sale en 1 minuto para probar). Ese archivo sirve también si algún día se pasa a Unity.
3. La app (`src/edificio.js`, `Edificio.jsx`) carga el modelo. Las paredes no se atraviesan: los vanos de paso
   quedan libres.

## Etapas

1. **Bloques (hecha):** sirvió para medir en las Quest 2 antes de vestirlo. El contador de cuadros por segundo sale
   con `?fps`. En el computador sin tarjeta de video el contador marca poco y no cuenta;
   lo que vale es lo que marque en las gafas.
2. **Materiales y luz (hecha):** arcos de medio punto, zócalo almagre, ventanas con reja y alféizar de piedra,
   cielo raso de tablas con vigas, cúpula con nervios y linterna, columnas con basa y capitel, pisos de barro y
   madera, plaza empedrada. Texturas CC0 de Poly Haven en `public/texturas/museo/` (sin internet).
   - La luz (sol, cielo, linterna y las lámparas del plano eléctrico, con sombras y rebotes) se calcula una vez en
     Blender con Cycles y se guarda en `public/modelos/edificio-luz.png`, en una segunda capa de UV.
   - En la app el edificio usa `MeshBasicMaterial` con esa imagen: las gafas no calculan ninguna luz para él.
     Las luces de la escena son solo para los personajes.
   - Si se cambia la planta hay que volver a hornear. La imagen se guarda a la mitad de brillo y la app la
     multiplica (`INTENSIDAD_LUZ` en `Edificio.jsx`).
3. **El contenido en su sitio (hecha).** El edificio ya es el museo: la sala rectangular se quitó. Dónde va cada
   cosa está en `src/sala.js`. El visitante empieza en la rotonda, al sur del pedestal y mirando al norte; el
   edificio se corre 4,5 m (`DZ` en `src/edificio.js`).
   - **Rotonda:** los cinco portales de piedra, de la Puerta 1 (suroeste) a la 5 (sureste) en el sentido del reloj.
     El pedestal tiene un mapa ilustrativo de la ruta y encima cuelga una araña. La Zona de test y el panel del guía
     están a su lado. Hay letreros sobre los tres pasos.
   - **Galerías de la Memoria (oeste):** los cuadros y, en los nichos, Bolívar, Manuela Sáenz, Sucre y Mariana.
     Manuela habla con el texto del guion; su voz es de Piper (`es_AR-daniela-high`). Todavía no tiene modelo
     (`public/modelos/manuela.glb`): se dibuja con formas simples.
   - **Armería (este):** la espada de Bolívar al centro, un cañón, dos armeros con fusiles, sables cruzados y tres
     maniquíes con uniformes (patriota, Batallón Albión, realista). Son representaciones simples hechas por Claude
     (`Armeria.jsx`), para cambiarlas por modelos. El cráneo de Sucre está en la bóveda.
   - **Vestíbulo:** Calderón entra desde aquí. Están la puerta dorada del bonus, el retrato de Calderón y las
     puertas cerradas de la tienda, los baños y la sala de control. El portón está abierto y da a la plaza.
4. **Exterior (hecha):** los muros de afuera son de piedra. Esto lo decide solo el script: toda cara que no da a una
   sala pasa a `piedra`.
   - Tejados de teja a cuatro aguas en las alas y a dos aguas en el vestíbulo.
   - Fachada principal de 7,6 m con tres puertas balconeras, un balcón corrido de madera y cornisa.
   - Jardineras con flores en todas las ventanas.
   - Gradas de cuatro escalones, plaza empedrada y el letrero del museo.
   - El guardia espera junto a las gradas. Wilmer pasará su modelo (`public/modelos/guardia.glb`); mientras, se ve
     con formas simples.
   - Al bajar las gradas, el visitante baja con ellas (`alturaPiso` en `src/edificio.js`).

5. **La calle (hecha):** casas coloniales e iglesia alrededor de la plaza, montañas y cielo
   (`scripts/calle-museo.py`, `Calle.jsx`). Los modelos descargados se ponen con `docs/MODELOS.md`.

6. **La Plaza Grande al atardecer (hecha):** el museo queda frente al Palacio de Carondelet, como en la Plaza Grande
   de Quito. Es una versión simplificada para la visita, no una copia exacta.
   - Palacio blanco de 66 m al sur, sobre una terraza, con columnata en la planta baja, balaustrada corrida arriba,
     cuerpo central con frontón, reloj y la bandera del Ecuador.
   - En el centro, el Monumento a la Independencia: gradas con esferas y cadenas, pedestal con placas, el león y el
     cóndor de bronce, la columna y la Libertad con la antorcha.
   - Cuatro jardines con setos, árboles, palmeras, flores, bancas y faroles. La iglesia pasó a las casas del oeste.
   - Atardecer: `src/data/ambiente.json` manda en la luz horneada, las luces de los personajes, la bruma y el cielo
     (degradado propio, `Calle.jsx`). El monumento y los setos no se atraviesan (`src/plaza.js`).
   - La Catedral al este, con su portada de piedra, cúpulas verdes y campanario, y gente paseando por la plaza
     (`Paseantes.jsx`).
   - El Palacio Arzobispal al oeste, con cafés; el Monumento es el modelo de Wilmer (`Monumento.jsx`); las gradas
     de la Catedral se suben.

Pendiente: modelos de Manuela y del guardia, y medir los cuadros por segundo en las
gafas.
