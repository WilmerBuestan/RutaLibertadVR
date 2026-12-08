# Tecnologías del proyecto

Con qué está hecha Ruta de la Libertad VR, dónde se va a usar, por qué se dejó Unity y cómo funciona el render.
Al 8 de diciembre de 2026.

## En resumen

- Es una **aplicación web de realidad virtual (WebXR)**, hecha con **React y Three.js**. No se instala: se abre en el
  navegador de las gafas **Meta Quest** o en un computador.
- **Empezó en Unity y se cambió a web** el 3 de diciembre, sobre todo para no instalar nada en las gafas y poder
  trabajar en Linux.
- **Sí usa render**, en tiempo real: el navegador dibuja la escena en cada cuadro. Blender se usa para preparar los modelos.
- **Falta probarla en las gafas.** Hasta hoy solo se ha probado en el navegador del computador.

## Dónde se va a usar

| Equipo | Cómo se usa | Estado |
|--------|-------------|--------|
| **Meta Quest** (el objetivo) | Navegador de las gafas, con los controles o las manos | Programado, falta probarlo |
| **Computador** | Chrome, con mouse y teclado (W A S D). Sirve para probar y exponer sin gafas | Funciona |
| **Celular** | Fuera de alcance: no tiene controles para caminar | No previsto |

- **Público:** estudiantes de bachillerato y universitarios, y visitantes de museos, sin experiencia previa en realidad virtual.
- **Fase 1 (ahora):** cinco sitios de Quito: Museo de Cera, Casa Museo de Sucre, Templo de la Patria, Cima de la
  Libertad y Rucu Pichincha.
- **Fase 2 (a futuro):** Rotonda de Guayaquil, Portete de Tarqui y Chimborazo, como puertas nuevas de la misma sala.

Hoy la sirve un computador cercano, por cable USB o por la misma red Wi-Fi. Una vez cargada no necesita internet. Para
abrirla con un enlace desde cualquier lugar habría que publicarla en un servidor web con HTTPS, que aún no se ha hecho.

## Qué tecnologías usa

### La aplicación

| Tecnología | Versión | Para qué |
|------------|---------|----------|
| **WebXR** | Estándar web | Conecta el navegador con las gafas: cabeza, controles y manos |
| **Three.js** (sobre WebGL) | 0.169 | Dibuja los gráficos 3D |
| **React** | 18.3 | Organiza la aplicación en componentes: sala, puertas, cuadros, botones |
| **React Three Fiber** | 8.18 | Permite armar la escena de Three.js con React |
| **Drei** | 9.122 | Piezas ya hechas: texto 3D, carga de modelos |
| **@react-three/xr** | 6.6 | Sesión de realidad virtual, controles y manos |
| **Zustand** | 4.5 | Reglas y avance del juego; las insignias se guardan en el navegador (`localStorage`) |
| **Voz del navegador** (`speechSynthesis`) | Estándar web | Lee los textos que todavía no tienen grabación |

El lenguaje es **JavaScript**. No hay base de datos, cuentas ni servidor propio: son archivos que el navegador descarga.

### Construcción y entrega

| Tecnología | Para qué |
|------------|----------|
| **Vite** 5.4 (con Node.js 22) | Compila la aplicación y la recarga al programar |
| **Docker** | La empaqueta para que arranque igual en cualquier computador |
| **nginx** | Sirve los archivos en `localhost:8080` |
| **Caddy** | Da HTTPS local; WebXR lo exige para entrar por Wi-Fi |
| **Git y GitHub** | Versiones del código |
| **Playwright** | Abre la aplicación sola, hace clics y toma capturas para revisarla |

### Contenido: modelos, fotos y voces

| Tecnología | Para qué |
|------------|----------|
| **Blender** 5.2 | Reduce, corrige y exporta los modelos 3D |
| **Modelos hechos con IA** | Personajes, espada, cráneo, marcos y puertas |
| **Mixamo** | Esqueleto y animaciones de los personajes: caminar, hablar, saludar |
| **GLB y WebP** | Formatos livianos de los modelos y sus texturas |
| **Python** (Pillow, NumPy) | Une las fotos panorámicas y prepara imágenes y texturas |
| **FFmpeg** | Convierte las grabaciones de voz a MP3 |
| **Claude Docs** | Guion con los textos y las preguntas |
| **Claude Code** | Asistente de IA para programar y documentar |

## Por qué no usamos Unity

Sí se empezó con **Unity 6.3**: en noviembre ya había una primera versión en Windows con la sala, las puertas y las
preguntas. Se cambió por estas razones:

1. **No hay que instalar nada.** La versión de Unity necesitaba las gafas conectadas a un computador con Windows
   por Quest Link. La web se abre en el navegador de las gafas.
2. **Se trabaja en Linux.** Quest Link no existe para Linux, y el desarrollo se hace en Kubuntu.
3. **Se prueba sin gafas.** El mismo código corre en el computador, y un cambio se ve con recargar la página.
4. **El proyecto es liviano.** Son fotos 360° y una sola sala modelada; no necesita la potencia de Unity.
5. **Se entrega y actualiza fácil.** Se levanta con un comando y se actualiza en un solo lugar.

| | Unity (versión anterior) | WebXR (actual) |
|---|---|---|
| Instalación para el visitante | Computador con Windows, Quest Link y gafas | Ninguna: abrir una dirección |
| Desarrollo en Linux | Sin Quest Link para probar | Completo |
| Probar sin gafas | Con el editor de Unity instalado | En cualquier navegador |
| Rendimiento gráfico | **Mayor** | Menor: hay que cuidar el peso |
| Herramientas visuales | **Editor completo** | La escena se arma con código |

**Qué se pierde:** Unity da mejores gráficos (sombras, luces, física) y un editor visual. Convendría volver a Unity si el
proyecto necesitara escenarios muy detallados, física realista o publicarse en la tienda de Meta.

## Render: sí se usa, en tiempo real

Renderizar es convertir la escena 3D en la imagen que se ve.

| Tipo | ¿Se usa? | Dónde |
|------|----------|-------|
| **En tiempo real** | Sí | Three.js dibuja la escena en cada cuadro, según hacia dónde mira el visitante. En las gafas, una imagen por ojo |
| **De prueba, en Blender** | Sí, solo al preparar | Para revisar los modelos antes de ponerlos. No aparecen en la aplicación |
| **Previo** (imágenes o video ya calculados) | No | Los lugares son **fotos reales**; los personajes y objetos son 3D en vivo |

Lo dibuja la tarjeta gráfica del equipo que abre la aplicación: en las Quest, la de las propias gafas. El computador
que la sirve no renderiza nada.

Por eso se cuida el peso:

- **Modelos reducidos:** la espada venía con 1,5 millones de caras y 85 MB aproximadamente; quedó en 100 mil caras y 4,4 MB.
- **Pocas luces reales:** las lámparas y focos del museo se ven encendidos, pero no calculan luz.
- **Piezas repetidas unidas:** las ocho columnas se dibujan como una sola.

Si la pregunta es por **Render.com**, el servicio para publicar páginas: no se ha usado.

## Pendiente

- [ ] Probar en las Meta Quest: rendimiento, controles y mareo.
- [ ] Decidir si se publica en internet y dónde.
- [ ] Corregir la matriz de temas y revisar el Entregable 1P y la presentación, que todavía pueden decir Unity.
- [ ] Completar autores y licencias en [CREDITOS.md](CREDITOS.md), en especial las luces de Evermotion (colección de pago).
