# Bitácora

## 2026-10-13
- Se elige el tema Ruta de la Libertad VR y se registra en la matriz de la materia.

## 2026-10-26 / 27
- Entregable 1P en Word (13 secciones) y presentación de 12 minutos.
- Fase 1 reducida a Quito con museo virtual, soldado guía y puertas.
- Primer plan técnico: Unity 6.3 con las Meta Quest conectadas por Link.

## 2026-11-09
- Se completan las columnas nuevas de la matriz (Problemática, Objetivo General, Público,
  Alcance, Fuera de Alcance) y se corrige la descripción para que coincida con la Fase 1 en Quito.

## 2026-11-19
- En Windows se arma el proyecto Unity 6.3 (sala, 5 puertas, guía, preguntas, pasaporte) y el guion real en Claude Docs.

## 2026-12-03
- Cambio de enfoque: se reconstruye en **React + Three.js (WebXR) con Docker** en lugar de Unity.
  Motivo: más rápido de iterar, corre en el navegador de las gafas y no depende de Quest Link ni de Windows.
- Primera versión funcional:
  - Sala de la Libertad con 5 puertas, soldado guía, panel del guía y Pasaporte de la Libertad.
  - Panoramas 360° con puntos informativos (texto, audio opcional).
  - Preguntas, medallas y desbloqueo de puertas; progreso guardado en el navegador.
  - Docker: producción (nginx), desarrollo (Vite) y HTTPS (Caddy).
- Se carga el **guion real** del documento de Claude Docs (2 preguntas con pista por puerta, insignias, bienvenida y cierre).
- Probado en navegador de escritorio con el flujo completo (bienvenida, narración, fallo con pista, 5 insignias, cierre). Falta probar en las gafas.
- Error al correr Docker: el comentario pegado tras el comando (`# http://...`) se interpretó como servicio (`no such service: #`) en zsh. Se quitaron los comentarios de los bloques de comandos.
- Se agrega la foto 360° de Quito en la puerta 4 y el **salón mirador** (terraza, mesa con maqueta, 3 cuadros con imagen reemplazable, avatares del guía y de Sucre). Se corrige el horizonte de la foto. Nuevos docs: `ESCENARIO.md` y `EXPOSICION.md`.
- Pantalla negra en Docker: nginx devolvía 403 (Forbidden) en las fuentes porque los archivos tenían permisos 600. Se agregó `chmod -R a+rX /app/dist` en el Dockerfile.
- Docker: `docker compose config` valida, pero no se pudo construir la imagen aquí (sin daemon). Probar en tu PC.

## 2026-12-03 (tarde)
- **Voces**: guía (soldado) y relator (voz en off). Cada línea busca `public/audio/<clave>.mp3` y, si falta,
  usa la voz del navegador. Botones Voz sí/no, Repetir y Escuchar. `npm run guion-audio` genera
  `docs/GUION_AUDIO.md` (113 líneas) y `scripts/generar-voces-piper.sh` las genera con Piper sin internet.
- **Movimiento**: joystick izquierdo para caminar y derecho para girar a saltos (gafas); W A S D en el computador.
  Solo en la sala (5 m) y en el mirador (3,6 m).
- **Sala amueblada**: papel tapiz, zócalo, cornisa, columnas, lámpara, piso de baldosas, Galería de la Independencia
  (6 cuadros con ficha leída por el relator), bancas y vitrinas.
- **Cuadros mejorados**: marco dorado en capas, paspartú, placa con título, lámpara de galería y proporción según la imagen.
- **Avatares glTF**: si existe `public/modelos/guia.glb` (o `sucre.glb`, `manuela.glb`) se usa con sus animaciones;
  si no, el de primitivas. Los guías giran para mirar al visitante y gesticulan al hablar. Probado con un modelo de
  ejemplo de three.js (cargó y animó; se borró después). Muebles .glb con `tipo: 'modelo'` en el escenario.
- Docker: se montan también `public/cuadros` y `public/modelos`. Esta vez la imagen sí se construyó aquí.
- Nuevos docs: `RECURSOS.md` (dónde conseguir avatares, muebles, cuadros y voces), `GUION_AUDIO.md`, `CREDITOS.md`.

## 2026-12-03 (noche)
- **Asistente con modelo real**: el FBX de Mixamo "Start Walking" (55 MB) se convirtió con Blender a
  `public/modelos/asistente.glb` (3 MB) con `scripts/fbx2glb.py`. El FBX original se movió a `recursos-fuente/modelos/`.
- Entra caminando desde la puerta 4 hasta su sitio (la app le quita el avance a la animación y lo mueve al mismo
  ritmo) y recién al llegar empieza la bienvenida. Repite la entrada al ponerse las gafas o al reiniciar.
  Al parar queda en la pose del primer cuadro y gira para mirar al visitante.
- Error corregido en la prueba: al parar quedaba en pose "T" porque la pose era un clip de duración cero.

## 2026-12-05
- **Guía del museo** (modelo creado por Wilmer con IA): venía sin esqueleto, con 1,5 M de caras y 76 MB. Se optimizó
  con `scripts/optimizar-modelo.py` a 60 mil caras y 2 MB (`public/modelos/guia-museo.glb`). Al recortar sin unir
  antes los vértices de las costuras salían huecos en la cara; se corrigió. El original y un FBX para Mixamo
  quedaron en `recursos-fuente/modelos/`.
- **Camina a las puertas**: tras la bienvenida va a la puerta 1 y, con cada medalla, a la siguiente; espera al lado
  mirando al visitante. Durante bienvenida y preguntas se queda a un costado. Sin esqueleto camina con balanceo
  por código; con animaciones de Mixamo (`walk`, `idle`, `talk`) las usará solas.

- **Cambio: el guía es Abdón Calderón.** Modelo de Wilmer (uniforme verde, capa, sable), optimizado a 60 mil caras
  y 2,2 MB (`public/modelos/abdon-calderon.glb`). Es el único guía: entra caminando desde la puerta 4, da la
  bienvenida al llegar, camina a la puerta que toca y vuelve junto al panel para las preguntas. También reemplaza
  al soldado del mirador. Los paneles dicen "Teniente Abdón Calderón" (constante `GUIA` en `sitios.js`).
  Quieto, respira y se mece al hablar. El asistente y el guía de museo se guardaron en `recursos-fuente/modelos/`.
- Pendiente de contenido: la narración del Rucu Pichincha habla de Calderón en tercera persona, y ahora la dice él.

- **Calderón animado con Mixamo.** Wilmer lo hizo en pose T (`calderonT`), se subió a Mixamo y se bajaron
  Start Walking, Idle y Talking. Mixamo lo devolvió en gris (no lee las texturas exportadas por Blender), pero
  conserva el mapa UV: `scripts/juntar-mixamo.py` junta personaje, animaciones y el material del original en
  `public/modelos/abdon-calderon.glb` (3,6 MB, con colores). Ahora camina con pasos reales, respira parado y
  gesticula al hablar.
- Como "Start Walking" arranca desde parado, la app recorta solo su último paso completo para repetirlo en bucle
  y calcula la velocidad de ese paso para que los pies no patinen. Con "Walking" (In Place) quedaría aún mejor.

- Se agregaron **Walking** (caminata en bucle) y **Salute**: al terminar de entrar, Calderón hace el saludo militar
  mientras empieza la bienvenida. "Walking Left Turn" se descartó (gira 36° por paso: caminaría en círculos).
  El Walking bajado no venía "In Place"; no importa, la app le quita el avance y, como ya es un ciclo, lo repite entero.

- El idle "en guardia" se cambió por **Breathing Idle** (parado relajado). Durante las preguntas Calderón ya no
  vuelve al panel: se queda junto a la puerta que acabas de visitar y solo camina cuando toca la siguiente.

- Error: el Breathing Idle no se veía porque nginx mandaba guardar modelos, cuadros, audios y fotos 1 hora en el
  navegador. Ahora van con `Cache-Control: no-cache` (el navegador pregunta si cambiaron y recibe 304 si no).
  Tras cambiar un archivo basta con recargar.

- Revisión: después del saludo la app sí usa el Breathing Idle; mientras suena la voz usa Talking (con `?debug`,
  `window.__animaciones` dice qué animación tiene cada personaje). El contenedor salía "unhealthy" porque la
  revisión de salud usaba `localhost` (IPv6); ahora usa 127.0.0.1.

- Decisión de Wilmer: Calderón usa **solo Breathing Idle**, también mientras habla (sin Talking). Se borraron
  `Idle.fbx` y `Standing W_Briefcase Idle.fbx`. El modelo queda con: arranque, walk, idle y saludo.

- Error corregido: Calderón **brincaba** cada vez que empezaba o terminaba una frase, porque la app reiniciaba
  la animación aunque fuera la misma (idle -> idle). Ahora solo cambia si la animación es otra
  (con `?debug`, `window.__reinicios` cuenta los cambios: 0 durante 5 frases). "Breathing Idle2.fbx" resultó
  idéntico al primero (mismo movimiento cuadro por cuadro).

- El idle de Calderón ahora es **Standing Idle** (erguido, brazos a los lados), elegido por Wilmer.

- Se vuelve a usar **Talking** mientras Calderón habla; entre frases, Standing Idle (transición suave, sin brincos).

## 2026-12-05 (noche): fotos del Centro Histórico

Wilmer tomó 22 fotos en la Casa de Sucre y el Centro Histórico (`recursos-fuente/modelos/centroHistorico/`).
Son panorámicas de ~180° (no 360°); él volverá a tomarlas en modo esfera más adelante.

- **Puerta 2, recorrido por la Casa de Sucre:** el patio es la entrada. Detrás del visitante aparecen 5 cuadros
  (sala de operaciones, gran salón, sala del retrato de Calderón, dormitorio, capilla) que llevan a cada sala.
  En cada sala hay un botón "Salir al patio" y un cuadro detrás para volver. 11 puntos nuevos con los textos
  de las placas; en la sala del retrato, Calderón dice "Ese del cuadro soy yo".
- **Fotos de 180°:** se muestran sobre un cilindro (`FotoCilindrica` en `Panorama.jsx`), con bordes difuminados y
  un fondo hecho con la misma foto en espejo, desenfocada. Se puede caminar 80 cm dentro de cualquier foto.
- **Galería:** 9 cuadros (antes 6). Nuevos: Bolívar a caballo, carta de Bolívar a Sucre (1829), carta de Sucre a
  Vicente Aguirre (1828). El perfil de Sucre ya tiene imagen real. La vitrina del quepis pasó al centro del fondo.
- **Bonus, Paseo por el Centro Histórico:** puerta dorada a la izquierda (entre la puerta 1 y la galería), se abre
  con el pasaporte completo. Plaza Grande como entrada; La Ronda, Santo Domingo y El Sagrario. Sin preguntas.
  Al terminar el cierre, Calderón espera junto a esa puerta.
- Textos nuevos escritos primero en el guion de Claude Docs. `npm run guion-audio`: 148 líneas.

- **Corrección (pedida por Wilmer):** las panorámicas sí son de 360° (el dato GPano de 180° era falso). Ahora dan la
  vuelta completa. Cada foto sin escenario tiene un piso de piedra con muro bajo (radio 4 m) como límite, y se camina
  hasta 3,4 m. Las salas del recorrido van sobre el muro, detrás del visitante. Narración, panel de puntos y botones
  más pequeños y algo transparentes para que no tapen la foto. Las caras de los visitantes se quedan sin difuminar.
- **Sucre para Mixamo:** `AntonioJoseDeSucre.glb` (81 MB, 750 mil vértices) → `recursos-fuente/modelos/sucre-para-mixamo.fbx`
  (60 mil caras, 1,75 m, pose T) y `sucre-original.glb` (para devolverle el color después de Mixamo).

- **Sucre acompaña la Puerta 2 (pedido de Wilmer):** `sucreSentado.fbx` de Mixamo, con el color de `sucre-original.glb`,
  da `public/modelos/sucre-sentado.glb`. Se ve en `src/components/SucreSentado.jsx` (silla de época hecha con primitivas).
  Está sentado en cada sala de la casa, a la izquierda, y en la Sala de la Libertad junto a su retrato. La vitrina del
  quepis se movió a az 196 para no taparlo. Sucre narra en primera persona con voz propia (`sucre` en `voz.js`), presenta
  cada sala y lee las placas. Las placas que se ven en la foto se tocan encima (campo `foto: [u, v]`). Punto nuevo
  «Sucre extraña a Mariana» en el dormitorio. Guion actualizado en Claude Docs; `npm run guion-audio`: 152 líneas.
- **Arreglos:** horizonte de las fotos bajado (`HORIZONTE_CILINDRICA = 0.55`) para que la vista no parezca de 2 m de
  alto. Los botones «Volver al museo» y «Salir al patio» quedaban bajo el piso nuevo (también en la Cima); ahora van
  sobre el piso, delante del visitante.

- **Costuras de las panorámicas (pedido de Wilmer):** el modo panorámica del celular termina la vuelta "de más" y
  repite el comienzo al final (del 5 % en el patio al 18 % en el Gran salón). `scripts/unir-panoramas.py` corta lo
  repetido (medido a ojo con montajes de los bordes) y funde la unión con un degradado. Las fotos que no repiten
  solo se funden. Se corrigieron la `proporcion` de cada sala y la u de los puntos `foto: [u, v]`.
- **Piso y cuadros discretos:** el piso de piedra con muro tapaba la foto. Ahora es un disco de 2,2 m que se desvanece
  y solo cubre la parte de abajo, donde la foto ya no tiene imagen. Sin muro, se camina 1 m. Los cuadros de las salas
  son chicos, bajos y a 1,9 m, con el nombre encima.
- **Sucre camina y saluda:** `public/modelos/sucre.glb` = cuerpo de Sucre + animaciones de Calderón + sentado. En
  cada sala de su casa aparece de pie junto a su silla, camina hacia el visitante, lo mira y gesticula al hablar.
  En el patio saluda. En la Sala de la Libertad está sentado junto a su retrato: si te acercas (2,4 m) se levanta,
  da un paso y saluda; si te alejas, vuelve a sentarse. `Avatar.jsx` ganó `sentado` y `saludar`.

- **Hueco de abajo, Sucre de pie y Calderón en su sala (pedido de Wilmer):** debajo de la foto quedaba un hueco de
  líneas (el fondo estirado). Ahí, y solo ahí, va un piso de madera, calculado con el borde real de cada foto, que se
  funde con ella. Alrededor va un cordón de museo (postes dorados y cuerda roja, 1,5 m). Fuera de las fotos del celular
  sigue el piso suave. Sucre ya no se sienta y no hay silla: `Anfitrion.jsx` reemplaza a `SucreSentado.jsx`. En la
  Sala del retrato de Calderón aparece Calderón en lugar de Sucre (`narrador` de la sala en `sitios.js`): él presenta
  la sala y lee sus puntos, así concuerda «ese del cuadro soy yo». Guion de Claude Docs actualizado.

- **Sucre habla en primera persona (pedido de Wilmer):** todos los puntos y placas de su casa los cuenta él
  ("La compré cuando murió mi suegro…", "En 1829 Bolívar me nombró…"), porque lo hemos traído a la vida. Calderón
  sigue igual en su sala. Primero en el guion de Claude Docs, luego `sitios.js` y `npm run guion-audio`.

- **Voz de Sucre grabada por Wilmer:** `npm run guion-audio` ahora también escribe `docs/GRABAR_SUCRE.md`, con 27
  archivos y su texto. Las cartas van completas, tal como dicen las placas: la de Bolívar de 1829 y la de Sucre a
  Vicente Aguirre de 1828. En la galería las lee Sucre con la misma grabación de su casa (campo `audio`). La línea
  del museo pasó de `museo-sucre-sentado` a `museo-sucre-saluda`.

- **Voz de Sucre grabada:** Wilmer grabó los 27 audios (m4a del celular, con nombres libres).
  `scripts/convertir-voces.py` empata cada nombre con su clave, los pasa a MP3 (mono, 96 kbps, volumen parejo a
  -16 LUFS, sin silencios largos) y los deja en `public/audio/`. Los originales quedan en
  `recursos-fuente/voces/sucre/`. Probado en la app: la narración, las salas y las placas suenan con su voz. Las
  cartas de la galería usan la misma grabación.

- **Sucre a su altura:** se veía enano porque `sucre.glb` mide 1,28 m (el FBX de Mixamo volvió chico); Calderón mide
  1,74 m. Con `escala: 1.33` en `ESTILOS.sucre` (Avatar.jsx), Sucre mide 1,70 m y sus ojos quedan a la altura de la
  cámara. La cámara no se tocó: en el computador está a 1,6 m, que es la altura de los ojos de alguien de 1,70 m, y
  en las gafas usa la altura real de quien las lleva.

- **Puertas de 2,10 m:** Calderón mide 1,74 m, pero las puertas del museo eran de 2,6 m y lo hacían ver chico. Ahora
  la hoja mide 2,10 m (estándar) y el marco 2,26 m (`Museo.jsx`).

- **Sucre y Calderón pasean:** en cada sala de la Casa de Sucre el anfitrión entra, te saluda y luego camina por el
  borde del piso de madera, fuera del cordón (r 2,15 m), de punto en punto; en cada parada se detiene 3 a 5 s y te
  mira. Mientras habla no se mueve. No pasa por detrás, donde están los cuadros de las salas (`Anfitrion.jsx`).

- **Salidas con foto en todos los lugares:** "Volver al museo" y "Salir al patio" eran botones planos. Ahora todas las
  salidas son cuadritos con la foto del destino y su nombre (`CuadroSalida` en `Panorama.jsx`), abajo al frente y por
  dentro del cordón. La foto del museo (`public/cuadros/museo-sala.jpg`) es una captura de la sala.

- **Museo más suave:** marcos de puerta redondeados; puertas cerradas en su color apagado (antes negras, parecían
  huecos); piso de damero con menos contraste y filtrado anisótropo (ya no "vibra" a lo lejos); luz de hemisferio
  cálida; alfombra con ribete dorado; paneles y botones con esquinas redondeadas (`ui3d.jsx`, `Boton3D.jsx`).

- **Zona de test:** las preguntas ya no salen en un panel grande frente a las puertas. Hay un pedestal a la derecha
  (az 122°) con un anillo de luz que late cuando hay preguntas, el pasaporte al lado, y Calderón espera ahí. Al
  acercarte o tocar el pedestal se despliega el panel: pregunta, puntos de avance y tres tarjetas con imagen. Al
  acertar la tarjeta se pone verde; al fallar tiembla en rojo y aparece la pista; al ganar muestra la insignia. El
  panel del guía quedó chico y bajo (`ZonaTest.jsx`, `Museo.jsx`). Imágenes de las tarjetas: `public/test/`, lista
  en `docs/IMAGENES_TEST.md` (`npm run imagenes-test`); sin imagen, la tarjeta muestra la letra.

- **Imágenes de la Zona de test:** Wilmer puso las 30 (nombres libres, tamaños y orientaciones distintas).
  `scripts/preparar-test.py` las empata con su nombre (tolera "ruco", "scure"), las recorta a 4:3 en 800 × 600 (las
  verticales desde arriba, para no cortar caras) y guarda los originales en `recursos-fuente/test/`. `public/test/`
  se monta en Docker como los cuadros: se cambian sin reconstruir. Probado en la app.

- **Alturas corregidas de verdad:** medido en la escena (pie a coronilla, hueso `HeadTop_End`), Calderón medía 1,75 m
  y Sucre 2,33 m: la "medida" de 1,28 m de antes estaba mal (la caja de un modelo con esqueleto no sigue a los
  huesos) y el ×1,33 lo había agrandado. Por eso Calderón se veía chico a su lado. Ahora los dos miden 1,70 m
  (`escala: 0.973`). En el computador el campo de visión pasó de 70° a 55°, para que en la pantalla las personas y
  las puertas se vean de su tamaño; en las gafas no influye.

- **Imágenes de la segunda pregunta en blanco:** las tarjetas se montaban con el panel ya abierto, el material se
  creaba sin imagen y three.js no la mostraba al llegar. Ahora la imagen se dibuja cuando ya cargó (`ZonaTest.jsx`).

- **Frases del guía al responder** (primero en el guion de Claude Docs, rev 24): al acertar, "¡Excelente, soldado!";
  al fallar, "Ciertamente no es la respuesta, soldado. Te voy a dar una pista, a ver si así aciertas." También se
  ven escritas en el panel de la Zona de test.

- **Ficha de los cuadros:** al tocar un cuadro, la ficha ya no aparece frente al visitante: es un atril bajo delante
  del cuadro, a 1 m de la pared, de alto según el texto. El pasaporte también pasó a un atril bajo, a la izquierda del
  pedestal de la Zona de test (tapaba la galería).

- **Puertas del museo abiertas:** el número va en un medallón sobre la puerta y el nombre encima. Cuando la puerta
  está disponible y hay vista del lugar, se ve abierta: la hoja girada hacia la sala y, en el vano, lo principal del
  lugar (la pileta del patio de la Casa de Sucre, Quito desde el mirador, Carondelet en el bonus). Las vistas se
  recortan de las fotos 360° con `scripts/puertas-museo.py` (`public/cuadros/puerta-<sitio>.jpg`). Las puertas 1, 3
  y 5 siguen cerradas con su color hasta tener sus fotos.

- **Cuadros de la galería completos:** Primer Grito, Mariana Carcelén, Batalla de Pichincha, Calderón y Albión, con
  las imágenes que Wilmer consiguió para la Zona de test. Ojo: la del Albión es la pintura de Washington cruzando
  el Delaware (independencia de EE. UU.); conviene cambiarla. Faltan los créditos (`docs/CREDITOS.md`).

- **Calderón atravesaba el pasaporte** en la Zona de test: esperaba a la izquierda del pedestal, justo donde quedó el
  atril. Ahora espera a la derecha (`JUNTO_ZONA` en `Museo.jsx`). El panel de la pregunta bajó 10 cm para quedar a la
  altura de los ojos.

- **Alturas a pedido de Wilmer:** Sucre y Calderón miden 1,75 m (`escala: 1`, su tamaño original) y la cámara del
  computador está a 1,70 m (`src/escala.js`, `ALTURA_CAMARA`). Las fotos 360° se centran a esa misma altura, para que
  el horizonte y el hueco del piso de madera sigan calzando.

- **Paseo aunque hablen:** en la Casa de Sucre el anfitrión solo caminaba cuando no hablaba, y con la voz grabada habla
  casi todo el tiempo: parecía quieto. Ahora sigue paseando mientras habla, con paradas más largas (`Anfitrion.jsx`).

- **Sucre desaparecía de cerca** en la galería: three.js decide si un modelo con esqueleto está a la vista con una
  esfera calculada en la pose de reposo, y de cerca daba "fuera de vista". Los modelos ya no se recortan
  (`frustumCulled = false` en `Avatar.jsx`). Probado a 45 cm.

- **Se hacen a un lado:** si el visitante se acerca a menos de 0,9 m de Sucre (galería) o de Calderón (sala), el
  personaje da unos pasos al costado sin dejar de mirarlo, y vuelve a su sitio cuando el visitante se aleja a más de
  1,7 m (`apartarse` en `Avatar.jsx`). Probado: a 0,6 m Sucre se corre 0,85 m y vuelve.

- **Pasean más lento mientras hablan:** el paso baja a 0,55 de lo normal (de 1,6 a 0,9 m/s); la animación de caminar
  va al mismo ritmo, así que los pies no patinan (`RITMO_HABLANDO` en `Avatar.jsx`).

- **Mariana Carcelén en la galería:** de pie a un lado de su retrato (az 189,5°, entre el retrato y la carta de Sucre
  que habla de ella). Al acercarte te habla una vez, si nadie más está hablando, y lo repite si la tocas; si te le
  pegas mucho, se hace a un lado (`MarianaMuseo` en `Anfitrion.jsx`). Texto en el guion de Claude Docs (rev 25) y en
  `MARIANA_MUSEO` (`sitios.js`); voz `mariana`, audio `public/audio/mariana-saludo.mp3`.
  Modelo: `recursos-fuente/modelos/marianaCarcelen.glb` (1,5 millones de caras) optimizado con
  `optimizar-modelo.py` a `public/modelos/mariana.glb` (60 mil caras, 2,2 MB); en la app mide 1,60 m (`escala:
  0.914`). Por ahora está en pose T y sin esqueleto. FBX para Mixamo: `recursos-fuente/modelos/mariana-para-mixamo.fbx`;
  original para devolverle los colores: `mariana-original.glb`.

- **Mariana con esqueleto:** Wilmer la pasó por Mixamo (`recursos-fuente/modelos/marianacarcelen/`, trae una
  animación de respirar parada). Con el vestido largo, los huesos de las piernas arrastraban la falda: se agregó
  `--falda` a `juntar-mixamo.py`, que pasa a la cadera el peso de los huesos de las piernas (16.547 vértices), así la
  falda y los zapatos van rígidos con la cadera. Para hablar usa el "Talking" de Calderón (mismo esqueleto). Sin
  caminar. Ahora está parada con los brazos abajo, respira y gesticula al hablar. El modelo sin esqueleto quedó en
  `recursos-fuente/modelos/mariana-estatica.glb`.

- **Manos de Mariana dentro de la falda:** las animaciones de Mixamo son de cuerpos delgados y los brazos caen pegados
  al cuerpo. Nuevo `brazos: { abrir, adelante }` en `ESTILOS` (Avatar.jsx): gira los brazos encima de cualquier
  animación, cada cuadro. Mariana usa 14° hacia afuera y 18° hacia adelante: las manos quedan por fuera de la falda,
  parada y hablando.

- **Colisiones en la Sala de la Libertad:** el visitante ya no atraviesa columnas, bancas, vitrinas, el pedestal y el
  atril de la Zona de test ni el panel del guía. Son círculos en el piso (`OBSTACULOS_MUSEO` en SalaMobiliario.jsx,
  armados con las mismas posiciones con que se dibujan, más 25 cm de cuerpo); `Jugador.jsx` empuja la cabeza fuera
  de ellos. En las gafas se corre el origen según la cabeza, así vale también si caminas de verdad en el cuarto.
  Los personajes no tienen colisión: se hacen a un lado. Probado: caminando con W contra la vitrina del quepis, se
  detiene a 0,67 m de su centro.

- **El visitante es un soldado patriota** (`CuerpoJugador.jsx`): piezas recortadas del uniforme de Calderón con
  `scripts/cuerpo-jugador.py`. En las gafas, cada control se ve como tu antebrazo con la manga y la mano (dedos algo
  doblados, en el "grip" del control); el rayo para tocar sigue igual. Y un torso con piernas, sin cabeza, brazos ni
  hombros (cortado a 1,36 m, con una tapa), que sigue tu cabeza un poco por detrás y gira con ella cuando te apartas
  más de 35°; su tamaño se ajusta a tu altura. Al mirar abajo ves la casaca, la medalla y las botas. No es un cuerpo
  entero con brazos que se mueven solos: las gafas solo saben dónde están la cabeza y las manos. En el computador se
  puede ver con `?cuerpo`. Falta probarlo en las gafas (orientación de las manos y altura del cuerpo).

- **Simón Bolívar en la galería:** Wilmer lo pasó por Mixamo con una animación de parado (respira y se mueve un
  poco); se juntó con caminar, hablar y saludo militar de Calderón (`public/modelos/bolivar.glb`, 1,66 m). Está a la
  derecha de su retrato: al acercarte te saluda, si te le pegas se hace a un lado, y al tocarlo abre la ficha de su
  cuadro. FBX para Mixamo de su modelo original: `recursos-fuente/modelos/bolivar-para-mixamo.fbx`.

- **Personajes de la galería a la derecha de su cuadro** (mirando desde el centro): Sucre, Bolívar y Mariana (que
  estaba a la izquierda; pasó de az 189,5° a 208°).

## Pendientes

- [ ] Probar en las gafas las manos con manga (que apunten bien) y el cuerpo al mirar abajo.

- [ ] Grabar `mariana-saludo.mp3` (voz de Mariana).

- [ ] Probar en las Meta Quest (ver `docs/PRUEBA_EN_GAFAS.md`).
- [ ] Poner las imágenes de los 3 cuadros en `public/cuadros/` y conseguir la foto original 2:1 de Quito
- [ ] Tomar las fotos 360° (modo esfera) de las puertas 1, 3 y 5, y repetir en esfera las de la Casa de Sucre y el bonus.
- [ ] Probar en las gafas que las fotos de 6144 px cargan bien (si no, bajarlas a 4096).
- [ ] Verificar los textos dudosos con el personal de los museos (lista en `docs/CONTENIDO.md`).
- [ ] Decidir cuál versión se entrega: la de Unity (Windows) o esta de WebXR, y alinear el Entregable 1P y la presentación.
- [ ] Pedir permiso a los museos para fotografiar.
- [ ] Grabar o generar las voces del guía y el relator (`docs/GUION_AUDIO.md`).
- [x] Wilmer graba la voz de Sucre (`docs/GRABAR_SUCRE.md`, 27 MP3 en `public/audio/`).
- [ ] Probar en las gafas: voz del navegador en español, caminar sin mareo, rendimiento con la sala amueblada.
- [x] Imágenes de las 30 tarjetas de la Zona de test (`docs/IMAGENES_TEST.md`).
- [x] Imágenes de los cuadros de la galería (`museo-*.jpg`).
- [ ] Llenar `docs/CREDITOS.md` con la fuente de cada imagen; cambiar la del Batallón Albión (es Washington cruzando el Delaware).
- [ ] Poner el nombre del docente en la portada del Entregable 1P.
- [ ] Subir `sucre-para-mixamo.fbx` a Mixamo, bajar sus animaciones y armar `sucre.glb` con `scripts/juntar-mixamo.py`.
- [ ] Bajar de Mixamo `Idle`, `Talking` y `Waving` del asistente para que no quede quieto mientras habla.
- [ ] Decidir si se reescribe en primera persona la parte de Calderón del Rucu Pichincha (guion en Claude Docs).
- [ ] Decidir el rótulo del panel: hoy dice "Soldado guía", pero el asistente va de traje.

## 2026-12-05 · Repositorio en GitHub
- Esta versión WebXR reemplaza a la de Unity en https://github.com/WilmerBuestan/RutaLibertadVR (rama `main`). La historia de Unity se conserva en los commits anteriores.
- Se suben las fotos 360°, audios y modelos optimizados de `public/` (~37 MB) para que funcione al clonar. Quedan fuera `recursos-fuente/` (originales, 683 MB) y `ch2/`.

## 2026-12-06 · Espada de Bolívar en la galería
- Modelos de Wilmer (espada con vaina y estante, hechos con IA): `scripts/espada-bolivar.py` los baja de 1,5 millones
  de caras a 100 mil (espada) y 50 mil (estante), separa la espada de la vaina y pone el origen en la empuñadura.
- Vitrina al centro de la galería (az 180°, 2,5 m), entre las bancas y de frente al centro. La espada flota dentro
  del vidrio (el modelo no trae vidrio: caja transparente en el hueco del marco), sube y baja y se mece sobre su
  hoja; la vaina descansa en el cojín. Ficha en un atril a su derecha, con "Escuchar". Colisiones de la vitrina.
- Tomarla: en el computador, E (o clic) cerca de la vitrina; aparece en la mano, delante de la cámara; E la devuelve.
  En las gafas: acercar la mano (50 cm) y apretar el botón lateral, o apuntar y apretar el gatillo; al soltar el
  botón lateral vuelve volando en arco a su vitrina. Estado en `useStore().espada`.
- La primera vez que la tomas, el relator cuenta su historia (robada por el M-19 el 17 de enero de 1974, devuelta
  el 31 de enero de 1991). Texto en el guion de Claude Docs (rev 26) y en `ESPADA_BOLIVAR` de `sitios.js`; audio
  `museo-espada-bolivar.mp3` por grabar (mientras, voz sintética).
- Se quitó la vitrina del sable de primitivas; la del quepis pasó a su lugar (95°).
- Probado con Playwright: E la toma, E la devuelve (vuelo en arco), lejos no hace nada; sin errores. En las gafas
  falta probar el botón lateral y cómo queda la espada en la mano.

## 2026-12-06 · Marcos tallados en la galería
- Modelo de Wilmer (`CuadroGaleria.glb`, marco tallado con lámpara y placa, hecho con IA): `scripts/marco-galeria.py`
  lo baja a 30 mil caras y lo separa en `marco`, `lampara` y `placa`.
- `MarcoReal` (Cuadro.jsx) reemplaza el marco de primitivas en los 9 cuadros de la galería. El marco se estira al
  tamaño de la imagen y se gira 90° en los retratos; la lámpara va arriba y la placa (con el título) abajo, sin
  deformarse. Los clics van a un plano invisible (no se calcula el rayo contra las 30 mil caras).
- Los cantos de afuera del marco venían blancos en la textura (filo blanco): el script les pone el color de una cara
  dorada del frente. El material traía brillo doble y doble cara: se cambia por uno estándar al cargarlo.
- Probado con Playwright: los 9 cuadros con marco, retratos girados, clic abre la ficha; sin errores.

## 2026-12-06 · Puertas de madera tallada
- Modelo de Wilmer (`puertamadera.glb`, marco y hoja, hecho con IA): `scripts/puerta-madera.py` separa marco y hoja,
  mide el vano y los baja a 15 mil y 12 mil caras.
- Las 6 puertas de la sala usan el modelo. Escala pareja (sin estirar el tallado): el vano queda de 0,91 × 2,1 m,
  como una puerta real (antes 1,2 m); el marco sale la mitad de fondo que en el modelo y la hoja tiene 6 cm de grueso.
- Abierta (disponible y con foto): la hoja gira hacia la sala desde su bisagra y en el vano se ve el lugar (la foto
  se recorta a lo ancho para no deformarse). Cerrada: la hoja en el vano, más oscura si está bloqueada. La del bonus
  va teñida de dorado. La manija del modelo está a la izquierda: con la bisagra a la izquierda, la hoja se refleja.
- Ya no se usa el color de cada sitio en la hoja (la madera manda); el estado se lee en la etiqueta y el medallón.
- Probado con Playwright: puertas abierta, cerrada y bonus; el clic en la puerta 2 entra a la Casa de Sucre; sin errores.

## 2026-12-06 · Piso de madera real
- Texturas PBR de Wilmer (`pisomadera/Wood_Floor_001`): `scripts/piso-madera.py` las baja a 2048 px (color) y
  1024 px (normal y rugosidad, que es el brillo invertido) en `public/texturas/`.
- `usePisoMadera(metros)` (pisoMadera.js) reemplaza las tres texturas dibujadas con código: el damero de la Sala de
  la Libertad, la madera del hueco de las fotos 360° (Panorama.jsx) y la terraza del mirador (Escenario.jsx). Las
  tablas miden igual en todos (una baldosa de la textura ≈ 1,9 m).
- Nueva foto de la sala para la tarjeta "Volver al museo" (`public/cuadros/museo-sala.jpg`), con las puertas de
  madera y el piso nuevo.
- Probado con Playwright: sala, Casa de Sucre y mirador; sin errores. Falta anotar el origen de las texturas en
  CREDITOS.md.

## 2026-12-06 · Pared con molduras
- Modelo de Wilmer (`PARED/Neo_Classical_Wall_Panels`, molduras neoclásicas sin pared): `scripts/molduras-pared.py`
  exporta un panel (moldura y filete, 13 KB).
- `Molduras` (SalaMobiliario.jsx): detrás de cada cuadro de la galería, un panel alto (1,7 × 1,95 m, crema) que
  enmarca el cuadro, su lámpara y su placa, y uno bajo sobre el zócalo de madera (en madera oscura). Uno más angosto
  entre las columnas de 80° y 98°. Los paneles se agrandan corriendo los lados (sin estirar el perfil), se curvan
  sobre la pared redonda y se juntan en dos mallas (2 llamadas de dibujo en las gafas).
- La pared pasó de papel tapiz con rombos a pintura lisa con un grano leve de yeso.
- Foto nueva de la sala para "Volver al museo". Probado con Playwright: sin errores.

## 2026-12-06 · Cráneo de Sucre en vez del quepis
- Modelo de Wilmer (`CraneoSucre.glb`, hecho con IA): `scripts/craneo-sucre.py` lo baja de 1,5 millones a 40 mil caras.
- Reemplaza al quepis en la vitrina de los 95°. Se mece entre el frente y el lado del balazo. Ficha en un atril a la
  izquierda (la misma `Ficha` de la espada); al tocar la vitrina, el relator lo cuenta.
- Texto en `CRANEO_SUCRE` (sitios.js), con fuentes en CONTENIDO.md: el balazo de la cabeza no lo mató; lo mató el del
  corazón. Audio `museo-craneo-sucre.mp3` por grabar. Falta pasar el texto al guion de Claude Docs (sin conexión).

## 2026-12-06 · Nada suena solo: botones de reproducir
- Pedido de Wilmer: los audios eran invasivos y se montaban. Se quitó todo lo automático (guía, llegada a un sitio,
  cambio de sala, puntos, cuadros, espada y Mariana al acercarse).
- `BotonPlay.jsx` (Escuchar / Detener) en cuadros, fichas, espada, cráneo, personajes, guía, puntos 360°, narración,
  sala de la Casa de Sucre y preguntas. Tocar un personaje o la vitrina del cráneo hace lo mismo.
- `voz.js`: una sola cosa a la vez; `store.sonando` dice cuál. Pedir un audio prende la voz si estaba en "no".
- Probado con Playwright: ningún audio sin pedirlo, y empezar uno corta el anterior.

## 2026-12-06 · Columnas, luces y mesa de exhibición
- Modelos de Wilmer (`recursos-fuente/modelos/museo`), con `scripts/museo-columna-luces.py`: ocho columnas jónicas del
  piso al techo, siete plafones, un foco de riel por cuadro, y la mesa con vidrio para el cráneo.
- Los plafones y focos solo se ven encendidos: no son luces reales (rendimiento). Las copias se unen en una malla por
  material.
- Pendiente: `lampara grande` solo trae .max (Blender no lo abre).

## 2026-12-08 · Documento de tecnologías
- `docs/TECNOLOGIAS.md`: tecnologías usadas, dónde se usará, por qué no Unity y cómo se usa el render.

## 2026-12-08 · Informe de avance
- `Informes/Informe_Avance_Ruta_de_la_Libertad_VR.docx`: informe de avance en Word, con el formato del primer entregable.

## 2026-12-08 · Voces: Calderón habla solo y ya no se cruzan
- Pedido de Wilmer: el guía quedó mudo y las voces se cruzaban. El guía, el relator y Mariana no tenían MP3: usaban la
  voz del navegador, que en Linux no se sincroniza bien con los MP3.
- 126 audios generados con Piper (`scripts/generar-voces-piper.sh`); las 27 grabaciones de Sucre siguen igual. Se
  quitó la voz del navegador. `voz.js` usa un solo reproductor, así que no pueden sonar dos a la vez.
- Calderón habla solo otra vez: bienvenida, puertas, narración, preguntas, pistas y su sala. Lo demás, con botón.
- La bienvenida se da cada vez que se abre la app sin insignias.
- Probado con Playwright: bienvenida, puerta 1, preguntas y Casa de Sucre; un solo audio a la vez y sin errores.
- Informe de avance (Word): actualizado en lo de las voces, con las capturas que puso Wilmer.

## 2026-12-15 · Arreglos de la prueba en las Quest 2
Wilmer probó la app en las gafas de la universidad. Arreglos:
- **Gafas por IP:** `docker/Caddyfile` con `tls internal { on_demand }` (certificado para la IP) y `http_redirect`.
  Si se escribe `http://`, ahora redirige a `https://` en vez de dar error.
- **Cuerpo completo:** antes eran piezas sueltas y las mangas se veían cortadas. Ahora se usa el modelo de Calderón
  entero, sin cabeza. Los brazos siguen a los controles con cinemática inversa (hombro, codo y muñeca). Sin controles,
  quedan en reposo.
  - Prueba sin gafas: `?debug&cuerpo` y `window.__agarres`.
  - `public/modelos/jugador/` ya no se usa.
- **Tocar es escuchar:** al tocar un cuadro o un punto de una foto 360°, su audio suena enseguida, sin el botón
  "Escuchar".
- **Espada en las gafas:** con el botón lateral se toma y, al soltarlo, vuelve a su vitrina. Si se tomó con el gatillo,
  se devuelve apretando el botón lateral. El letrero lo explica.
- **Voces más rápidas:**
  - Los audios se bajan antes de necesitarlos: primero los de la escena actual y luego todos, de 3 en 3.
  - Los 126 audios de Piper se regeneraron más ágiles y sin silencios al inicio y al final.
- **Preguntas:** la voz lee la pregunta al abrirse el panel de la Zona de test, no después de responder.
- **Fotos 360°:**
  - Mientras carga la foto, la pantalla se oscurece y dice "Cargando…" (antes se veía la foto anterior).
  - Las fotos de las otras salas del sitio se bajan por adelantado.
- **Sala más grande y con luz de día:**
  - Radio de 7,5 m y techo de 4,6 m (antes 6 y 4), en `RADIO_SALA` y `TECHO` de `src/escala.js`. Columnas de 4,6 m.
  - Cuatro ventanas altas con arco entre las puertas, con la vista de Quito de la Cima de la Libertad, y una
    claraboya en el centro del techo.
  - Puerta de **Salida** con letrero verde, a la derecha: en las gafas termina la visita.
  - Se movieron los personajes, el guía, la Zona de test, la espada y el cráneo.
- Probado con Playwright: capturas de la sala, ventanas, claraboya, salida y brazos; un solo audio a la vez; sin errores.
  Falta probarlo en las gafas.

## 2026-12-17 · Sala colonial, música de fondo y fotos completadas con IA
Pedido de Wilmer. Cambios:
- **Sala colonial rectangular:** mide 12 × 16 m y el techo está a 4,6 m. Sus medidas están en `src/escala.js` y la
  planta en `src/sala.js`, que ubica cada cosa con `enPared(pared, s, dentro, y)`.
  - Paredes de adobe encaladas, con un zócalo rojo almagre y pasamanos de madera.
  - Techo de tablas con vigas cada 1,1 m.
  - Cuatro ventanas hondas (55 cm de pared) con arco, cuadrícula de madera y postigos abiertos.
  - Al frente, las 5 puertas. A la izquierda, la puerta bonus. A la derecha, la salida y el cráneo.
  - Al fondo, la galería: 5 cuadros en la pared de atrás y 2 en cada lado.
  - Columnas en las esquinas, lámparas en dos filas y una alfombra larga.
  - El límite para caminar ahora es rectangular (`caja` en `Jugador.jsx`).
  - Ya no hay claraboya: no es colonial.
- **Música de fondo** (`src/musica.js`):
  - Wilmer pone los MP3 en `public/musica/`: `museo.mp3`, `<sitio>.mp3` o `fondo.mp3` (ver su `LEEME.md`).
  - Suena bajita y en bucle, y baja más cuando alguien habla.
  - Botón "Música: sí / no" en la pantalla y en el pasaporte.
  - La carpeta está montada en Docker. Las pistas no se suben a git porque el repositorio es público.
- **Fotos 360° completadas con IA:** `scripts/completar-360.py` corta cada foto en las 6 caras de un cubo (lo que
  falta queda transparente) y las vuelve a unir en `<foto>-completa.jpg`.
  - La app usa ese archivo como fondo (techo y piso) en vez del relleno borroso; la foto real sigue encima.
  - Las caras de las 10 fotos ya están preparadas en `recursos-fuente/completar-360/`.
  - Pasos en `docs/COMPLETAR_360_CON_IA.md`.
- Probado con Playwright: capturas de la sala desde los cuatro lados y de la foto completada; sin errores.

## 2026-12-17 · Edificio del museo, etapa 1 (bloques)
- Wilmer pasó planos del museo (arquitectónico, estructural y eléctrico), que parecen hechos con IA. Se adaptaron
  con medidas que cuadran. Ver `docs/EDIFICIO.md`.
- La planta está en `scripts/planta-museo.py` y se guarda en `src/data/planta.json`. El modelo se arma en Blender
  con `scripts/edificio-museo.py` y sale en `public/modelos/edificio.glb` (669 caras, 80 KB).
- Se ve con `?edificio`. Las paredes no se atraviesan: `Jugador.jsx` ahora acepta paredes como segmentos. Hay un
  contador de cuadros por segundo (`?fps`).
- Decisión: seguir con WebXR. Se mide en las gafas; si no corre fluido, el modelo de Blender sirve para Unity.
- Falta probar en las Quest 2 cuántos cuadros por segundo da.

## 2026-12-17 · Las gafas no cargaban: Caddy apagado y otra IP
- El contenedor HTTPS (Caddy) no tenía `restart`: al reiniciar el PC quedaba apagado y las gafas no cargaban.
  Ahora tiene `restart: unless-stopped`.
- La IP del PC cambia con cada red (era 10.40.87.234 en la U; en casa, 192.168.100.23). Nuevo `npm run gafas`
  (`scripts/gafas.sh`): levanta todo y muestra la dirección que hay que abrir en las gafas.

## 2026-12-17 · Edificio del museo, etapa 2 (materiales y luz horneada)
- Detalles coloniales en `scripts/edificio-museo.py`:
  - arcos de medio punto en pasos, puertas y ventanas
  - zócalo almagre hasta 90 cm
  - ventanas con alféizar de piedra y reja de hierro
  - cielo raso de tablas con vigas cada metro
  - cúpula con 8 nervios, cornisa y linterna
  - columnas con basa y capitel
  - pisos de barro (rotonda, vestíbulo) y de madera (alas); plaza empedrada y gradas
- Texturas CC0 de Poly Haven en `public/texturas/museo/` (descargadas una vez; la app no usa internet).
- **Luz horneada:** Blender (Cycles) calcula el sol, el cielo, la linterna y las 24 lámparas del plano eléctrico,
  con sombras y rebotes, y lo guarda en `public/modelos/edificio-luz.png`. En la app el edificio usa
  `MeshBasicMaterial`: las gafas no calculan luces para él, así debería correr fluido.
- Problemas resueltos:
  - el horneado escribía en la capa UV equivocada (la de metros)
  - `smart_project` usaba solo el 20 % de la imagen; ahora `lightmap_pack`, alrededor del 40 %
  - las caras nuevas no tenían su normal calculada y los pisos quedaban al revés
  - caras en el mismo plano (fin de los pasos, puntas del zócalo, linterna) daban manchas negras
- Modelo: 3712 caras, 640 KB, más la imagen de luz de 5 MB. Hornear tarda unos 3 minutos con 96 muestras.
- Falta medir los cuadros por segundo en las Quest 2 (`npm run gafas`, luego `/?edificio`).

## 2026-12-17 · Edificio del museo, etapas 3 y 4: el museo completo
- El edificio reemplaza la sala rectangular y ya no hace falta `?edificio`. Los lugares de todo están en
  `src/sala.js`; el visitante empieza en la rotonda.
- Contenido:
  - portales de piedra para las cinco puertas
  - mapa de la ruta en el pedestal y araña colgada encima
  - letreros sobre los pasos
  - cuadros en las Galerías de la Memoria, con Bolívar, Manuela Sáenz, Sucre y Mariana en sus nichos
  - armería con la espada, un cañón, fusiles, sables y tres uniformes; el cráneo en la bóveda
  - vestíbulo con el bonus, el retrato de Calderón y puertas cerradas (tienda, baños, sala de control)
- **Manuela Sáenz:** su texto se agregó primero al guion de Claude Docs. Tiene voz nueva `manuela` (Piper,
  `es_AR-daniela-high`), en `npm run guion-audio` y `scripts/generar-voces-piper.sh`.
- Exterior:
  - muros de piedra
  - tejados de teja
  - fachada alta con balcón corrido y puertas balconeras
  - jardineras en las ventanas
  - gradas, letrero y el guardia (con formas simples hasta que llegue su modelo)
- El portón está abierto: se puede salir a la plaza y bajar las gradas (`alturaPiso`). El botón "Salir de la visita"
  está junto al portón (solo en las gafas).
- Se borró el código de la sala rectangular (paredes, ventanas, techo). La miniatura `museo-sala.jpg` es ahora la
  rotonda.
- Probado con Playwright:
  - capturas de la rotonda, galerías, armería, bóveda, vestíbulo, fachada, gradas y vista aérea
  - se baja por las gradas y, al volver de un sitio, se aparece al inicio
  - sin errores

## 2026-12-17 · La calle alrededor de la plaza, el cielo y el decorado descargable
- `scripts/calle-museo.py` → `public/modelos/calle.glb` (12.900 caras):
  - casas coloniales de uno y dos pisos alrededor de la plaza, blancas, crema, ocre y celestes
  - zócalo de piedra, puertas y balcones de madera pintada, ventanas con reja, macetas y tejados
  - una iglesia con campanario al norte
  - veredas de losas y calles que salen por las esquinas
  - montañas a lo lejos, con el Pichincha más alto al oeste
- Va con `MeshLambertMaterial` y un poco de luz propia (sin horneado).
- Cielo calculado (`Sky` de drei, sin archivos) con bruma; si existe `public/cielos/cielo.jpg`, se usa esa foto.
- Se camina por toda la plaza hasta las veredas (`PLAZA` en `App.jsx`; `caja` de `Jugador.jsx` ahora es un rectángulo).
- **Decorado sin tocar código:** los `.glb` descargados van en `public/modelos/decorado/` y se anotan en `lista.json`
  (objetos y paseantes con ruta y animación de caminar). Guía de dónde bajar modelos, licencias y coordenadas:
  `docs/MODELOS.md`.

## 2026-12-17 · Plaza Grande al atardecer: Palacio de Carondelet y Monumento a la Independencia
- Hora del día en un solo archivo, `src/data/ambiente.json` (atardecer: sol bajo al oeste-suroeste, anaranjado).
  - `scripts/edificio-museo.py` lo lee y se volvió a hornear la luz del edificio (96 muestras).
  - La app lo lee con `src/ambiente.js`: luces de los personajes (`Edificio.jsx`), bruma (`App.jsx`), relleno de la
    calle y el cielo.
- Cielo nuevo: degradado pintado con sol y halo (`CieloAtardecer` en `Calle.jsx`), sin archivos. El `Sky` de drei se
  veía de día aun con el sol bajo.
- `scripts/calle-museo.py` → `calle.glb` (17.900 caras):
  - Palacio de Carondelet al sur, frente al museo (terraza, columnata, balaustrada, frontón, reloj y bandera)
  - Monumento a la Independencia en (0, 47) con león, cóndor, columna y la Libertad
  - cuatro jardines con setos, árboles, palmeras, flores, bancas y faroles encendidos
  - la iglesia pasa a las casas del oeste; la plaza llega hasta z = 72
- El suelo de la plaza ahora lo pone `calle.glb`; el de `edificio.glb` se oculta para que no se peleen.
- `src/plaza.js`: hasta dónde se camina (`PLAZA`) y obstáculos del monumento y de los setos.
- Revisado con capturas: la plaza mirando al palacio, el monumento, la fachada del museo al atardecer y la rotonda.

## 2026-12-17 · La Catedral y gente caminando por la plaza
- Catedral al este de la plaza (`catedral()` en `scripts/calle-museo.py`, z 17..65), según las fotos de Wilmer:
  - atrio de piedra con baranda y escalinata redonda frente a la portada
  - muro blanco con zócalo oscuro, pilastras, ventanas altas y lápidas
  - cornisa con baranda verde y estatuas; techo de teja gris con buhardillas
  - portada de piedra con dos arcos, columnas y su cúpula de azulejo verde y amarillo
  - cúpula grande sobre el crucero, dos cúpulas pequeñas y el campanario blanco con linterna y cruz
- Materiales nuevos en `Calle.jsx`: `tejas-gris`, `piedra-oscura` y `cupula-verde` (tablero hecho en código).
- `src/components/Paseantes.jsx`: 25 personas caminando por los caminos de la plaza y 12 en grupos que conversan.
  - Hombres con o sin poncho, mujeres con falda, sombreros, colores variados.
  - Las figuras son simples y están en 7 `InstancedMesh`, así que solo son 7 llamadas de dibujo.
  - Mueven piernas y brazos al caminar.
- El atrio y la escalinata de la Catedral no se atraviesan (`src/plaza.js`).

## 2026-12-17 · Palacio Arzobispal, gradas de la Catedral, correr con Shift y modelos de Wilmer
- Palacio Arzobispal al oeste (a la derecha del Palacio de Carondelet), según las fotos de Wilmer:
  - portales de arcos abajo y galería alta con columnas pareadas, balaustrada y geranios
  - pabellones con frontón en los extremos, pretil con jarrones y techo gris
  - banderas del Ecuador y del Vaticano
  - cafés con sombrillas verdes al frente (no se atraviesan)
  - la iglesia de las casas del oeste se quitó, porque ya está la Catedral
- Las gradas de la Catedral se suben:
  - `alturaPisoPlaza` en `src/plaza.js` sube al visitante grada por grada hasta el atrio (2,2 m)
  - el atrio, la fachada y la portada no se atraviesan
  - los paseantes también usan esa altura (hay un grupo conversando en el atrio)
- Shift: en el computador, el visitante corre (×2,6, unos 4 m/s). Está en `Jugador.jsx`.
- Modelos que pasó Wilmer (`recursos-fuente/modelos/plaza grande`):
  - **Monumento a la Independencia:**
    - 1,5 M caras → 90 mil, texturas de 1024 px, 15 m de gradas y 21 m de alto (`scripts/optimizar-decorado.py`)
    - va en `Monumento.jsx`, con material mate y un poco de luz propia, porque sin mapa de entorno se veía negro
    - reemplaza al monumento hecho a mano
  - **Laptop:** sobre un mostrador de informes nuevo en el vestíbulo (`Mostrador.jsx`, `scripts/laptop.py`), con la
    pantalla encendida.
  - **Pistola:** 250 mil caras → 7 mil, en la cartuchera del guardia (`Avatar.jsx`).
  - **Mesas `.c4d`:** no se usaron; Blender no abre archivos de Cinema 4D. Hay que exportarlas como `.fbx` u `.obj`.

## 2026-12-17 · Fotos 360° completadas con IA y personajes más tranquilos
- **Techo y piso de las 10 fotos 360°** (Casa de Sucre y Centro Histórico):
  - `scripts/rellenar-360-ia.py` rellena con Stable Diffusion Inpainting, en este computador, lo que la foto del
    celular no cubre: techos de vigas y carrizo, cielos, pisos de madera, piedra y césped, y las esquinas.
  - Solo pinta lo transparente y mezcla el borde con la foto real.
  - Las caras sin rellenar quedan en `recursos-fuente/completar-360/<sala>/originales/`.
  - Con `completar-360.py unir` salen las 10 `*-completa.jpg`, que la app usa como fondo: ya no se ve el relleno
    borroso arriba y abajo.
  - Revisado en la app mirando al techo y al piso (calderón, patio, capilla).
  - La Cima de la Libertad no se tocó: su foto ya es esférica y casi completa.
- **Los personajes ya no se mueven tanto** (`Anfitrion.jsx`, Casa de Sucre y paseo):
  - mientras explican se quedan quietos mirándote
  - cuando callan esperan de 9 a 14 s antes de dar unos pasos (antes eran 2,5 a 6 s, y caminaban aunque hablaran)
- Créditos: el monumento y la pistola los hizo Wilmer con IA.

## 2026-12-17 · La Plaza Grande con el trazado del satélite y carretas
- Con la foto satelital de Wilmer, la plaza ahora es como la real:
  - un cuadrado de 64 m con el monumento al centro (0, 65)
  - calles de adoquín alrededor (Venezuela frente al museo, García Moreno frente al palacio, Chile frente al
    Palacio Arzobispal y Espejo frente a la Catedral), con bordillo y bolardos negros
  - ocho jardines en cuña entre caminos en cruz y en diagonal, con un anillo alrededor del monumento
  - árboles de copa grande, palmeras, bancas en el anillo y en el paseo, faroles
  - el Palacio de Carondelet se corrió al sur (terraza en z 106,5)
  - la Catedral mide 74 m, con la portada y la escalinata hacia el palacio
  - el Palacio Arzobispal ocupa todo el lado oeste, con cafés en sus portales
- `scripts/calle-museo.py` escribe ahora también `src/data/plaza.json` (medidas, jardines, Catedral, cafés, calles).
  `src/plaza.js` lo lee: el dibujo y lo que se camina ya no se pueden separar.
- **Carretas:** `scripts/carreta.py` hace una de dos ruedas con caballo y carretero (`public/modelos/carreta.glb`).
  `Carretas.jsx` pone tres dando la vuelta por las calles (giran las ruedas y el caballo mueve las patas) y una
  parada en la calle Chile.
- Los paseantes recorren el paseo, el anillo, los caminos en cruz y en diagonal, la vereda del palacio y el atrio.
- Muros invisibles de la plaza más gruesos: corriendo con pocos cuadros por segundo se atravesaba la portada.
- Probado: corriendo con Shift se sube la escalinata de la Catedral hasta el atrio y la portada no se atraviesa.

## 2026-12-17 · Árboles de verdad y animales en la Plaza Grande
- Wilmer pasó modelos (árboles, caballos, bueyes, gallina, vaca, pájaros, búho, jinete). Revisados uno por uno:
  - **Árboles:** del paquete de 27 árboles se sacaron el roble, el carpe y la acacia de verano
    (`scripts/arboles-plaza.py` → `public/modelos/arboles.glb`, 2,3 MB). `Arboles.jsx` los pone donde antes iban
    los árboles hechos a mano (sus puestos los escribe `calle-museo.py` en `plaza.json`), con InstancedMesh.
    Su color viene de los vértices: sin luz propia (si no, se veían blancos).
  - **Carretas:** el caballo animado (camina al ritmo de la carreta, la parada come) reemplaza al de relleno; una
    carreta va con yunta de bueyes; un jinete da la vuelta por las calles. La carreta parada se arrimó a la vereda.
  - **Animales** (`Animales.jsx`): gallinas que caminan y picotean junto a la carreta parada y frente a los cafés,
    una vaca detrás de la carreta, cuatro petirrojos y un búho volando en círculos sobre la plaza.
- `scripts/optimizar-animado.mjs` (gltf-transform, no Blender): deja las animaciones pedidas, baja triángulos sin
  tocar el pelo ni las plumas, achica texturas, quita las animaciones sobrantes de verdad (el caballo pasó de 12 MB
  a 1 MB) y escala con un nodo nuevo. Pasar por Blender torcía el esqueleto del caballo y del jinete.
- `src/mate.js`: materiales mates (Lambert) para todos los modelos bajados; `Animado.js`: copia con esqueleto propio.
- Con `?debug`, `window.__carretas` dice dónde va cada carreta.
- Quedaron fuera: el ganso y la cabra (sacados de un juego), el caballo realista (licencia no comercial y ya hay
  otro), el caballo akhal-teke (162 mil caras), el bosque de pinos (2,5 millones) y la ventana gótica (sin lugar).
- Ojo con los cuadros por segundo en las gafas: la plaza suma unos 260 mil triángulos más (28 árboles, jinete 34
  mil, bueyes 24 mil). Si baja, quitar árboles o el jinete primero.

## 2026-12-17 · Carreta de verdad
- De las tres carretas que pasó Wilmer se usa la «Wooden cart» de amanmelle (CC BY, 4 mil caras, la más liviana;
  la medieval trae 27 texturas y 58 MB, la «corpse cart» es de 136 MB y no comercial).
- `scripts/carreta.py public/modelos/carreta.glb wooden_cart.glb` la importa, la escala para que la rueda mida
  65 cm, separa las caras de cada rueda (las de los extremos del eje) como `rueda-izq` y `rueda-der` para que giren,
  y le pone el carretero y los costales a la altura de su caja. Sin el segundo archivo hace la de relleno.
- Texturas reducidas a 512 px con gltf-transform (1,6 MB).

## 2026-12-17 · Salón de época (escaneo 3D)
- Wilmer pasó el escaneo del salón de Caspar Herman Storm en Ladegården (Tidvis, CC BY): un salón neoclásico con
  molduras doradas, puertas dobles, lámpara de cristal, estufa de hierro, sillas, sofá, mesas y retratos.
- Es un escaneo (una sola malla con la foto pegada), así que no se pueden sacar los muebles como piezas limpias.
  Se usa entero, como **sala nueva**: la puerta «Salón de época» del vestíbulo (pared oeste, junto a los baños)
  lleva a la escena `salon` (`Salon.jsx`). Se camina por todo el salón; los muebles no se atraviesan.
- Optimizado con gltf-transform (862 mil → 324 mil caras, textura de 4096 px). Sin «weld» y con `--lock-border`:
  si no, el Decimate junta islas del atlas y aparecen astillas negras en el techo y el piso.
- Se dibuja sin luces (MeshBasicMaterial): el escaneo ya trae la luz de la foto. No se precarga (12 MB): se baja al
  entrar.
- `scripts/salon.py` lo endereza (venía girado 45°), mide paredes y piso con rayos y escribe `src/data/salon.json`:
  dónde aparece el visitante, la caja para caminar y una grilla de 40 cm con los muebles como obstáculos.
- La vista de la puerta (`public/cuadros/puerta-salon.jpg`) es un render del salón desde la entrada.
- Botón «Volver al museo» detrás de donde se llega y en la pared del fondo.

## 2026-12-17 · Galerías con el estilo del Salón de época
- Del escaneo del salón se sacaron las paredes, el piso y la araña de cristal para las Galerías de la Memoria.
- `scripts/estilo-salon.py` (Blender) endereza el escaneo, saca fotos de frente de cada pared y del piso (vista
  ortogonal, 300 px por metro) y recorta la araña: la textura de la araña se hornea en una imagen propia de 1024 px
  (`public/modelos/arana-salon.glb`, 620 KB, 2,3 m de alto con la cuerda).
- `scripts/estilo-salon-texturas.py` arma con esas fotos una baldosa de pared del piso al techo (friso, cenefa
  dorada, seda celeste y zócalo de paneles con marcos dorados) y una baldosa de piso de tablas sin costuras.
- `scripts/edificio-museo.py`: en las Galerías, la cal y el almagre pasan a `salon-pared`, el piso a `salon-piso` y
  el techo de tablas y vigas a `salon-techo` (liso y claro). Luz horneada de nuevo.
- `Edificio.jsx`: la textura de pared no se repite en alto (`metrosV` 4,8 m), así el zócalo queda abajo y el friso
  arriba.
- `SalaMobiliario.jsx`: fuera las molduras blancas detrás de los cuadros (la pared ya trae sus paneles) y los
  plafones de las Galerías; en su lugar, dos arañas de cristal al centro. Los focos de riel de los cuadros siguen.

## 2026-12-17 · Llegada frente al museo y personajes que pasean
- Al abrir la app apareces en la calle Venezuela, frente a las gradas del museo (`LLEGADA_PLAZA` en `src/sala.js`;
  `inicio` en `Jugador.jsx`). Al volver de una puerta sigues apareciendo en la rotonda (`afuera` en `store.js`).
- Calderón te espera al pie de las gradas. Cuando te acercas saluda y dice la frase nueva `invitar` («Soy el
  teniente Abdón Calderón. Acompáñame, soldado: el museo te espera.»), que primero se agregó al guion de Claude
  Docs; audio `frase-invitar.mp3` hecho con Piper. Luego sube las gradas, cruza el portón y el vestíbulo
  (`CAMINO_GUIA`), esperándote en cada tramo, y en la rotonda empieza la bienvenida de siempre.
- `Avatar.jsx`: `alturaEn` (sube y baja gradas al caminar) y `moverRef` (dónde está el personaje).
- Bolívar, Manuela, Sucre y Mariana ya no esperan quietos en su nicho: pasean por su mitad de las Galerías
  (`PASEOS` en `src/sala.js`), se detienen un rato en cada punto y, cuando te acercas, se paran, te saludan y
  aparece su botón para escucharlos. Las rutas no pasan por las bancas ni por la entrada de la sala.

## 2026-12-18 · Calle Venezuela, placa del río Amazonas y el Panecillo
- Wilmer mandó la foto de la esquina de la Catedral con la calle Venezuela: la placa «Es gloria de Quito el
  descubrimiento del río Amazonas» y, al fondo de la calle, el Panecillo con su Virgen.
- `scripts/calle-museo.py`: la calle Venezuela sigue al este junto a la Catedral, con casas a los dos lados hasta
  x = 170, y al fondo la loma del Panecillo (a unos 230 m, 44 m de alto, con árboles). Escribe en `plaza.json` dónde
  va la placa (`placa_amazonas`) y la cima (`panecillo`).
- `Calle.jsx`: la placa en la pared norte de la Catedral, con su texto como en la piedra (y la placa de abajo), y la
  Virgen del Panecillo (escaneo de Jose Burbano, CC BY), bajada de 2 millones a 17 mil caras con gltf-transform
  (join, weld, simplify, textura de 1024 px: 1 MB). Mide 13 m para que se vea desde la plaza, mirando a la ciudad.

## 2026-12-18 · Pasto con flores y busto de Bolívar
- Jardines de la Plaza Grande: matas de pasto alto con florecitas blancas (`Pasto.jsx`), con la textura del modelo
  «Grass V3» (CC BY). El modelo en sí no se usa (sus coordenadas venían rotas): cada mata son tres planos cruzados
  con la textura y van todas en una InstancedMesh, unas 800 matas y unos 5 mil triángulos en total.
- «Patch of grass» no se usa: es licencia estándar de Sketchfab (el repositorio es público) y trae 9.437 mallas.
- Busto de Simón Bolívar (escaneo de JuanG3D, CC BY) en el centro de las Galerías, entre las dos arañas, mirando a
  la entrada. `scripts/busto-bolivar.py` le quita la losa empedrada de la calle; gltf-transform lo baja a unas 20
  mil caras (680 KB). No se atraviesa. Los paseos de los personajes lo rodean.
- Quedan sin usar, por ahora: la fachada de San Francisco (escaneo con dron de 2,8 millones de caras; la iglesia
  está a dos cuadras y no se ve desde la Plaza Grande) y el Monumento a la Rotonda (es de Guayaquil).

## 2026-12-18 · Nubes y maqueta de la Rotonda de Guayaquil
- El cielo del atardecer ya tiene nubes que se mueven despacio y se encienden del lado del sol (`Calle.jsx`). El ruido
  se calcula una sola vez al cargar, en una imagen de 256 px que se repite; el shader solo la lee dos veces por píxel.
  Colores `nubeLuz` y `nubeSombra` en `src/data/ambiente.json`. No hace falta volver a hornear la luz.
- Maqueta del Hemiciclo de la Rotonda (Bolívar y San Martín, Guayaquil, julio de 1822) en el vestíbulo, entre la
  Tienda y la Sala de control (`MaquetaRotonda.jsx`), con ficha y audio del relator. El texto se agregó primero al
  guion de Claude Docs. Falta que Wilmer lo revise.
- `scripts/maqueta-rotonda.py` saca el malecón y deja el monumento en 1,05 m de ancho. En el mármol solo disuelve
  caras planas: juntando vértices se torcían las gradas. Quedó en 101 mil caras (5,4 MB): si en las gafas baja la
  fluidez, es de lo primero que conviene aligerar.

## 2026-12-18 · Los personajes ya no se ven oscuros
- Calderón, Bolívar, Sucre y Mariana salían casi negros: sus modelos vienen marcados como metal y, sin nada que
  reflejar, el metal se dibuja negro. Además, sus texturas son oscuras y la luz del atardecer casi no les llega.
- `aclararPersona` (`src/mate.js`): les quita el metal, aclara la textura y les da luz propia con su mismo dibujo.
  Se ajusta con `ACLARAR` y `LUZ_PERSONA`. También vale para las figuras simples (Manuela y el guardia), y los
  paseantes de la plaza se aclararon en `Paseantes.jsx`.
- Un modelo nuevo de personaje no necesita nada especial: `Avatar.jsx` lo aclara al cargarlo.

## 2026-12-18 · Mariana camina de verdad
- Se movía raro porque su modelo no tenía animación de caminar: desde que pasea por las Galerías, cruzaba la sala en
  pose quieta, deslizándose con un balanceo rápido hecho por código.
- `juntar-mixamo.py`: ahora usa el "Walking" de Calderón con `--falda --suave`. La falda se mece con los muslos, los
  zapatos dan pasos cortos, el más bajo siempre toca el piso y el avance es el de esos pasos, para que no patinen.
- Nuevo `paso` en `ESTILOS` (Avatar.jsx): ritmo al caminar de cada personaje. Mariana usa 0,85.
- Los cuatro personajes de las Galerías aparecían en el centro del museo y cruzaban las paredes hasta su sala: mientras
  cargaban estaban en el (0, 0), donde también empieza la cámara, y creían tener al visitante al lado. Ahora no
  reaccionan hasta estar en su nicho (`enSitio` en `PersonajeGaleria`, Anfitrion.jsx).

## 2026-12-18 · Fuentes en la plaza y mayordomo en la entrada
- Dos fuentes del lado del Palacio de Carondelet, donde las marcó Wilmer en la foto satelital. Cada una va en un claro
  redondo abierto al paseo (`FUENTES` en `scripts/calle-museo.py`); se corrieron tres árboles.
- La piedra es del modelo que pasó Wilmer (`scripts/fuente.py`, 9 mil caras). El agua se hace en `Fuente.jsx`: la
  simulación original tenía 100 mil caras con 60 formas cada una, demasiado para las gafas.
- Se quitó el mostrador con la laptop (quedó en `recursos-fuente/retirados/`). En su lugar hay un mayordomo
  (`Mayordomo.jsx`, `scripts/mayordomo.py`) que mira a quien entra y hace una reverencia. Todavía no habla.
- [ ] Mariana: gesto de saludo propio (reverencia o saludo suave de Mixamo, *Without Skin*).

## 2026-12-18 · Aguadores, ovejas, bandera y montañas
- **Aguadores** en las dos pilas, según la foto antigua y la lámina que pasó Wilmer (`Aguadores.jsx`, posiciones en
  `AGUADORES` de `src/plaza.js`): tres sacan agua y llenan su barril, tres esperan y dos caminan por la plaza con el
  barril o el pondo a la espalda. `scripts/aguadores.py` parte del hombre de `man_rigged.glb`: le pone esqueleto, la
  ropa (poncho y rebozo con la simulación de tela de Blender) y las animaciones. Un solo modelo de 1,3 MB; los colores
  de los ponchos se cambian en `TELAS`.
- **Animales sueltos**: siete ovejas que pastan y caminan, y cuatro gallinas más (`Animales.jsx`).
- **Bandera del Ecuador** con escudo, flameando en Carondelet (`Bandera.jsx`, `scripts/bandera.mjs`). El asta pasó al
  frente del palacio para que se vea desde la plaza.
- **Montañas** nuevas (`Montanas.jsx`, `scripts/montanas.py`): relieve y grietas de la cumbre que pasó Wilmer (109 MB),
  esculpidos en un anillo de 16 mil caras y 0,5 MB, con el Pichincha al oeste. La luz está pintada en la textura: si
  cambia el sol de `ambiente.json`, hay que volver a correr el script.
- Sin usar todavía: `ecuador_coat_of_arms.glb` (escudo de bronce).
- [ ] Medir los cuadros por segundo en las gafas: los aguadores suman unas 90 mil caras.

## 2026-12-18 · Sala de armas, nubes con volumen y gente nueva
- **Sala de armas** (`Armeria.jsx`, `scripts/sala-armas.py`): el escaneo del museo Hallwyl reemplaza el cañón, los
  fusiles, los sables y los maniquíes de formas simples (guardados en `recursos-fuente/retirados/Armeria.jsx`). Se entra por el arco
  de la rotonda; la puerta del fondo lleva a la espada de Bolívar (ahora en (19,3; 4,2)) y al cráneo de Sucre.
  Un tabique tapa el revés del escaneo. Los muebles que no se atraviesan están en `src/data/armeria.json`.
- Mientras el visitante está en la sala de armas no se dibuja la calle ni la plaza (`Afuera`), y la sala solo se dibuja
  cuando se puede ver.
- **Nubes** (`Nubes.jsx`, `scripts/nubes.py`): 56 cúmulos con luz del atardecer, en una sola llamada de dibujo. El modelo
  original son 675 rodajas transparentes, demasiado para las gafas: se retrató en una lámina.
- **Paseantes** (`Paseantes.jsx`, `scripts/paseantes.py`): los muñecos de bloques ahora son hombres con poncho y mujeres
  con rebozo. Sin huesos: la animación va en una tabla que lee la tarjeta gráfica, en dos llamadas de dibujo. Si cambia
  `aguadores.glb`, hay que volver a correr el script.
- [ ] Medir los cuadros por segundo en las gafas, en la plaza y en la sala de armas.

## 2026-12-18 · Los hombres caminan, carreteros de verdad y criollos en la plaza
- **Se deslizaban:** en `paseantes.bin` los hombres salieron con todos los cuadros iguales. Blender arma la escena con las
  pistas de animación que encuentra prendidas; como estaban todas apagadas, no animaba el primer modelo. Arreglado en
  `scripts/paseantes.py`, que ahora falla si las piernas no se mueven.
- **Criollos:** `scripts/criollos.py` los hace de la lámina de frente y espalda que pasó Wilmer
  (`recursos-fuente/modelos/plaza grande/criollos.png`): tubos con el contorno de la lámina, pintados con ella, con las
  animaciones de los aguadores (`public/modelos/criollos.bin`, `public/texturas/criollos.webp`). Unas 2.900 caras cada uno.
  La mitad de abajo de la textura dice qué se tiñe: levita o vestido, chaleco y pantalón. Son 36 de 61 personas; muchos
  van en pareja. Si cambia `aguadores.glb`, volver a correr `paseantes.py`, `criollos.py` y `cochero.py`.
- **Carreteros:** `scripts/cochero.py` sienta al hombre de los aguadores y deja caer el poncho con simulación de tela
  (`public/modelos/cochero.glb`). Cada carreta lleva uno con poncho de otro color y riendas. El banco es alto
  (`scripts/carreta.py`) para que se vea por encima de las tablas.
- **Caminos:** cada persona va por su carril y dobla sin saltar; la vuelta a la plaza se da en un solo sentido. Simulados
  400 s: nadie choca con bancas, faroles ni bolardos; entre personas quedan roces sueltos en las esquinas.
- Falta: probar en las gafas. El jinete sigue siendo el modelo del Cáucaso (gorro de piel y capa negra).
