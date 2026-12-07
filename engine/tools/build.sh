#!/usr/bin/env bash
# Validate, voice and preview one video. Run from anywhere.
# Usage: bash tools/build.sh <slug>
# Writes out/<slug>/preview/contact.jpg: one frame per scene, fully drawn, for review.
# Writes out/<slug>/preview/motion.jpg: each animated scene (bucket, traffic, meter, array) at 30, 55
# and 80% of its length, one row per scene, so the movement can be checked without rendering.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
SLUG="${1:?usage: tools/build.sh <slug>}"

node tools/validate.mjs "videos/$SLUG/script.json"
.venv/bin/python tools/voice.py "$SLUG"

PROPS="public/videos/$SLUG/timeline.json"
PREV="out/$SLUG/preview"
rm -rf "$PREV" && mkdir -p "$PREV/raw"
FRAMES=$(.venv/bin/python tools/preview_frames.py plan "$PROPS" "$PREV")
npx remotion render Reel "$PREV/raw" --props="$PROPS" --frames="$FRAMES" --image-format=jpeg --scale=0.5 --log=error 2>&1 | { grep -v "older than macOS" || true; }; [ "${PIPESTATUS[0]}" -eq 0 ] || exit 1
.venv/bin/python tools/preview_frames.py sheets "$PROPS" "$PREV"
echo "OK preview: $ROOT/$PREV/contact.jpg"
if [ -f "$PREV/motion.jpg" ]; then echo "OK motion:  $ROOT/$PREV/motion.jpg"; fi
