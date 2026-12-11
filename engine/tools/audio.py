#!/usr/bin/env python3
"""Prepares a voiceover the person made themselves (ElevenLabs, a recording) for a reel.

  .venv/bin/python tools/audio.py lines <file.mp3>
      Prints every spoken sentence with its start and end time (ElevenLabs speech-to-text).
      Use it to decide what to cut and to write each scene's narration.

  .venv/bin/python tools/audio.py cut <in.mp3> <out.mp3> <start-end> [<start-end> ...]
      Removes the given spans (seconds, from `lines`), for example 22.3-28.7.

  .venv/bin/python tools/audio.py prep <in.mp3> <out.mp3> [speed]
      Shortens every pause over 0.2 s to 0.12 s and speeds the voice up (default 1.2x).
      Prints the new length. Aim for 55 to 80 s.

  .venv/bin/python tools/audio.py clip <video.mp4>
      Checks a hook clip: length, size, loudness every half second, speech or sound events
      in the first 15 s, and a frame grid (out/clip-check.jpg) at 0.5, 2, 4 and 7 s.

Needs an ElevenLabs key with speech-to-text permission in ~/.elevenlabs_key (or ELEVENLABS_API_KEY).
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def die(msg):
    print(f"ERROR {msg}")
    sys.exit(1)


def duration(p):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                                capture_output=True, text=True, check=True).stdout.strip())


def key():
    kf = Path.home() / ".elevenlabs_key"
    k = os.environ.get("ELEVENLABS_API_KEY") or (kf.read_text().strip() if kf.exists() else None)
    if not k:
        die("put an ElevenLabs API key (speech-to-text permission) in ~/.elevenlabs_key")
    return k


def stt(path, events=False, lang="hin"):
    args = ["curl", "-s", "-f", "https://api.elevenlabs.io/v1/speech-to-text", "-H", f"xi-api-key: {key()}",
            "-F", f"file=@{path}", "--form-string", "model_id=scribe_v1", "--form-string", "timestamps_granularity=word"]
    if lang:
        args += ["--form-string", f"language_code={lang}"]
    if events:
        args += ["--form-string", "tag_audio_events=true"]
    out = subprocess.run(args, capture_output=True, text=True)
    if out.returncode != 0:
        die(f"speech-to-text failed (curl exit {out.returncode})")
    return json.loads(out.stdout)


def lines(path):
    words = [w for w in stt(path)["words"] if w["type"] == "word"]
    cur, st = [], None
    for w in words:
        st = w["start"] if st is None else st
        cur.append(w["text"])
        if w["text"].endswith(("।", "?", ".", "!")):
            print(f"{st:6.2f}-{w['end']:6.2f}  {' '.join(cur)}")
            cur, st = [], None
    if cur:
        print(f"{st:6.2f}-{words[-1]['end']:6.2f}  {' '.join(cur)}")
    print(f"total {duration(path):.1f} s")


def cut(src, dst, spans):
    drop = sorted(tuple(float(x) for x in s.split("-")) for s in spans)
    keep, t = [], 0.0
    for a, b in drop:
        if a > t:
            keep.append((t, a))
        t = max(t, b)
    keep.append((t, duration(src)))
    parts = ";".join(f"[0]atrim={a:.3f}:{b:.3f},asetpts=N/SR/TB[p{i}]" for i, (a, b) in enumerate(keep))
    graph = parts + ";" + "".join(f"[p{i}]" for i in range(len(keep))) + f"concat=n={len(keep)}:v=0:a=1[o]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-filter_complex", graph, "-map", "[o]", "-b:a", "192k", str(dst)], check=True)
    print(f"OK {dst}  {duration(src):.1f} s -> {duration(dst):.1f} s")


def prep(src, dst, speed=1.2):
    f = ("silenceremove=start_periods=1:start_threshold=-35dB:stop_periods=-1:stop_duration=0.2:"
         f"stop_threshold=-35dB:stop_silence=0.12,atempo={speed}")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", f, "-b:a", "192k", str(dst)], check=True)
    d = duration(dst)
    print(f"OK {dst}  {duration(src):.1f} s -> {d:.1f} s at {speed}x")
    if d > 80:
        print(f"WARN {d:.0f} s is long for this format; cut whole sentences with `lines` and `cut` to get under 80 s")


def clip(path):
    info = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "compact", str(path)],
                          capture_output=True, text=True).stdout
    print(info.strip())
    row = []
    for i in range(30):
        t = i * 0.5
        out = subprocess.run(["ffmpeg", "-hide_banner", "-ss", str(t), "-t", "0.5", "-i", str(path), "-vn", "-af", "volumedetect", "-f", "null", "-"],
                             capture_output=True, text=True).stderr
        m = [l for l in out.splitlines() if "max_volume" in l]
        row.append(f"{t:.1f}:{m[0].split()[-2] if m else '-'}")
    print("loudness (max dB per 0.5 s):", "  ".join(row))
    with tempfile.TemporaryDirectory() as td:
        a = Path(td) / "a.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-t", "15", "-i", str(path), "-vn", str(a)], check=True)
        d = stt(a, events=True, lang=None)
        seen = [f"{w['start']:.1f}:{w['text']}" for w in d["words"] if w["type"] != "spacing"]
        print("heard in first 15 s:", " ".join(dict.fromkeys(seen))[:900] or "(nothing)")
        frames = []
        for k, t in enumerate((0.5, 2, 4, 7)):
            fp = Path(td) / f"f{k}.jpg"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", str(path), "-frames:v", "1", "-vf", "scale=270:-1", str(fp)], check=True)
            frames.append(fp)
        out = ROOT / "out" / "clip-check.jpg"
        out.parent.mkdir(exist_ok=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", *sum([["-i", str(f)] for f in frames], []), "-filter_complex", "hstack=4", str(out)], check=True)
        print(f"OK frames at 0.5, 2, 4, 7 s: {out}")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(2)
    cmd, args = sys.argv[1], sys.argv[2:]
    if cmd == "lines":
        lines(args[0])
    elif cmd == "cut":
        cut(args[0], args[1], args[2:])
    elif cmd == "prep":
        prep(args[0], args[1], float(args[2]) if len(args) > 2 else 1.2)
    elif cmd == "clip":
        clip(args[0])
    else:
        die(f"unknown command {cmd}")
