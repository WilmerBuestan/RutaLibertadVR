# Probar en las Meta Quest

WebXR exige **contexto seguro**: `https://` o `localhost`. Tres formas de cumplirlo:

## A. USB + `adb reverse` (la más simple, sin certificados)

1. Activa el modo desarrollador de la Quest (app Meta Horizon en el celular) y conecta por USB.
   Acepta la depuración USB dentro de las gafas.
2. En el computador:
   ```bash
   docker compose up --build -d web
   adb devices
   adb reverse tcp:8080 tcp:8080
   ```
   `adb devices` debe listar la Quest.
3. En el navegador de las gafas abre `http://localhost:8080` y toca **Entrar en VR**.

Para desarrollo con recarga en vivo usa el puerto 5173 (`adb reverse tcp:5173 tcp:5173`).

## B. Wi-Fi con HTTPS

1. Conecta el PC y las gafas a la misma red Wi-Fi.
2. En el PC, ejecuta `npm run gafas`. Levanta todo y muestra la dirección que hay que escribir.
   - **La IP cambia con cada red** (casa, universidad): por eso hay que mirarla cada vez.
3. Abre esa dirección (`https://<IP>:8443`) en el navegador de las gafas.
   - Para el edificio nuevo, agrega `/?edificio`. Así también sale el contador de cuadros por segundo.
4. El certificado es local: acepta la advertencia ("Avanzado" y continuar). Luego toca **Entrar en VR**.

Si no abre:
- Ejecuta otra vez `npm run gafas` y revisa la IP.
- Revisa el firewall del PC (puerto 8443).
- Algunas redes de la universidad no dejan que los equipos se vean entre sí. Si pasa, crea un punto de acceso Wi-Fi
  desde el PC (o desde el celular) y conecta los dos a esa red.

## C. Quest Link con navegador del PC (solo Windows)

Con la Quest conectada por Link, abre `http://localhost:8080` en Chrome o Edge del PC y toca
**Entrar en VR**. Meta Quest Link no existe para Linux, así que en Kubuntu usa A o B.

## Controles dentro de la app

- Rayo del control (o la mano con hand tracking) apuntando a una puerta o punto + gatillo / pellizco.
- **Joystick izquierdo**: caminar (en la sala y en el mirador; en las demás fotos 360° no se camina).
- **Joystick derecho**: girar a saltos de 30°. Se puede usar sentado.
- **Voz: sí / no** y **Música: sí / no** en el Pasaporte; **Escuchar** en el panel del guía. Tocar un cuadro o un punto de una foto ya lo lee.
- **Espada:** acerca la mano y aprieta el botón lateral; al soltarlo vuelve a su vitrina.
- **Salir:** la puerta verde "Salida" de la sala termina la visita en las gafas.
- Revisar en las gafas: si caminar marea a alguien (se puede bajar `VELOCIDAD` en `src/components/Jugador.jsx`).

## Si algo falla

| Síntoma | Qué revisar |
|---------|-------------|
| Botón "VR no disponible" | Estás en un navegador sin WebXR, o la página no es `https` ni `localhost` |
| Pantalla negra al cambiar de escena | La foto 360° es muy pesada; reduce a 4096×2048 |
| Pantalla negra y `Forbidden` en la consola (F12) | Permisos de archivos. Reconstruye con `docker compose up --build -d web`; si las fotos de `public/panoramas` no cargan, ejecuta `chmod -R a+rX public` |
| Texto cuadrado o vacío | Falta `public/fonts/Roboto-*.woff` |
| No se guarda el progreso | El navegador de las gafas bloquea `localStorage` en modo privado |
| `adb reverse` no hace nada | Acepta la depuración USB en las gafas y repite `adb devices` |
