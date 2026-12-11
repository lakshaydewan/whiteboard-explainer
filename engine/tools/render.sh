#!/usr/bin/env bash
# Render the finished reel and everything needed to post it.
# Usage: bash tools/render.sh <slug> [destination-folder]
# Produces in out/<slug>/ (and copies to the destination if given):
#   <slug>.mp4   1080x1920 H.264, narration, captions, sound, loudness -14 LUFS
#   <slug>.srt   captions as a separate file
#   cover.png    cover image
#   post.md      Instagram caption, hashtags and the full narration script
#   <slug>-ig.mp4  the same video re-encoded under 10 MB, for uploading through a browser
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
SLUG="${1:?usage: tools/render.sh <slug> [dest]}"
DEST="${2:-}"
PROPS="public/videos/$SLUG/timeline.json"
OUT="out/$SLUG"
[ -f "$PROPS" ] || { echo "ERROR $PROPS missing. Run tools/build.sh $SLUG first."; exit 1; }
mkdir -p "$OUT"

npx remotion render Reel "$OUT/raw.mp4" --props="$PROPS" --codec=h264 --crf=18 --audio-bitrate=192k --log=error 2>&1 | { grep -v "older than macOS" || true; }; [ "${PIPESTATUS[0]}" -eq 0 ] || exit 1
ffmpeg -v error -y -i "$OUT/raw.mp4" -c:v copy -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$OUT/$SLUG.mp4"
rm -f "$OUT/raw.mp4"
npx remotion still Cover "$OUT/cover.png" --props="$PROPS" --log=error 2>&1 | { grep -v "older than macOS" || true; }; [ "${PIPESTATUS[0]}" -eq 0 ] || exit 1

.venv/bin/python - "$SLUG" <<'EOF'
import json, sys
from pathlib import Path
slug = sys.argv[1]
s = json.load(open(f"videos/{slug}/script.json"))
t = json.load(open(f"public/videos/{slug}/timeline.json"))
lines = [f"# {s['title']}", "", f"Length: {t['totalFrames'] / t['fps']:.1f} s, {len(t['scenes'])} scenes", "",
         "## Instagram caption", "", s["post"]["caption"], "", " ".join(s["post"]["hashtags"]), "", "## Narration", ""]
for i, sc in enumerate(s["scenes"]):
    lines += [f"**{i + 1}. {sc['title']}** ({sc['type']})", "", sc["narration"], ""]
Path(f"out/{slug}/post.md").write_text("\n".join(lines))
EOF

DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$SLUG.mp4")
# Upload copy under 10 MB: browser upload tools refuse bigger files, and Instagram re-encodes anyway.
VBIT=$(python3 -c "print(max(500, int(9.3 * 8 * 1024 * 1024 / $DUR / 1000) - 140))")
ffmpeg -v error -y -i "$OUT/$SLUG.mp4" -c:v libx264 -preset slow -b:v ${VBIT}k -maxrate $((VBIT * 3 / 2))k -bufsize $((VBIT * 3))k -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$OUT/$SLUG-ig.mp4"
IGSIZE=$(stat -f%z "$OUT/$SLUG-ig.mp4" 2>/dev/null || stat -c%s "$OUT/$SLUG-ig.mp4")
[ "$IGSIZE" -lt 10000000 ] || echo "WARN $SLUG-ig.mp4 is $IGSIZE bytes, over the 10 MB upload limit"
SIZE=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$OUT/$SLUG.mp4")
AUD=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$OUT/$SLUG.mp4")
[ -n "$AUD" ] || { echo "ERROR the video has no audio track"; exit 1; }
if [ -n "$DEST" ]; then
  mkdir -p "$DEST"
  cp "$OUT/$SLUG.mp4" "$OUT/$SLUG-ig.mp4" "$OUT/$SLUG.srt" "$OUT/cover.png" "$OUT/post.md" "$DEST/"
  cp "$OUT/preview/contact.jpg" "$DEST/storyboard.jpg" 2>/dev/null || true
  cp "videos/$SLUG/script.json" "$DEST/script.json" 2>/dev/null || true
  cp "$OUT/preview/motion.jpg" "$DEST/motion.jpg" 2>/dev/null || true
  # The copy in the destination is the deliverable; drop the workspace copy to save disk.
  rm -f "$OUT/$SLUG.mp4" "$OUT/$SLUG-ig.mp4" "$OUT/preview/raw"/*.jpeg
  echo "OK copied to $DEST"
  echo "OK $DEST/$SLUG.mp4  ${SIZE}  ${DUR}s  audio:${AUD}"
  echo "OK $DEST/$SLUG-ig.mp4  upload copy, $((IGSIZE / 1000)) KB"
else
  echo "OK $ROOT/$OUT/$SLUG.mp4  ${SIZE}  ${DUR}s  audio:${AUD}"
fi
