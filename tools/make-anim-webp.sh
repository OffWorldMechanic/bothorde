#!/usr/bin/env bash
# Convert Art's alpha VP9 WebM into the iPhone-safe animated WebP (alpha kept, loops forever, 256px, 12 fps).
# Usage: tools/make-anim-webp.sh path/to/<bot-id>.webm [more.webm ...]   -> assets/animp/<bot-id>.webp
# Env: SIZE=256 FPS=12 Q=60 MAXKB=300 OUT=assets/animp
# The input must be decoded with libvpx-vp9 (the native vp9 decoder drops the alpha plane).
set -euo pipefail
SIZE=${SIZE:-256}; FPS=${FPS:-12}; Q=${Q:-60}; MAXKB=${MAXKB:-300}
OUT=${OUT:-$(cd "$(dirname "$0")/.." && pwd)/assets/animp}
mkdir -p "$OUT"
for src in "$@"; do
  id=$(basename "$src" .webm); dst="$OUT/$id.webp"; q=$Q
  while :; do
    ffmpeg -v error -y -c:v libvpx-vp9 -i "$src" \
      -vf "fps=$FPS,scale=$SIZE:$SIZE:flags=lanczos,format=yuva420p" \
      -c:v libwebp_anim -q:v "$q" -compression_level 6 -loop 0 "$dst"
    kb=$(( ($(stat -c %s "$dst") + 1023) / 1024 ))
    if [ "$kb" -le "$MAXKB" ] || [ "$q" -le 20 ]; then break; fi
    q=$((q-10))
  done
  echo "$id ${kb}KB q=$q"
done
