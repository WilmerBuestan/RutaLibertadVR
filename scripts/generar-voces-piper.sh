#!/usr/bin/env bash
# Genera con Piper (lector de texto libre, sin internet) los MP3 que falten del guía, el relator, Sucre, Mariana y Manuela.
# Antes: npm run guion-audio   (crea audio-fuente/*.tsv)
#
# Uso:
#   scripts/generar-voces-piper.sh <modelo-hombre.onnx> <modelo-mujer.onnx>
#   El hombre dice el guía y Sucre; la mujer, el relator y Mariana (más pausada).
#
# No pisa audios que ya existen en public/audio/ (así se mezclan voces grabadas y generadas).
# Si cambias un texto, borra su MP3 y vuelve a correrlo. Instalación de Piper y voces: docs/RECURSOS.md.
set -euo pipefail

[ $# -eq 2 ] || { echo "Uso: $0 <modelo-hombre.onnx> <modelo-mujer.onnx>" >&2; exit 1; }
PIPER="${PIPER:-piper}"
command -v "$PIPER" >/dev/null || { echo "No encuentro '$PIPER'. Ver docs/RECURSOS.md" >&2; exit 1; }
command -v ffmpeg >/dev/null || { echo "No encuentro 'ffmpeg'." >&2; exit 1; }

# Manuela: otra voz de mujer, para que no suene igual que Mariana
MANUELA_MODELO="${MANUELA_MODELO:-$(dirname "$2")/es_AR-daniela-high.onnx}"
declare -A MODELO=([guia]="$1" [sucre]="$1" [relator]="$2" [mariana]="$2" [manuela]="$MANUELA_MODELO")
declare -A RITMO=([guia]=0.9 [sucre]=0.95 [relator]=0.92 [mariana]=1.0 [manuela]=0.95) # más alto = más lento
mkdir -p public/audio
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

for voz in guia relator sucre mariana manuela; do
  tsv="audio-fuente/$voz.tsv"
  [ -f "$tsv" ] || { echo "Falta $tsv: corre primero npm run guion-audio" >&2; exit 1; }
  while IFS=$'\t' read -r clave texto; do
    [ -n "$clave" ] || continue
    destino="public/audio/$clave.mp3"
    [ ! -f "$destino" ] || continue
    printf '%s\n' "$texto" | sed 's|[«»"]||g' | "$PIPER" --model "${MODELO[$voz]}" --length-scale "${RITMO[$voz]}" --sentence-silence 0.12 --output_file "$tmp/a.wav" >/dev/null 2>"$tmp/error" || { cat "$tmp/error" >&2; exit 1; }
    # Volumen parejo, mono y liviano
    ffmpeg -nostdin -loglevel error -y -i "$tmp/a.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16" -ac 1 -ar 44100 -b:a 64k "$destino"
    echo "generado   $destino"
  done < "$tsv"
done
