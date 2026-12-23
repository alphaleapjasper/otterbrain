#!/usr/bin/env bash
# Renders every picture in public/art. Safe to stop and run again: finished pictures are kept.
set -euo pipefail
cd "$(dirname "$0")/../.."
A=public/art
node scripts/art/otter.mjs $A/kaki --heads --resume
node scripts/art/otter.mjs $A/kaki --stills --resume
[ -f $A/kaki/peek-loop.webp ] || node scripts/art/otter.mjs $A/kaki --peek
node scripts/art/world.mjs $A/world --resume
node scripts/art/hero.mjs $A/hero --resume
node scripts/art/hero.mjs $A/hero --night --resume
node scripts/art/otter.mjs $A/kaki --loops --resume
node scripts/art/world.mjs $A/world --night --resume
[ -f $A/props/map.webp ] || node scripts/art/props.mjs $A/props
./scripts/art/sizes.sh
echo ALL-ART-DONE
