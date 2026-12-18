# Contenido

La fuente del texto es el documento de Claude Docs **"Guion y preguntas - Ruta de la Libertad VR (Fase 1)"**
(19-nov-2026, con fuentes de prensa y públicas). Está cargado en `src/data/sitios.js`.
Si cambias el guion, cambia ese archivo: no hay textos en otro lugar.

## Decisiones ya tomadas (de Wilmer)

- Se mantienen las dos fechas del Museo de Cera: 10-ago-1809 y 2-ago-1810.
- Matrimonio de Sucre y Mariana Carcelén: 1828.
- Altura de la Cima de la Libertad: unos 3.200 m.
- Calderón: se cuentan las dos versiones de su muerte (en el campo el 24-may, o en Quito el 7-jun-1822).
- Tono del guía: soldado amable que tutea; frases cortas (unos 90 caracteres).

## Estructura por puerta

| # | Puerta | Insignia | Puntos | Preguntas |
|---|--------|----------|--------|-----------|
| 1 | Museo de Cera | Primer Grito | 3 | 10 de agosto; presos de 1809 |
| 2 | Casa Museo de Sucre | Gran Mariscal | 4 | Título por Ayacucho; Mariana Carcelén |
| 3 | Templo de la Patria | Soldado Desconocido | 5 | Tumba del Soldado Desconocido; maqueta |
| 4 | Mirador Cima de la Libertad | Cima | 4 | Batallón que detuvo al Aragón; fecha de Pichincha |
| 5 | Rucu Pichincha | Héroe Calderón | 4 | Significado de rucu; qué hizo Calderón |

Además: bienvenida del guía (7 líneas), cierre (5 líneas) y frases fijas (entrada, regreso, falla, acierto, puerta bloqueada, y la invitación de Calderón frente al museo).

## El guía es Abdón Calderón

Desde el 5-dic-2026 el guía de la ruta es el teniente Abdón Calderón (rótulo: `GUIA` en `sitios.js`).
Ojo: en la Puerta 5 la narración y los puntos hablan de él en tercera persona ("Aquí recordamos a Abdón Calderón…",
"Su muerte se cuenta de dos formas"). Dicho por él suena raro. Hay que decidir si se reescribe en primera persona
o si esa parte la lee el relator. Cualquier cambio de texto va primero al guion de Claude Docs.

## Por verificar antes de presentar

- [ ] Texto de las figuras y salas del Museo de Cera y del Templo de la Patria, con el personal del museo.
- [ ] Cifras de tropas (2.900 a 2.971 patriotas; 1.894 a 3.000 realistas): el punto de la Cima dice que varían según la fuente.
- [ ] Año del matrimonio de Sucre (1828 en El Comercio y Vistazo; Expreso dice 1830).
- [ ] Altura de la Cima (3.200 m en El Universo; Wikipedia habla de cerca de 3.500 m).
- [ ] Las pistas de la pregunta 1 de la Puerta 1 y de la pregunta 2 de la Puerta 2 son provisionales (sin respaldo en fuentes).
- [ ] El obelisco de 1922 del Templo de la Patria no apareció en las fuentes; no se incluyó.
- [ ] Posible mejora: los textos están pensados para ~90 caracteres; revisar que se lean cómodos con las gafas puestas.

## Fuentes consultadas

El Universo (Templo de la Patria), El Comercio, Expreso, Primicias (24 de Mayo y Abdón Calderón), Vistazo,
Wikipedia (Batalla de Pichincha y volcán Pichincha), Britannica (Sucre) y la tesis de la UDLA sobre la Casa de Sucre.
Los enlaces están al final del documento de Claude Docs.

## Placas de la Casa de Sucre (5-dic-2026)

Los 12 puntos nuevos de la Puerta 2 y los 3 cuadros nuevos de la galería salen de las placas que Wilmer fotografió
en el museo (textos resumidos, citas literales entre comillas latinas). Están en el guion de Claude Docs.

- [ ] La placa del Marquesado de Solanda dice "creado por el Rey Carlos III el 27 de abril de 1700"; en 1700 reinaba
  Carlos II. El guion solo usa la fecha.
- [ ] El punto "Placa de la casa" (1714) no coincide con nada de la placa de la entrada; confirmar el año.
- [ ] Los nombres de las salas (sala de operaciones, gran salón, sala del retrato) son descriptivos: no se anotó el
  nombre oficial de cada una.
- [ ] Carta «Extraño a Mariana» (dormitorio): en la foto la palabra «reunirme» queda tapada en parte.

En la Puerta 2 narra Sucre en primera persona (voz `sucre`) y lee las placas. En la sala de su retrato narra Calderón (voz `guia`). Las placas que se ven en la foto
se tocan encima (campo `foto: [u, v]` del punto en `sitios.js`).

## Paseo bonus por el Centro Histórico

Datos de conocimiento general, sin fuente de prensa todavía. Por verificar:

- [ ] Carondelet lleva el nombre del barón de Carondelet, presidente de la Real Audiencia de Quito.
- [ ] UNESCO declaró a Quito Patrimonio Cultural de la Humanidad en 1978.
- [ ] El nombre oficial de La Ronda es calle Juan de Dios Morales (patriota del 10 de agosto de 1809).
- [ ] La estatua de Sucre en la Plaza de Santo Domingo señala hacia el Pichincha.
- [ ] La mampara de El Sagrario se atribuye a Bernardo de Legarda (siglo XVIII).

## Galería del museo

Los 9 cuadros de la Sala de la Libertad (6 originales + Bolívar y las dos cartas) (`MUSEO_CUADROS` en `sitios.js`) usan solo datos que ya están en el guion
de las puertas: 10-ago-1809, Sucre (Cumaná 1795, Ayacucho 1824), Mariana Carcelén (1828), Pichincha, Albión y Calderón.
Valen las mismas verificaciones de arriba (por ejemplo, el año del matrimonio).

## Voces

Todo lo que se lee en pantalla también se dice en voz alta: el **guía** (soldado) y el **relator** (voz en off).
La lista completa, con el nombre de cada audio, sale de `npm run guion-audio` en `docs/GUION_AUDIO.md`.
Si cambias un texto aquí, vuelve a correr ese comando y regraba la línea. Cómo grabar o generar: `docs/RECURSOS.md`.
Un punto puede seguir usando `audio: 'archivo.mp3'` para un nombre de archivo propio.

## Cráneo de Sucre (vitrina de la sala)

- **Heridas:** reconocimiento del cirujano del batallón Vargas, Alejandro Floot, 6 de junio de 1830: «tres heridas: dos
  superficiales en la cabeza, hechas con cortados de plomo, y una sobre el corazón, que causó la muerte» (Grisanti,
  *Procesos contra los asesinos de Sucre*, p. 291, citado por
  [El Comercio](https://www.elcomercio.com/tendencias/ultima-morada-mariscal-antonio-jose)).
- **Hallazgo de los restos:** 24 de abril de 1900, en Quito
  ([Vistazo](https://www.vistazo.com/investigacion/2026-05-24-restos-sucre-hallazgo-controversia-pericia-forense-70-anos-misterio-secretos-ecuador-EA10987333)).
- **Pendiente:** copiar este texto al guion de Claude Docs (el 6-dic-2026 no había conexión).
