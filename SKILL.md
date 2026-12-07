---
name: whiteboard-explainer
description: Makes complete, ready-to-post vertical explainer videos (Instagram Reels, YouTube Shorts, TikTok) in a hand-drawn whiteboard style from a one-line request like "Create a video explaining Kubernetes". The finished MP4 has a researched script, neural voiceover narration, word-synced burned-in captions, cuts and drawings timed to the voice, sound effects, a cover image, an SRT file and a ready Instagram caption with hashtags. Use it whenever someone asks to create, make or generate a video, reel, short, explainer or animation that explains a concept, technology, system design topic, process or idea, even if they don't say "whiteboard" or name the skill, and when they want to redo or tweak one of these videos.
---

# Whiteboard explainer reels

One request in, one finished reel out. The person typically types only "Create a video explaining X". Do not ask them follow-up questions: pick the angle, write the script, build and check the video, and hand over the files. They will tell you if they want changes.

Every video uses the same look so a channel feels consistent: a dotted whiteboard, Bricolage Grotesque for titles, Kalam handwriting for notes, marker blue for the one thing to look at, red pen for problems, a yellow highlighter for the key phrase, sticky notes for facts worth remembering, and hand-drawn icons (servers, phones, containers, people) for every thing the reel talks about. The engine already implements all of this. Your job is the content: a clear explanation, told in 11 to 14 short scenes, each drawn with the right scene type.

## What gets delivered

In `./reels/<slug>/` (relative to the folder the chat is working in):

| File | What it is |
|---|---|
| `<slug>.mp4` | 1080x1920, 30 fps, H.264, narration + captions + sound effects, loudness normalised to -14 LUFS for Instagram |
| `cover.png` | Cover image for the reel and the profile grid |
| `<slug>.srt` | Captions as a separate file, for platforms that want them uploaded |
| `post.md` | Instagram caption, hashtags and the full narration script |
| `storyboard.jpg` | One frame per scene, for a quick look |
| `motion.jpg` | The animated scenes at three moments each, to check the movement |
| `script.json` | The script the video was built from, for edits and re-renders |

## Workflow

The skill folder is the base directory shown when this skill loads; call it `SKILL_DIR` below. The workspace (installed engine, voices, renders) is `~/whiteboard-studio`, shared across chats so packages install only once.

### 1. Set up (every time, it is quick after the first run)

```bash
bash "$SKILL_DIR/scripts/setup.sh"
```

It syncs the engine, installs packages if needed and prints the config (handle, voice). First run takes about a minute. If it reports a missing tool (Node 20+, Python 3, ffmpeg), tell the person the exact install command it printed and stop.

### 2. Plan the explanation

Read `references/writing.md` before writing anything. The bar is teaching quality: a beginner who has never heard the word should understand it by the end, and should know where it's used in real life. Plan these on paper (in your head is fine) before writing JSON:

1. **The viewer.** Default: a college student or junior developer who knows what an app, a server and a database are, and nothing more.
2. **The one idea** they should be able to explain after watching, as one sentence.
3. **The hook.** One of the patterns in writing.md (interview trap, everyday mystery, bug story, scale question, surprising number, everyone-knows-then-a-twist). Stakes, not a definition.
4. **The scenario.** One concrete situation with names and numbers that the whole reel follows and returns to at the end.
5. **The glossary.** Every term a beginner might not know, with the plain words you will use to explain it. This becomes the script's `terms` list. Keep it to six or fewer; drop terms the core idea doesn't need.
6. **The analogy.** One everyday comparison, mapped precisely: two or three pairs (the everyday thing and the tech thing it stands for), so it can be drawn as an `analogy` scene.
7. **The catch and the trade-off.** The naive fix that falls short, the common wrong answer, or the interviewer's follow-up question. Also decide the trade-off: what the idea costs, or when you wouldn't use it. It goes in the takeaway.
8. **Where it's used.** Two to four real products and what each uses the idea for, with a true, specific fact.
9. **The beats.** 11 to 14 scenes following the arc in writing.md, about 250 to 320 words, so the reel lands at 85 to 110 seconds. Choose each scene's type from `references/scenes.md` (nineteen types). Animate the mechanism with `traffic`, `bucket` and `meter`, walk an algorithm through its data with `array`, draw anything on a circle with `ring`, compare amounts with `bars`; show the scenario with `screen`; draw the analogy with `analogy`; show applications with `uses`.
10. **The pictures.** Every scene draws real things, not only words. For each thing the reel talks about (a server, a user, an image, a message), pick an icon from the set in `references/scenes.md` and use the same icon every time it appears. Look at `references/icons.jpg` once to see what they look like. Use `code` at most once.

Get facts right. Check every number, date and product claim with web search when it is available. If you can't verify a detail, say it more generally rather than guess. A wrong fact in an explainer costs more trust than a vague one.

### 3. Write the script

Create `~/whiteboard-studio/videos/<slug>/script.json`. The slug is short, lowercase, with dashes (`kubernetes`, `cap-theorem`). If `videos/<slug>/` already exists, it is an earlier video on the same topic: reuse it only when the person asks to redo or tweak that video, otherwise pick a new slug (`kubernetes-2`) so nothing gets overwritten. The format is in `references/scenes.md`, and `examples/rate-limiting.json` in this skill is a complete, working example that mixes the animated types with the static ones. Read it once before writing your first script.

The narration is what the voice says and what the captions show. Each element on screen can name a `cue` word from that scene's narration; the element is drawn the moment the voice says that word. This is what makes the video feel edited rather than a slideshow, so give every important element a cue.

To check the script on its own while writing it (takes a second, makes no audio), pass the full path of the script file:

```bash
node ~/whiteboard-studio/tools/validate.mjs ~/whiteboard-studio/videos/<slug>/script.json
```

### 4. Build and check the storyboard

```bash
bash ~/whiteboard-studio/tools/build.sh <slug>
```

It takes 2 to 5 minutes, so run it with a long command timeout (or in the background). It validates the script, generates narration (edge-tts neural voice, with word timings, pauses trimmed), and renders one fully drawn frame per scene into `~/whiteboard-studio/out/<slug>/preview/contact.jpg`. When the script has animated scenes it also writes `motion.jpg`: each animated scene at 30, 55 and 80% of its length, one row per scene. It prints the measured length (`OK length 108.4 s`) and warns above 112 s with how many words to cut; fix that before rendering.

- If validation prints `ERROR` lines, fix the script and run it again. The limits are not arbitrary: each one is the space that scene's layout actually has, so a script that passes renders without overflow.
- Treat validation `WARN` lines as things to fix, not notes. They flag long scenes, a long hook, a missing glossary, a glossary term the narration never says, a scene with no picture (no icons), more than one `code` scene, and a reel with no animated scene, no `screen` or no `uses`.
- Then open `contact.jpg` and `motion.jpg` with the Read tool and check them against the list in "Reviewing the storyboard" below. Fix and rebuild until it is clean. Re-running is cheap: unchanged scenes reuse their audio, so a rebuild after small edits takes about 20 seconds (most of the first build is generating the voice). Do as many review passes as the storyboard needs.

### 5. Render

```bash
bash ~/whiteboard-studio/tools/render.sh <slug> "$PWD/reels/<slug>"
```

About one minute of rendering per minute of video. The last line reports the size, duration and audio codec; if it says `ERROR`, read the message and fix that before reporting success.

### 6. Spot-check and hand over

Pull two frames from the middle of the final MP4 (for example at 25% and 60% of the duration) with ffmpeg and look at them: captions should be visible and the drawing should match what the caption says. Then reply with:

- where the files are (link the MP4 and cover),
- the length, the number of scenes and the voice used,
- the hook line, so they know how it opens,
- the running scenario, the analogy and the real-world uses it covers, in one line each,
- one line on how to change things: "say if you want a different angle, voice or handle".

If the handle in the config is still `@yourhandle`, mention once that they can set their own handle in `~/whiteboard-studio/config.json`.

## Reviewing the storyboard

Look at every scene in `contact.jpg` for:

1. Text running off the frame, overlapping other text, or a box with its label spilling out.
2. A title that wraps to three lines (keep titles under about 26 characters).
3. A scene that looks empty or lopsided. Usually it needs one more element, or a different scene type.
4. Labels that repeat the narration word for word. Labels are 1 to 4 words; the voice carries the sentence.
5. Two scenes in a row with the same type. Vary the visuals so every cut shows something new.
6. Red used for something that is not a problem, or blue spread over many things. Blue marks the one thing to look at.
7. A scene that is mostly words. Each scene should be readable from its pictures alone: icons on the nodes, the analogy drawn, the recap in icons. Check that each icon fits the thing it stands for (a Docker image is a `file` or `layers`, not a `photo`) and that the same thing keeps the same icon across scenes.
8. Teaching: read the narration again as a beginner. Every term in `terms` is explained in plain words at or before its first use; the scenario from the start comes back near the end; the `uses` scene names real products with true facts. Check the `define` sentence hardest: "Kafka is a distributed log" or "an orchestrator" smuggles in a word the beginner doesn't have, so explain that word there or say it plainly. The takeaway names the trade-off or when not to use it.
9. In `motion.jpg`: orbs should be visibly moving between the three frames, and a `burst` should show its effect (red orbs, an empty bucket) by the 80% frame. If the burst has not hit yet, the burst cue word comes too late in the narration; move it earlier.

Frames are taken just before each cut. Sometimes the last caption words of a scene are still on screen there, as a line of bold text with a yellow highlight under the board. That is the caption, not a stray element.

## Configuration

`~/whiteboard-studio/config.json` holds the defaults every video uses:

```json
{
  "handle": "@yourhandle",
  "voice": "en-US-AndrewMultilingualNeural",
  "rate": "+12%",
  "music": null,
  "musicVolume": 0.08,
  "pronounce": {}
}
```

- `voice`: any edge-tts voice. Good choices: `en-US-AndrewMultilingualNeural` (warm male, default), `en-US-AvaMultilingualNeural` (female), `en-IN-PrabhatNeural` and `en-IN-NeerjaNeural` (Indian English), `en-GB-RyanNeural`. A script can override it with a top-level `"voice"`.
- `music`: path to an audio file the person owns (mp3/wav). It loops under the voice at `musicVolume`. Leave it null unless they give you a track; never download music.
- `pronounce`: words the voice says wrong, mapped to how to say them, for example `{"kubectl": "cube control", "etcd": "et-see-dee", "nginx": "engine x"}`. Captions still show the written word. A script can add its own `"pronounce"` too.

Change the config only when the person asks (for example "use a female voice from now on", "my handle is @x").

## When something fails

- `edge-tts` errors: each scene gets 5 tries; a scene that still fails is set aside and tried twice more after the others, 20 seconds apart. Only then does it fall back to the offline macOS voice, and the build prints `WARN scenes s07, ... used the offline macOS voice`. Run build.sh again a few minutes later: it regenerates only those scenes (no files to delete). Never run two builds at the same time: edge-tts then fails far more often. If the voice is still unavailable, tell the person and offer to re-run later.
- Render errors mentioning a scene type or a field: the script got past validation with a shape the engine does not expect. Compare that scene with `examples/rate-limiting.json`.
- Validation warnings (WARN) don't stop the build, but read them: a cue said out of order or a long script makes a worse video. Fix them unless there is a reason not to.
- Fonts download from Google Fonts during rendering and the voice needs the internet, so a network outage stops the build. Say so plainly.
- Remotion is free for individuals and companies of up to three people; larger companies need a Remotion license. Mention it only if the person says they are making videos for a company.

## Changing the look

Do not edit the engine to fix one video. Every video should look like it came from the same channel, and the scene types are tuned so their text fits. If an idea does not fit any scene type, re-express it with the closest one (most "architecture" ideas are a `flow` or a `cluster`). If no icon fits a thing, use the closest generic one (`box`, `server`, `file`) rather than leaving it out. If the person asks for a design change to the whole style, read `references/style.md` first, edit the files in `$SKILL_DIR/engine/src`, run `setup.sh` to sync, and rebuild the example to check nothing broke.
