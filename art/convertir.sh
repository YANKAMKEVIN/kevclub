#!/usr/bin/env bash
# Convertit out/*.png en ../public/art/*.webp (1600 px max, qualité 80) pour le jeu.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p ../public/art
for f in out/*.png; do
  id="$(basename "$f" .png)"
  if command -v cwebp >/dev/null; then cwebp -quiet -q 80 -resize 1600 0 "$f" -o "../public/art/$id.webp"
  else python3 -c "from PIL import Image; im=Image.open('$f'); im.thumbnail((1600,1600)); im.save('../public/art/$id.webp', quality=80)"; fi
done
