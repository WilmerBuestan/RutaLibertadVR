# Edificio del museo

Los planos de Wilmer están en `recursos-fuente/planos/` (arquitectónico, estructural y eléctrico).

**Los planos parecen hechos con IA:** algunos textos están deformados y las medidas cambian entre hojas. Por ejemplo,
la sala de control mide 5,00 o 6,90 m y el vestíbulo 6,5 o 9,5 m. Se usan como guía de la forma y de cómo se
reparten los espacios. Las medidas se corrigieron para que cuadren con las áreas.

![Propuesta](planta-propuesta.png)

## Qué hay en cada parte

| Parte | Medidas | Qué tiene |
|---|---|---|
| Vestíbulo (sur) | 9,5 × 9,5 m | Portón de la calle. Calderón recibe. Guardia en el control de seguridad. Tienda, baños y control con la puerta cerrada |
| Rotonda de los portales | octógono de 15 m, 186 m² | Cúpula colonial con linterna, 8 columnas. Portales 1 a 5 en las diagonales y al norte. Pedestal con el mapa, el pasaporte y la Zona de test; ahí se abre el bonus |
| Galerías de la Memoria (oeste) | 12,5 × 12,5 m | Los cuadros. Nichos con Sucre, Bolívar, Mariana Carcelén y Manuela Sáenz |
| Armería (este) | 12,5 × 12,5 m | Espada de Bolívar. Bóveda con el cráneo de Sucre. Armas y uniformes de la época |

Decisiones de Wilmer:
- Portales coloniales, no futuristas.
- El cuarto personaje es Manuela Sáenz. Su texto va primero al guion.
- Tienda, baños y sala de control tienen la puerta cerrada.
- El edificio reemplaza la sala rectangular.
- Los modelos de armas y uniformes los genera Claude, y Wilmer los puede reemplazar después.

## Cómo se arma

1. `python3 scripts/planta-museo.py` escribe `src/data/planta.json`, con las medidas, los muros y sus vanos, y dónde
   va cada cosa. Es la única fuente de las medidas.
2. `blender -b --factory-startup -P scripts/edificio-museo.py -- src/data/planta.json public/modelos/edificio.glb`
   arma el modelo. Ese archivo sirve también si algún día se pasa a Unity.
3. La app (`src/edificio.js`, `Edificio.jsx`) carga el modelo. Las paredes no se atraviesan: los vanos de paso
   quedan libres.

## Etapas

1. **Bloques (hecha):** se ve con `?edificio`, que también muestra el contador de cuadros por segundo. Sirve para
   medir en las Quest 2 antes de vestirlo. En el computador sin tarjeta de video el contador marca poco y no cuenta;
   lo que vale es lo que marque en las gafas.
2. Materiales coloniales: piedra, cal, madera, tejas, ventanas y la luz pintada en las texturas desde Blender.
3. El contenido en su sitio: portales, galerías, armería y pedestal. Los modelos de armas y uniformes los genera
   Claude.
4. La fachada colonial y la calle, con el guardia.
