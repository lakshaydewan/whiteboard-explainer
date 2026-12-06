#!/usr/bin/env bash
# Renders every icon with its name to references/icons.jpg (run after adding icons to src/ui/Icons.tsx).
# Usage: bash tools/icon-sheet.sh <output.jpg>
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
OUT="${1:?usage: tools/icon-sheet.sh <output.jpg>}"
npx remotion still IconSheet "$OUT" --image-format=jpeg --jpeg-quality=80 --scale=0.6 --log=error 2>&1 | { grep -v "older than macOS" || true; }
echo "OK $OUT"
