# Guion para exponer (parte técnica)

Tiempo sugerido: 2 a 3 minutos para la parte técnica, dentro de los 12 de la presentación.

## En una frase

"Ruta de la Libertad VR es una aplicación de realidad virtual que corre en el navegador de las gafas Meta Quest,
hecha con tecnología web, y que lleva al visitante por cinco lugares reales de Quito donde se decidió la independencia."

## Qué decir de la tecnología

1. **WebXR.** Es el estándar abierto de los navegadores para realidad virtual. Por eso no hay que instalar nada:
   se abre un enlace en las gafas y se entra. El mismo código funciona en computador, con el mouse, y en las gafas, con los controles o las manos.
2. **Three.js y React.** Three.js dibuja los gráficos 3D en el navegador (WebGL). React Three Fiber permite armar la escena con
   componentes de React, y `@react-three/xr` conecta esa escena con las gafas.
3. **Fotos 360° reales.** Cada puerta lleva a una fotografía 360° real. La foto se proyecta en el interior de una esfera,
   y encima se colocan objetos 3D simples: mesa, cuadros y avatares. Así no hizo falta modelar cada lugar.
4. **Estado del juego.** Las insignias, los puntos vistos y el avance se manejan con Zustand y se guardan en el navegador de las gafas.
5. **Docker.** La aplicación se empaqueta con Docker: nginx la sirve y Caddy da HTTPS local, que WebXR exige para abrirla desde otra red.
   Con un solo comando (`docker compose up --build -d web`) queda funcionando.
6. **Guion con fuentes.** Los textos y preguntas salen de un guion con fuentes de prensa y públicas
   (El Universo, El Comercio, Expreso, Primicias, Britannica). Lo dudoso está marcado para verificar con el personal de los museos.

## Por qué web y no Unity (si preguntan)

- No requiere instalar una aplicación: se actualiza cambiando el enlace.
- Es liviana: fotos 360° y objetos simples, sin modelado pesado.
- El mismo código se prueba en un computador sin gafas.
- Límite honesto: el rendimiento es menor que una aplicación nativa y las escenas deben ser sencillas.

## Enfoque intercultural (cierre)

La independencia no la ganó un solo país: ecuatorianos, colombianos, venezolanos, peruanos, argentinos, chilenos
y voluntarios británicos e irlandeses pelearon juntos bajo Sucre. La app lo cuenta con su guía, y el visitante lo
descubre de puerta en puerta.

## Orden sugerido de la demostración (3 a 4 minutos)

1. La Sala de la Libertad y la bienvenida del guía.
2. Abrir la puerta 1: narración, un punto informativo.
3. Volver, ir a la Zona de test (a la derecha), responder mal para mostrar la pista; luego acertar y mostrar la
   insignia en el pasaporte.
4. Saltar a la puerta 4 para mostrar el salón mirador con la foto de Quito, los cuadros y los avatares.
5. Cerrar con el mensaje intercultural.

## Preguntas probables

| Pregunta | Respuesta corta |
|----------|-----------------|
| ¿Funciona sin internet? | Sí, una vez cargada. Las fuentes y los recursos son locales. |
| ¿Dónde se guarda el avance? | En el navegador de las gafas (`localStorage`). No hay servidor ni cuentas. |
| ¿Es accesible? | Subtítulos siempre, pistas, reintentos ilimitados, uso sentado y un solo botón de acción. |
| ¿De dónde salen los datos históricos? | Del guion con fuentes; lo dudoso está listado en `docs/CONTENIDO.md`. |
| ¿Qué falta? | Fotos 360° de los demás sitios, imágenes de los cuadros, audios y modelos de avatares. |
| ¿Se puede ampliar? | Sí: la Fase 2 agrega puertas nuevas (Rotonda, Tarqui, Chimborazo) en el mismo museo. |

## Pendiente antes de exponer

- [ ] Actualizar la diapositiva de tecnologías: si se presenta esta versión, dice WebXR y no Unity.
- [ ] Probar la demostración en las gafas, no solo en el computador.
- [ ] Definir quién habla de la parte técnica (Wilmer) y quién de la intercultural (Jefferson).
