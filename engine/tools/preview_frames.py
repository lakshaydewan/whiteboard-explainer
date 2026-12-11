#!/usr/bin/env python3
"""Picks preview frames and tiles them into review sheets.

  preview_frames.py plan <timeline.json> <preview-dir>    prints the frame list for remotion
  preview_frames.py sheets <timeline.json> <preview-dir>  builds contact.jpg and motion.jpg
"""
import json
import subprocess
import sys
from pathlib import Path

ANIMATED = ("bucket", "traffic", "meter", "array", "ring", "stage")


def plan(timeline):
    t = json.loads(Path(timeline).read_text())
    acc, ends, motion = 0, [], []
    for s in t["scenes"]:
        d = s["durationInFrames"]
        ends.append(acc + d - t["transition"] - 3)
        if s["type"] in ANIMATED:
            motion.append([acc + int(d * p) for p in (0.3, 0.55, 0.8)])
        acc += d - t["transition"]
    return ends, motion


def sheet(frames, cols, raw, out):
    if not frames:
        return
    w, h, gap = 432, 768, 12
    n = len(frames)
    # Remotion pads frame numbers to the width of the total frame count, so match on the number.
    files = {int(p.stem.split("-")[-1]): p for p in raw.glob("element-*.jpeg")}
    inputs = []
    for f in frames:
        inputs += ["-i", str(files[f])]
    scaled = "".join(f"[{i}]scale={w}:{h}[v{i}];" for i in range(n))
    if n == 1:
        graph = scaled + "[v0]null"
    else:
        layout = "|".join(f"{(i % cols) * (w + gap)}_{(i // cols) * (h + gap)}" for i in range(n))
        graph = scaled + "".join(f"[v{i}]" for i in range(n)) + f"xstack=inputs={n}:layout={layout}:fill=0x333333"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", graph, "-frames:v", "1", str(out)], check=True)


def main():
    cmd, timeline, prev = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    ends, motion = plan(timeline)
    if cmd == "plan":
        print(",".join(str(f) for f in sorted(set(ends + [f for row in motion for f in row]))))
        return
    raw = prev / "raw"
    sheet(ends, min(5, len(ends)), raw, prev / "contact.jpg")
    sheet([f for row in motion for f in row], 3, raw, prev / "motion.jpg")


if __name__ == "__main__":
    main()
