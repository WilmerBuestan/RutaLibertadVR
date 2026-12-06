#!/usr/bin/env bash
# Genera los MP3 del guía y del relator con Piper (lector de texto libre que funciona sin internet).
# Antes: npm run guion-audio   (crea audio-fuente/guia.tsv y audio-fuente/relator.tsv)
#
# Uso:
#   scripts/generar-voces-piper.sh <modelo-guia.onnx> <modelo-relator.onnx> [modelo-sucre.onnx]
#   Sin el tercer modelo, Sucre usa la voz del guía.
#
# No pisa audios que ya existen en public/audio/ (así puedes mezclar voces grabadas y generadas).
# Para regenerar uno, bórralo antes. Instalación de Piper y voces: docs/RECURSOS.md.
set -euo pipefail

if [ $# -lt 2 ] || [ $# -gt 3 ]; then
  echo "Uso: $0 <modelo-guia.onnx> <modelo-relator.onnx> [modelo-sucre.onnx]" >&2
  exit 1
fi
command -v piper >/dev/null || { echo "No encuentro 'piper'. Ver docs/RECURSOS.md" >&2; exit 1; }
command -v ffmpeg >/dev/null || { echo "No encuentro 'ffmpeg'." >&2; exit 1; }

declare -A MODELO=([guia]="$1" [relator]="$2" [sucre]="${3:-$1}")
mkdir -p public/audio
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

for voz in guia relator sucre; do
  tsv="audio-fuente/$voz.tsv"
  [ -f "$tsv" ] || { echo "Falta $tsv: corre primero npm run guion-audio" >&2; exit 1; }
  while IFS=$'\t' read -r clave texto; do
    [ -n "$clave" ] || continue
    destino="public/audio/$clave.mp3"
    if [ -f "$destino" ]; then
      echo "ya existe  $destino"
      continue
    fi
    printf '%s\n' "$texto" | piper --model "${MODELO[$voz]}" --output_file "$tmp/$clave.wav" >/dev/null 2>&1
    # Volumen parejo, mono y liviano (unos 8 KB por segundo)
    ffmpeg -loglevel error -y -i "$tmp/$clave.wav" -af loudnorm -ac 1 -ar 22050 -b:a 64k "$destino"
    echo "generado   $destino"
  done < "$tsv"
done
