# Ruta de la Libertad VR

Experiencia de realidad virtual en el navegador (**WebXR**) para las gafas Meta Quest.
El usuario empieza en un museo virtual, la **Sala de la Libertad**, donde un soldado guía le indica
qué puerta abrir. Cada puerta lleva a una **foto 360° real** de un sitio de Quito ligado a la
independencia. Al volver, responde una pregunta del guía y gana una medalla en su
**Pasaporte de la Libertad**, que desbloquea la siguiente puerta.

- Materia: Desarrollo de Software Aplicado al Dominio de la Interculturalidad (NRC 36851), Grupo 5.
- Integrantes: Wilmer Buestan y Jefferson Masapanta.
- Enfoque intercultural: la independencia la ganó un ejército multinacional (ecuatorianos,
  colombianos, venezolanos, peruanos, argentinos y británicos) bajo Sucre, enviado por Bolívar y San Martín.

## Fase 1 (Quito)

| # | Puerta | Insignia | Idea clave |
|---|--------|----------|-----------|
| 1 | Museo de Cera | Primer Grito | 10-ago-1809 y 2-ago-1810 |
| 2 | Casa Museo de Sucre | Gran Mariscal | Sucre venezolano, Mariana Carcelén, Ayacucho |
| 3 | Templo de la Patria | Soldado Desconocido | Sala de la Batalla, Tumba del Soldado Desconocido |
| 4 | Mirador Cima de la Libertad | Cima | Batalla de Pichincha (24-may-1822), batallón Albión |
| 5 | Rucu Pichincha | Héroe Calderón | Nombres kichwa, las dos versiones de Calderón |

Cada puerta trae narración del guía, 3 a 5 puntos informativos y **2 preguntas con pista**;
la insignia se gana al acertar ambas. Fallar solo da la pista, sin límite de intentos.

Fase 2 (a futuro): Rotonda (Guayaquil), Portete de Tarqui y Chimborazo, como puertas nuevas del mismo museo.

## Cómo correrlo

Requisitos: Docker con Compose. No hace falta instalar Node.

Producción local, en http://localhost:8080:

```bash
docker compose up --build -d web
```

Desarrollo con recarga en vivo, en http://localhost:5173:

```bash
docker compose --profile dev up --build dev
```

HTTPS para el navegador de las gafas por Wi-Fi, en `https://<IP-de-tu-PC>:8443`:

```bash
docker compose --profile https up --build -d
```

Para detener todo:

```bash
docker compose --profile dev --profile https down
```

Sin Docker: `npm ci && npm run dev`.

No pegues los comentarios (`# ...`) junto a un comando: en zsh se interpretan como argumentos y Compose falla con `no such service: #`.

Para abrirlo en las gafas, ver [docs/PRUEBA_EN_GAFAS.md](docs/PRUEBA_EN_GAFAS.md).
En el computador funciona con el mouse: arrastra para mirar, **W A S D** para caminar y clic en puertas, puntos y cuadros.
En las gafas: joystick izquierdo para caminar y derecho para girar a saltos.

El guía y un relator hablan (voz grabada si hay MP3, si no la voz del navegador). Para conseguir avatares,
muebles, cuadros y voces: [docs/RECURSOS.md](docs/RECURSOS.md).

## Fotos 360° y audio

Ponlas en `public/panoramas/` y `public/audio/` con los nombres que indica
[docs/PANORAMAS.md](docs/PANORAMAS.md). Mientras falte una foto, la app muestra una imagen
provisional con el nombre del sitio, así que todo el flujo se puede probar desde ya.

## Documentación

| Archivo | Para qué sirve |
|---------|----------------|
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Cómo está hecho el código |
| [docs/TECNOLOGIAS.md](docs/TECNOLOGIAS.md) | Tecnologías, dónde se usará, por qué no Unity y cómo se usa el render |
| [docs/CONTENIDO.md](docs/CONTENIDO.md) | Textos, preguntas y qué falta verificar |
| [docs/ESCENARIO.md](docs/ESCENARIO.md) | Sala y salón mirador: cuadros, avatares, mesa y cómo reemplazarlos |
| [docs/RECURSOS.md](docs/RECURSOS.md) | Dónde conseguir avatares, muebles, cuadros y voces, y cómo prepararlos |
| [docs/GUION_AUDIO.md](docs/GUION_AUDIO.md) | Las 113 líneas del guía y el relator con su nombre de archivo (generado) |
| [docs/CREDITOS.md](docs/CREDITOS.md) | Autor y licencia de cada recurso descargado |
| [docs/EXPOSICION.md](docs/EXPOSICION.md) | Qué decir al exponer, tecnología usada y preguntas probables |
| [docs/PANORAMAS.md](docs/PANORAMAS.md) | Cómo tomar y nombrar las fotos 360° |
| [docs/PRUEBA_EN_GAFAS.md](docs/PRUEBA_EN_GAFAS.md) | Tres formas de probar en las Meta Quest |
| [docs/BITACORA.md](docs/BITACORA.md) | Qué se ha hecho, decisiones y pendientes |

## Estado

Primera versión funcional con el guion real de la Fase 1. Probada en navegador de escritorio (flujo completo: museo, puertas,
foto 360°, puntos informativos, pregunta, medalla). **Aún no se ha probado en las gafas reales.**
