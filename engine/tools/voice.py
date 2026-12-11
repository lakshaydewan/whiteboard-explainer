#!/usr/bin/env python3
"""Narration and timing for one video.

Reads videos/<slug>/script.json, speaks every scene with a neural voice
(edge-tts, word timestamps included), and writes public/videos/<slug>/timeline.json:
scene durations, per-word timings for cuts, caption pages and an SRT file.

Unchanged scenes reuse their cached audio, so re-running after a small edit is fast.
If edge-tts is unreachable it falls back to the macOS `say` voice with estimated timings.

Usage: .venv/bin/python tools/voice.py <slug>
"""
import array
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


# Supplied narration: a finished voiceover file (for example from ElevenLabs, or the person's own
# recording) instead of edge-tts. Word timings come from speech-to-text, then the file is cut into
# one clip per scene. The narration in script.json must be the words actually spoken, in order,
# one written token per spoken word; it may be in a different script from the audio (Roman Hinglish
# captions over Hindi audio), because matching uses consonant skeletons.
DEVA = dict(zip("कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ",
                ["k", "k", "g", "g", "n", "C", "C", "j", "j", "n", "t", "t", "d", "d", "n", "t", "t", "d", "d", "n",
                 "p", "f", "b", "b", "m", "y", "r", "l", "v", "s", "s", "s", "h", "l"]))
DEVA.update({"ं": "n", "ँ": "n", "ः": "h", "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9"})


def skeleton(tok):
    """Consonant outline of a word, the same for "sawaal" and "सवाल" (s-v-l)."""
    s = "".join(DEVA.get(ch, ch) for ch in tok.lower())
    for a, b in (("ch", "C"), ("sh", "s"), ("ph", "f"), ("kh", "k"), ("gh", "g"), ("th", "t"), ("dh", "d"),
                 ("bh", "b"), ("jh", "j"), ("ck", "k"), ("c", "k"), ("C", "c"), ("w", "v"), ("z", "j"), ("q", "k"), ("x", "ks")):
        s = s.replace(a, b)
    s = re.sub(r"[^a-z0-9]", "", s)
    core = re.sub(r"[aeiou]", "", s) or s
    return re.sub(r"(.)\1+", r"\1", core)


def transcribe(src, cache):
    """Word timings for the supplied file, from ElevenLabs speech-to-text. Cached by file content."""
    digest = hashlib.sha1(Path(src).read_bytes()).hexdigest()[:16]
    if cache.exists():
        c = json.loads(cache.read_text())
        if c.get("key") == digest:
            return c["words"]
    keyf = Path.home() / ".elevenlabs_key"
    import os
    key = os.environ.get("ELEVENLABS_API_KEY") or (keyf.read_text().strip() if keyf.exists() else None)
    if not key:
        die("a supplied audio file needs word timings: put an ElevenLabs API key in ~/.elevenlabs_key (speech-to-text permission)")
    print("transcribing the supplied audio for word timings...")
    out = subprocess.run(
        ["curl", "-s", "-f", "https://api.elevenlabs.io/v1/speech-to-text", "-H", f"xi-api-key: {key}",
         "-F", f"file=@{src}", "--form-string", "model_id=scribe_v1", "--form-string", "timestamps_granularity=word"],
        capture_output=True, text=True,
    )
    if out.returncode != 0:
        die(f"speech-to-text failed (curl exit {out.returncode}). Check the key has the speech_to_text permission")
    words = [{"t": w["text"], "s": w["start"], "e": w["end"]} for w in json.loads(out.stdout)["words"] if w.get("type") == "word"]
    cache.write_text(json.dumps({"key": digest, "words": words}))
    return words


def supplied_scenes(script, src, aud):
    """Cuts the supplied file into one clip per scene. Returns {sid: (boundaries, "supplied")}."""
    heard = transcribe(src, aud / "supplied-words.json")
    toks, owner = [], []
    for i, sc in enumerate(script["scenes"]):
        for t in sc["narration"].split():
            toks.append(t)
            owner.append(i)
    sm = difflib.SequenceMatcher(a=[skeleton(t) for t in toks], b=[skeleton(w["t"]) for w in heard], autojunk=False)
    times = [None] * len(toks)
    for a, b, size in sm.get_matching_blocks():
        for k in range(size):
            times[a + k] = (heard[b + k]["s"], heard[b + k]["e"])
    matched = sum(1 for t in times if t)
    print(f"matched {matched} of {len(toks)} narration words to the audio")
    if matched < 0.6 * len(toks):
        die("under 60% of the narration matches the audio. Make each scene's narration the words actually spoken, in order")
    known = [i for i, t in enumerate(times) if t]
    end_all = heard[-1]["e"]
    for i in range(len(times)):  # unmatched words: spread between their matched neighbours
        if times[i]:
            continue
        lo = max([k for k in known if k < i], default=None)
        hi = min([k for k in known if k > i], default=None)
        t0 = times[lo][1] if lo is not None else 0.0
        t1 = times[hi][0] if hi is not None else end_all
        n0, n1 = (lo if lo is not None else -1), (hi if hi is not None else len(times))
        f0, f1 = (i - n0) / (n1 - n0), (i - n0 + 0.9) / (n1 - n0)
        times[i] = (t0 + (t1 - t0) * f0, t0 + (t1 - t0) * f1)
    # Speech-to-text timings run a few tens of ms late on fast, tightly packed speech. A cut placed
    # from them alone can land on the next word's first sound, which then plays twice: at the end of
    # one scene and again at the start of the next ("aa... aage"). So cut at the quietest 10 ms in
    # the gap between the two words, measured on the audio itself, and fade both sides briefly.
    pcm = array.array("h", subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                                          capture_output=True, check=True).stdout)

    def quietest(t0, t1):
        win = 160  # 10 ms at 16 kHz
        lo, hi = max(0, int(t0 * 16000)), min(len(pcm) - win, int(t1 * 16000))
        best, at = None, (t0 + t1) / 2
        for k in range(lo, max(lo + 1, hi), 40):
            e = sum(v * v for v in pcm[k:k + win:4])
            if best is None or e < best:
                best, at = e, (k + win / 2) / 16000
        return at

    made, prev_cut = {}, 0.0
    nsc = len(script["scenes"])
    for i in range(nsc):
        idx = [k for k in range(len(toks)) if owner[k] == i]
        first, last = times[idx[0]][0], times[idx[-1]][1]
        nxt = times[idx[-1] + 1][0] if idx[-1] + 1 < len(toks) else end_all + 1
        a = max(prev_cut, first - HEAD) if i == 0 else prev_cut
        # Search from a little before the last word's end to a little after the next word's start,
        # since either timing can be off.
        b = quietest(last - 0.06, max(last + 0.02, nxt + 0.06)) if i < nsc - 1 else last + END
        prev_cut = b
        sid = f"s{i + 1:02}"
        cut = (f"atrim=start={a:.3f}:end={b:.3f},asetpts=PTS-STARTPTS,"
               f"afade=t=in:d=0.012,afade=t=out:st={max(0.0, b - a - 0.02):.3f}:d=0.02")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", cut,
                        "-ar", "44100", "-b:a", "160k", str(aud / f"{sid}.mp3")], check=True)
        made[sid] = ([{"t": toks[k], "s": round(times[k][0] - a, 3), "e": round(times[k][1] - a, 3)} for k in idx], "supplied")
    return made


def build_clip(sc, total_s, src_dir, dst):
    """Cuts a clip scene's video with ffmpeg: its `edit` steps in order, then the last frame held
    to the scene length. Steps: {"play": [a, b]} plays seconds a to b with sound; {"rewind": [a, b],
    "over": s} plays from a back to b (a > b) in s seconds, silent; {"freeze": t, "for": s} holds the
    frame at t for s seconds, silent. `crop`: [top, bottom] as fractions of the height to keep
    (for example [0, 0.5] keeps the top half of a split-screen reel). `fit`: "cover" fills the
    frame, "blur" shows the whole crop over a blurred copy."""
    src = Path(sc["clip"]).expanduser()
    if not src.is_absolute():
        src = (src_dir / src).resolve()
    if not src.exists():
        die(f"clip {src} not found")
    parts, labels = [], []
    for k, st in enumerate(sc.get("edit") or [{"play": [0, total_s]}]):
        if "play" in st:
            a, b = st["play"]
            parts.append(f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS,fps={FPS}[v{k}];[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=stereo[a{k}]")
            d = b - a
        elif "rewind" in st:
            a, b = st["rewind"]
            over = st.get("over", (a - b) / 3)
            parts.append(f"[0:v]trim={b}:{a},setpts=PTS-STARTPTS,reverse,setpts=PTS*{over / (a - b):.4f},fps={FPS}[v{k}]")
            d = over
            parts.append(f"anullsrc=r=44100:cl=stereo,atrim=0:{d:.3f}[a{k}]")
        elif "freeze" in st:
            t, d = st["freeze"], st.get("for", 1)
            parts.append(f"[0:v]trim=start={t}:duration=0.05,setpts=PTS-STARTPTS,fps={FPS},trim=end_frame=1,tpad=stop_mode=clone:stop_duration={d}[v{k}]")
            parts.append(f"anullsrc=r=44100:cl=stereo,atrim=0:{d}[a{k}]")
        else:
            die(f"clip edit step {st} needs play, rewind or freeze")
        labels.append(f"[v{k}][a{k}]")
    top, bot = sc.get("crop", [0, 1])
    crop = f"crop=iw:ih*{bot - top}:0:ih*{top}"
    if sc.get("fit") == "blur":
        look = (f"{crop},split[f][b];[b]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=30,eq=brightness=-0.15[bg];"
                f"[f]scale=1080:-2[fg];[bg][fg]overlay=0:(H-h)/2")
    else:
        look = f"{crop},scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"
    graph = ";".join(parts) + f";{''.join(labels)}concat=n={len(labels)}:v=1:a=1[cv][ca];" \
        f"[cv]{look},tpad=stop_mode=clone:stop_duration=60,trim=0:{total_s:.3f},setsar=1[ov];[ca]apad,atrim=0:{total_s:.3f}[oa]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-filter_complex", graph, "-map", "[ov]", "-map", "[oa]",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", str(dst)], check=True)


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
        lead = sc.get("lead", LEAD)
        for w in sc["words"]:
            display = re.sub(r"[,.;:]+$", "", w["t"]).strip('"')
            if not display:
                continue
            item = {"t": display, "s": start + lead + round(w["s"] * FPS), "e": start + lead + round(w["e"] * FPS), "dark": sc["type"] == "clip"}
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
        page = {"s": p[0]["s"], "e": max(end, p[0]["s"] + 6), "words": [{k: v for k, v in w.items() if k != "dark"} for w in p]}
        if p[0].get("dark"):
            page["dark"] = True
        out.append(page)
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
    supplied = script.get("audio")
    if supplied:
        src = Path(supplied).expanduser()
        if not src.is_absolute():
            src = (ROOT / "videos" / slug / src).resolve()
        if not src.exists():
            die(f"audio file {src} not found")
        made = supplied_scenes(script, src, aud)
        cfg["voice"] = f"supplied audio ({src.name})"
    for i, sc in enumerate(script["scenes"] if not supplied else []):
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
        lead = LEAD + (round(sc.get("preroll", 0) * FPS) if sc["type"] == "clip" else 0)
        extra = round(sc.get("hold", 0) * FPS) if sc["type"] == "clip" else 0
        clip_fields = {}
        if sc["type"] == "clip":
            clip_fields["lead"] = lead
        scenes.append({
            **{k: v for k, v in sc.items() if k not in ("narration",)},
            "id": sid,
            "narration": sc["narration"],
            "audio": f"videos/{slug}/audio/{sid}.mp3",
            "audioFrames": audio_frames,
            # The last scene holds 1 s longer so the finished board stays on screen before the loop.
            "durationInFrames": max(60, lead + audio_frames + TAIL + extra + (30 if i == len(script["scenes"]) - 1 else 0)),
            "words": words,
            **clip_fields,
        })
        if sc.get("logo"):
            # A company logo the person supplied (hook scene): copied next to the audio so the render can load it.
            lp = Path(sc["logo"]).expanduser()
            if not lp.is_absolute():
                lp = (ROOT / "videos" / slug / lp).resolve()
            dst = pub / f"logo-{sid}{lp.suffix.lower()}"
            shutil.copyfile(lp, dst)
            scenes[-1]["logoFile"] = f"videos/{slug}/{dst.name}"
        if sc["type"] == "clip":
            cf = pub / f"clip-{sid}.mp4"
            build_clip(sc, scenes[-1]["durationInFrames"] / FPS, ROOT / "videos" / slug, cf)
            scenes[-1]["clipFile"] = f"videos/{slug}/clip-{sid}.mp4"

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
    slow = [f"{sc['id']} ({sc['durationInFrames'] / FPS:.1f} s)" for sc in scenes if sc["type"] != "clip" and sc["durationInFrames"] / FPS > 7]
    if slow:
        print(f"WARN scenes over 7 s hold one picture too long and lose viewers: {', '.join(slow)}. Split each into two scenes")
    print(f"OK length {total / FPS:.1f} s" + (("  WARN over 85 s: cut whole sentences from the audio (tools/audio.py lines, then cut)" if total / FPS > 85 else "") if script.get("audio") else ("  WARN over 112 s: cut about %d words" % round((total / FPS - 110) * 2.9) if total / FPS > 112 else "")))
    if fell_back:
        print(f"WARN scenes {', '.join(fell_back)} used the offline macOS voice. Run build.sh again in a few minutes: only those scenes are regenerated")


if __name__ == "__main__":
    main()
