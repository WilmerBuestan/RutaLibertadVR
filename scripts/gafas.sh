#!/usr/bin/env bash
# Deja lista la app para las gafas y dice qué dirección escribir en su navegador.
#
#   ./scripts/gafas.sh            (o: npm run gafas)
#
# La IP del computador cambia según la red Wi-Fi (casa, universidad...): por eso se calcula cada vez.
set -e
cd "$(dirname "$0")/.."
docker compose --profile https up -d --build >/dev/null
# IP de la red Wi-Fi o cableada (sin Docker, Tailscale ni máquinas virtuales)
IP=$(ip -4 -o addr show scope global | awk '$2 !~ /^(docker|br-|veth|lxcbr|virbr|tailscale)/ {split($4, a, "/"); print a[1]; exit}')
if [ -z "$IP" ]; then
  echo "No encontré la IP: ¿el computador está conectado a una red?"
  exit 1
fi
for i in 1 2 3 4 5; do
  curl -sk -o /dev/null "https://$IP:8443/" && break
  sleep 1
done
echo
echo "  En las gafas (misma red Wi-Fi que este computador), abre:"
echo
echo "      https://$IP:8443"
echo "      https://$IP:8443/?edificio      (edificio nuevo en bloques, con contador de cuadros)"
echo
echo "  La primera vez el navegador avisa que la conexión no es privada: Avanzado → Continuar."
