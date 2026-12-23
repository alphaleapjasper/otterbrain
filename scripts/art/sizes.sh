#!/usr/bin/env bash
# Small versions of Kaki for avatars and lists, plus the app icons. Run after otter.mjs.
set -euo pipefail
cd "$(dirname "$0")/../../public/art/kaki"
mkdir -p s
for f in *.webp; do case "$f" in *-loop.webp | head* | peek*) continue ;; esac; magick "$f" -resize 300x300 -quality 88 "s/$f"; done
cd ../../..
for size in 512 192 180 64; do
  magick -size 1024x1024 xc:"#ffc629" \( public/art/kaki/head.webp -resize 940x940 \) -gravity center -geometry +0+66 -composite -resize "${size}x${size}" "public/icon-${size}.png"
done
mv public/icon-180.png app/apple-icon.png
mv public/icon-64.png app/icon.png
# Phones only see the middle of each river tile.
mkdir -p public/art/world/m
for f in public/art/world/*.webp; do magick "$f" -gravity center -crop 1290x1350+0+0 +repage -quality 82 "public/art/world/m/$(basename "$f")"; done
