# Escenario: sala, salón mirador, cuadros y avatares

## Sala de la Libertad (museo)

Además de las 5 puertas, la sala tiene papel tapiz, zócalo de madera, cornisa, columnas entre las puertas,
una lámpara central y, en la pared de atrás, la **Galería de la Independencia**: 6 cuadros con marco dorado,
placa y lámpara de galería. Al tocar un cuadro se abre su ficha y el relator la lee. Hay dos bancas frente a
la galería, la vitrina del cráneo de Sucre (representación) y, al centro de la galería, la **espada de Bolívar** (réplica) en su
vitrina, que se puede tomar con la mano (`EspadaBolivar.jsx`). Todo está en `src/components/SalaMobiliario.jsx`;
los cuadros, en `MUSEO_CUADROS` de `src/data/sitios.js`.

## Salón mirador (puerta 4)

Cualquier puerta puede tener un **escenario 3D** delante de su foto 360°. Hoy lo tiene la puerta 4
(Mirador Cima de la Libertad): una terraza de madera con baranda, mesa con maqueta de la batalla,
faroles, plantas, tres cuadros y dos avatares. La foto de Quito se ve de fondo.

## Qué es provisional y cómo cambiarlo

| Elemento | Hoy | Cómo reemplazarlo |
|----------|-----|-------------------|
| Cuadros (3) | Marco con el aviso "Imagen pendiente" | Deja `cuadro-1.jpg`, `cuadro-2.jpg` y `cuadro-3.jpg` en `public/cuadros/` y cambia título y texto en `src/data/sitios.js` |
| Avatar guía | Soldado de primitivas | `public/modelos/guia.glb` (ver `docs/RECURSOS.md`) |
| Avatar de Sucre | Casaca azul y bicornio de primitivas | `public/modelos/sucre.glb` |
| Maqueta | Loma, camino y fichas azules (patriotas) y rojas (realistas) | Reemplazar `Mesa` en `Escenario.jsx` por un modelo del Templo de la Patria |
| Piso, baranda, faroles | Generados por código | Se pueden dejar |

Al tocar un cuadro o un avatar se abre el mismo panel de información que los puntos amarillos.

## Cómo agregar objetos a otra puerta

En `src/data/sitios.js`, agrega a la puerta un bloque `escenario`:

```js
escenario: {
  tipo: 'mirador',
  items: [
    { tipo: 'cuadro', id: 'x-cuadro-1', archivo: 'x1.jpg', titulo: 'Título', texto: 'Texto', az: -58, r: 3.0, y: 1.35 },
    { tipo: 'avatar', id: 'x-avatar', estilo: 'soldado', nombre: 'Nombre', az: 38, r: 2.5, titulo: 'Título', texto: 'Texto' },
    { tipo: 'modelo', id: 'x-canon', archivo: 'canon.glb', az: 120, r: 3.2, escala: 1, giro: 0 },
  ],
},
```

- `az`: ángulo en grados alrededor del visitante (0 al frente, positivo a la derecha, 180 atrás).
- `r`: distancia en metros. El piso mide 4,2 m de radio.
- `estilo` del avatar: `soldado`, `sucre` o `manuela` (agrega más en `ESTILOS` de `Avatar.jsx`).
- `voz: 'guia'` en un avatar hace que su ficha la lea el guía y que gesticule cuando él habla; sin eso la lee el relator.
- `tipo: 'modelo'` carga `public/modelos/<archivo>`; si falta, no aparece. El visitante puede caminar por el piso
  del mirador (hasta 3,6 m del centro), así que no pongas objetos donde estorben.

## Cuidados con las gafas

- Cada objeto cuesta rendimiento. Evita más de unas pocas decenas de piezas y no uses luces de punto ni sombras.
- Los modelos glTF deben pesar poco (menos de 2 MB cada uno, texturas de 1024 px).
- Las imágenes de cuadros: 1200×850 px en JPG es suficiente.

## Ajuste del horizonte

La foto de Quito tiene el horizonte al 42% desde arriba, no a la mitad. Por eso la puerta 4 tiene
`horizonte: 0.42` en `sitios.js`: corre la foto para que el horizonte quede a la altura de los ojos.
Con otra foto, ajusta ese número (0.5 si el horizonte está justo a la mitad).
