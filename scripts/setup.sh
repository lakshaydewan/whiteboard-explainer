#!/usr/bin/env bash
# Prepares the whiteboard studio workspace. Safe to run every time: it copies the
# latest engine code from the skill, and only reinstalls packages when they changed.
# Usage: bash scripts/setup.sh            (workspace: ~/whiteboard-studio)
#        WB_HOME=/some/dir bash scripts/setup.sh
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
WB="${WB_HOME:-$HOME/whiteboard-studio}"

need() { command -v "$1" >/dev/null 2>&1 || { echo "ERROR $1 is not installed. $2"; exit 1; }; }
need node "Install Node.js 20 or newer from https://nodejs.org"
need npm "Install Node.js 20 or newer from https://nodejs.org"
need python3 "Install Python 3.9 or newer"
need ffmpeg "Install it with: brew install ffmpeg"
need ffprobe "Install it with: brew install ffmpeg"
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 20 ] || { echo "ERROR Node.js $NODE_MAJOR found, 20 or newer is required"; exit 1; }

mkdir -p "$WB/videos" "$WB/out"
# Copy engine code. Keep user data: videos, outputs, generated audio, packages, config.
rsync -a --delete \
  --exclude node_modules --exclude .venv --exclude out --exclude videos \
  --include 'public/videos/sample/***' --exclude 'public/videos/*' \
  --exclude config.json --exclude .pkg-hash --exclude package-lock.json \
  "$SKILL/engine/" "$WB/"
cp -R "$SKILL/engine/public/videos/sample" "$WB/public/videos/" 2>/dev/null || true

HASH=$(shasum "$WB/package.json" | cut -d' ' -f1)
if [ ! -d "$WB/node_modules" ] || [ "$(cat "$WB/.pkg-hash" 2>/dev/null)" != "$HASH" ]; then
  echo "Installing video packages (first run takes about a minute)..."
  (cd "$WB" && npm install --no-audit --no-fund --loglevel=error)
  echo "$HASH" > "$WB/.pkg-hash"
fi

if [ ! -x "$WB/.venv/bin/python" ]; then
  python3 -m venv "$WB/.venv"
fi
"$WB/.venv/bin/python" -c "import edge_tts" 2>/dev/null || "$WB/.venv/bin/pip" install -q --disable-pip-version-check "edge-tts>=7"

[ -f "$WB/config.json" ] || cat > "$WB/config.json" <<'EOF'
{
  "handle": "@yourhandle",
  "voice": "en-US-AndrewMultilingualNeural",
  "rate": "+12%",
  "music": null,
  "musicVolume": 0.08,
  "pronounce": {}
}
EOF

echo "OK workspace ready at $WB"
echo "config: $(tr -d '\n' < "$WB/config.json" | tr -s ' ')"
