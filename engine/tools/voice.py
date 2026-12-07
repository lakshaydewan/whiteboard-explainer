#!/usr/bin/env python3
"""Narration and timing for one video.

Reads videos/<slug>/script.json, speaks every scene with a neural voice
(edge-tts, word timestamps included), and writes public/videos/<slug>/timeline.json:
scene durations, per-word timings for cuts, caption pages and an SRT file.

Unchanged scenes reuse their cached audio, so re-running after a small edit is fast.
If edge-tts is unreachable it falls back to the macOS `say` voice with estimated timings.

Usage: .venv/bin/python tools/voice.py <slug>
"""
import asyncio
import time
import difflib
import hashlib
import json
import math
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FPS = 30
LEAD = 4  # frames before narration starts in each scene
TAIL = 14  # frames after narration before the next cut (must exceed TRANSITION)
MAX_GAP = 0.24  # seconds; longer pauses between words are cut down to this
HEAD = 0.04  # seconds of silence kept before the first word
END = 0.12  # seconds kept after the last word
TRIM_VERSION = "t2"  # bump when the trimming rules change, so cached audio is re-trimmed
TRANSITION = 12  # frames each slide transition overlaps
DEFAULTS = {"handle": "@yourhandle", "voice": "en-US-AndrewMultilingualNeural", "rate": "+12%", "music": None, "musicVolume": 0.08}


def die(msg):
    print(f"ERROR {msg}")
    sys.exit(1)


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def duration(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout.strip()
    return float(out)


async def edge(text, voice, rate, mp3):
    import edge_tts  # installed by setup.sh into .venv

    comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    words = []
    with open(mp3, "wb") as f:
        async for ch in comm.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"t": ch["text"], "s": ch["offset"] / 1e7, "e": (ch["offset"] + ch["duration"]) / 1e7})
    if not words:
        raise RuntimeError("edge-tts returned no word timings")
    return words


def say_fallback(text, mp3):
    if not shutil.which("say"):
        die("edge-tts failed and the macOS `say` command is not available. Check the internet connection and run again.")
    aiff = mp3.with_suffix(".aiff")
    subprocess.run(["say", "-r", "182", "-o", str(aiff), text], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(aiff), "-ar", "24000", "-ac", "1", "-b:a", "64k", str(mp3)], check=True)
    aiff.unlink()
    toks = text.split()
    dur = duration(mp3)
    total = sum(len(t) + 2 for t in toks)
    words, acc = [], 0.05
    for t in toks:
        d = (len(t) + 2) / total * (dur - 0.1)
        words.append({"t": t, "s": acc, "e": acc + d * 0.9})
        acc += d
    return words


def speak(text, voice, rate, mp3, fallback=True):
    """Neural voice with retries. With fallback=False it returns (None, None) instead of
    using the macOS voice, so the caller can try again later in the run."""
    last = None
    # Five tries, waiting 1, 2, 4 and 8 seconds between them: edge-tts often drops one request
    # in a long run, and the macOS voice sounds much worse, so it is worth waiting for.
    for attempt in range(5):
        try:
            return asyncio.run(edge(text, voice, rate, mp3)), "edge-tts"
        except Exception as e:  # network hiccups, rate limits
            last = e
            print(f"  edge-tts attempt {attempt + 1} failed: {e}")
            if attempt < 4:
                time.sleep(2 ** attempt)
    if not fallback:
        return None, None
    print(f"  falling back to macOS say ({last})")
    return say_fallback(text, mp3), "say"


def tighten(mp3, boundaries):
    """Cuts dead air: the lead-in before the first word and any pause between words longer
    than MAX_GAP. Edge voices pause about half a second at every full stop, which makes a
    reel feel slow. Returns the word boundaries shifted to the new audio."""
    if not boundaries:
        return boundaries
    dur = duration(mp3)
    keep, cut_before = [], []  # keep: (start, end) spans of the original audio
    t0 = max(0.0, boundaries[0]["s"] - HEAD)
    spans_start = t0
    for a, b in zip(boundaries, boundaries[1:]):
        gap = b["s"] - a["e"]
        if gap > MAX_GAP:
            mid_keep = MAX_GAP / 2
            keep.append((spans_start, a["e"] + mid_keep))
            spans_start = b["s"] - mid_keep
    keep.append((spans_start, min(dur, boundaries[-1]["e"] + END)))
    removed = sum(e - s for s, e in keep)
    if dur - removed < 0.05 and t0 < 0.05:
        return boundaries  # nothing worth cutting

    def shift(t):
        out, acc = 0.0, 0.0
        for s0, e0 in keep:
            if t <= s0:
                return acc
            if t <= e0:
                return acc + (t - s0)
            acc += e0 - s0
        return acc

    expr = "+".join(f"between(t,{s0:.3f},{e0:.3f})" for s0, e0 in keep)
    tmp = mp3.with_suffix(".tmp.mp3")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(mp3), "-af", f"aselect='{expr}',asetpts=N/SR/TB", "-ar", "24000", "-ac", "1", "-b:a", "96k", str(tmp)],
        check=True,
    )
    tmp.replace(mp3)
    return [{"t": b["t"], "s": round(shift(b["s"]), 3), "e": round(shift(b["e"]), 3)} for b in boundaries]


def apply_pronounce(token, pronounce):
    """Spoken form of one written token. Keys match whole words, ignoring case,
    surrounding punctuation and a possessive 's ("kubectl's" uses the "kubectl" entry)."""
    core = re.sub(r"^[^\w.]+|[^\w]+$", "", token)
    low = core.lower()
    poss = ""
    if low.endswith("'s") or low.endswith("\u2019s"):
        low, poss = low[:-2], "s"
    for k, v in pronounce.items():
        if low == k.lower():
            words = v.split()
            if poss:
                words[-1] += poss
            return words
    return [core] if core else []


def align(orig_tokens, pronounce, boundaries, dur):
    """Gives every written word a start and end time from the TTS word boundaries."""
    spoken, owner = [], []
    for i, tok in enumerate(orig_tokens):
        for w in apply_pronounce(tok, pronounce):
            spoken.append(norm(w))
            owner.append(i)
    times = [None] * len(spoken)
    bnorm = [norm(b["t"]) for b in boundaries]
    sm = difflib.SequenceMatcher(a=spoken, b=bnorm, autojunk=False)
    for a, b, size in sm.get_matching_blocks():
        for k in range(size):
            times[a + k] = (boundaries[b + k]["s"], boundaries[b + k]["e"])
    # Fill gaps by interpolating between known neighbours.
    known = [i for i, t in enumerate(times) if t]
    for i in range(len(times)):
        if times[i]:
            continue
        prev = max([k for k in known if k < i], default=None)
        nxt = min([k for k in known if k > i], default=None)
        t0 = times[prev][1] if prev is not None else 0.05
        t1 = times[nxt][0] if nxt is not None else dur - 0.05
        lo = prev if prev is not None else -1
        hi = nxt if nxt is not None else len(times)
        frac0 = (i - lo) / (hi - lo)
        frac1 = (i - lo + 0.9) / (hi - lo)
        times[i] = (t0 + (t1 - t0) * frac0, t0 + (t1 - t0) * min(frac1, 1))
    out = []
    for i, tok in enumerate(orig_tokens):
        ts = [times[k] for k in range(len(spoken)) if owner[k] == i]
        if ts:
            out.append({"t": tok, "s": round(min(t[0] for t in ts), 3), "e": round(max(t[1] for t in ts), 3)})
        else:  # a token that is only punctuation
            prev = out[-1]["e"] if out else 0.05
            out.append({"t": tok, "s": prev, "e": prev})
    return out


def caption_pages(scenes, starts):
    pages = []
    for sc, start in zip(scenes, starts):
        cur = []
        for w in sc["words"]:
            display = re.sub(r"[,.;:]+$", "", w["t"]).strip('"')
            if not display:
                continue
            item = {"t": display, "s": start + LEAD + round(w["s"] * FPS), "e": start + LEAD + round(w["e"] * FPS)}
            chars = sum(len(x["t"]) + 1 for x in cur) + len(display)
            if cur and (len(cur) >= 4 or chars > 24):
                pages.append(cur)
                cur = []
            cur.append(item)
            if re.search(r"[.?!,:;]$", w["t"]):
                pages.append(cur)
                cur = []
        if cur:
            pages.append(cur)
        pages.append(None)  # scene boundary
    out = []
    flat = [p for p in pages]
    for i, p in enumerate(flat):
        if not p:
            continue
        nxt = flat[i + 1] if i + 1 < len(flat) else None
        end = p[-1]["e"] + 8
        if nxt and nxt[0]["s"] - p[-1]["e"] < 18:
            end = nxt[0]["s"]
        out.append({"s": p[0]["s"], "e": max(end, p[0]["s"] + 6), "words": p})
    return out


def srt(pages):
    def ts(f):
        ms = int(round(f / FPS * 1000))
        h, ms = divmod(ms, 3600000)
        m, ms = divmod(ms, 60000)
        s, ms = divmod(ms, 1000)
        return f"{h:02}:{m:02}:{s:02},{ms:03}"

    return "\n".join(f"{i + 1}\n{ts(p['s'])} --> {ts(p['e'])}\n{' '.join(w['t'] for w in p['words'])}\n" for i, p in enumerate(pages))


def main():
    if len(sys.argv) < 2:
        die("usage: tools/voice.py <slug>")
    slug = sys.argv[1]
    src = ROOT / "videos" / slug / "script.json"
    if not src.exists():
        die(f"{src} not found")
    script = json.loads(src.read_text())
    cfg = dict(DEFAULTS)
    cfgf = ROOT / "config.json"
    if cfgf.exists():
        cfg.update({k: v for k, v in json.loads(cfgf.read_text()).items() if v is not None})
    for k in ("handle", "voice", "rate", "music", "musicVolume"):
        if script.get(k) is not None:
            cfg[k] = script[k]
    pronounce = {**cfg.get("pronounce", {}), **script.get("pronounce", {})}

    pub = ROOT / "public" / "videos" / slug
    aud = pub / "audio"
    aud.mkdir(parents=True, exist_ok=True)
    out_dir = ROOT / "out" / slug
    out_dir.mkdir(parents=True, exist_ok=True)

    # Pass 1 makes the audio. A scene whose neural voice fails five times is set aside and tried
    # again after the others (edge-tts failures come in bursts), and only then falls back.
    made, pending = {}, []
    for i, sc in enumerate(script["scenes"]):
        sid = f"s{i + 1:02}"
        tokens = sc["narration"].split()
        spoken = " ".join(" ".join(apply_pronounce(t, pronounce)) + (re.search(r"[^\w]+$", t).group(0) if re.search(r"[^\w]+$", t) else "") for t in tokens)
        key = hashlib.sha1(f"{spoken}|{cfg['voice']}|{cfg['rate']}|{TRIM_VERSION}".encode()).hexdigest()[:16]
        mp3 = aud / f"{sid}.mp3"
        meta = aud / f"{sid}.json"
        cached = meta.exists() and mp3.exists() and json.loads(meta.read_text()).get("key") == key
        # Audio from the macOS fallback voice is never kept: the next build tries the neural voice again.
        if cached and json.loads(meta.read_text()).get("engine") == "say":
            cached = False
        if cached:
            m = json.loads(meta.read_text())
            boundaries, engine = m["boundaries"], m["engine"]
            print(f"{sid} cached")
        else:
            print(f"{sid} speaking: {spoken[:70]}...")
            boundaries, engine = speak(spoken, cfg["voice"], cfg["rate"], mp3, fallback=False)
            if engine is None:
                print(f"  {sid} set aside; it will be tried again after the other scenes")
                pending.append((sid, spoken, key, mp3, meta))
                continue
            boundaries = tighten(mp3, boundaries)
            meta.write_text(json.dumps({"key": key, "engine": engine, "boundaries": boundaries}))
        made[sid] = (boundaries, engine)
    for round_ in range(2):
        if not pending:
            break
        print(f"Retrying {len(pending)} scene(s) with the neural voice after a 20 s pause: {', '.join(p[0] for p in pending)}")
        time.sleep(20)
        left = []
        for sid, spoken, key, mp3, meta in pending:
            last = round_ == 1
            boundaries, engine = speak(spoken, cfg["voice"], cfg["rate"], mp3, fallback=last)
            if engine is None:
                left.append((sid, spoken, key, mp3, meta))
                continue
            boundaries = tighten(mp3, boundaries)
            meta.write_text(json.dumps({"key": key, "engine": engine, "boundaries": boundaries}))
            made[sid] = (boundaries, engine)
        pending = left

    # Pass 2 builds the timeline.
    scenes, engines, fell_back = [], set(), []
    for i, sc in enumerate(script["scenes"]):
        sid = f"s{i + 1:02}"
        tokens = sc["narration"].split()
        mp3 = aud / f"{sid}.mp3"
        boundaries, engine = made[sid]
        if engine == "say":
            fell_back.append(sid)
        engines.add(engine)
        dur = duration(mp3)
        words = align(tokens, pronounce, boundaries, dur)
        audio_frames = math.ceil(dur * FPS)
        scenes.append({
            **{k: v for k, v in sc.items() if k not in ("narration",)},
            "id": sid,
            "narration": sc["narration"],
            "audio": f"videos/{slug}/audio/{sid}.mp3",
            "audioFrames": audio_frames,
            # The last scene holds 1 s longer so the finished board stays on screen before the loop.
            "durationInFrames": max(60, LEAD + audio_frames + TAIL + (30 if i == len(script["scenes"]) - 1 else 0)),
            "words": words,
        })

    starts, acc = [], 0
    for sc in scenes:
        starts.append(acc)
        acc += sc["durationInFrames"] - TRANSITION
    total = starts[-1] + scenes[-1]["durationInFrames"]
    pages = caption_pages(scenes, starts)

    music = cfg.get("music")
    if music:
        mp = Path(music).expanduser()
        if mp.exists():
            dst = pub / f"music{mp.suffix}"
            shutil.copy(mp, dst)
            music = f"videos/{slug}/music{mp.suffix}"
        elif not (ROOT / "public" / music).exists():
            print(f"WARN music file {music} not found, rendering without music")
            music = None

    timeline = {
        "slug": slug,
        "title": script["title"],
        "topic": script["topic"],
        "handle": cfg["handle"],
        "coverNote": script.get("coverNote"),
        "fps": FPS,
        "lead": LEAD,
        "transition": TRANSITION,
        "totalFrames": total,
        "music": music,
        "musicVolume": cfg.get("musicVolume", 0.08),
        "scenes": scenes,
        "captions": pages,
    }
    (pub / "timeline.json").write_text(json.dumps(timeline, indent=1))
    (out_dir / f"{slug}.srt").write_text(srt(pages))
    print(f"OK {len(scenes)} scenes, {total / FPS:.1f} s, voice {cfg['voice']} via {', '.join(sorted(engines))}")
    print(f"OK length {total / FPS:.1f} s" + ("  WARN over 112 s: cut about %d words" % round((total / FPS - 110) * 2.9) if total / FPS > 112 else ""))
    if fell_back:
        print(f"WARN scenes {', '.join(fell_back)} used the offline macOS voice. Run build.sh again in a few minutes: only those scenes are regenerated")


if __name__ == "__main__":
    main()
