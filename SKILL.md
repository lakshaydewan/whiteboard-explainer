---
name: whiteboard-explainer
description: Makes ready-to-post vertical reels (Instagram Reels, YouTube Shorts) that teach system design and CS interview questions in Hinglish, in a dark orb-and-dot motion style: glowing dot spheres and dotted diagrams that keep moving and change in place instead of cutting. It works in three phases and stops twice for the person: it suggests hooks (a roast line with the company, the package and the interview question, optionally over a borrowed viral clip) and waits for a pick; it writes the ElevenLabs transcript with emotion tags and waits for the person's audio; then it builds the video on a living dot diagram timed to that voice, renders an under-10 MB upload copy and, only when asked, posts. Use it whenever someone asks to create, make or post a video, reel, short or explainer about a technical concept or interview question, asks for hooks or a transcript for one, or wants to redo or tweak one of these videos, even if they don't name the skill.
---

# Orb and dot interview reels

The channel (@techs0lved) teaches one interview question per reel. What the numbers taught us, and what this skill now does by default:

| Reel | Format | Views |
|---|---|---|
| 1, 2 | English edge-tts voice, topic hook, about 110 s | 34, 68 |
| 3 | Hinglish ElevenLabs voice, "Swiggy, 43 lakh, SDE-2, one question" hook, 80 s | 1,329 |
| 4, 5 | Borrowed viral clip + roast hook + Hinglish lesson, 68 and 79 s | posted 2026-12-10, record results |

The hook and the pacing decide whether anyone stays; teaching quality only matters after that. Follow the three phases below in order. Phases 1 and 2 each end with a stop where the person decides; never skip past one, even when the request sounds like "just make the video".

The look stays the same in every video, and the engine implements all of it: a dark screen of light dots. Glowing dot spheres, server racks and crowds drawn as dots, dotted curved links with blue packets flying along them, Inter titles, big numbers and hero words as an LED dot matrix with a blue shimmer, blue for the one thing to look at, and a dim grey thing with a white x for a problem. The person picked this look on 2026-12-11 because the white whiteboard reels were losing watch time. The rule that keeps it watchable is **motion instead of cuts**: tell the mechanism as one run of `stage` scenes, where the diagram stays on screen and changes (nodes arrive, packets flow, a server dies, the camera leans in) while only the title and captions change. Other scene types sit between runs and blur-dissolve in and out.

## Files

Each video gets a channel folder the person keeps, `<channel>/<NN>-<slug>/` (for example `~/Desktop/ed-videos/channel/05-clock-drift/`). By the end it holds:

| File | What it is |
|---|---|
| `transcript-elevenlabs.txt` | The transcript with emotion tags, for the person to paste into ElevenLabs |
| `hook-clip.mp4` | The borrowed viral clip, as the person downloaded it |
| `audio/original.mp3`, `audio/fast-1.2.mp3` | Their ElevenLabs audio, and the trimmed, sped-up copy the video uses |
| `<slug>.mp4` | 1080x1920, 30 fps, H.264, loudness -14 LUFS |
| `<slug>-ig.mp4` | The same video under 10 MB, for uploading through the browser |
| `cover.png`, `<slug>.srt`, `post.md`, `storyboard.jpg`, `motion.jpg`, `script.json` | Cover, captions, Instagram caption, storyboard, motion check, script |

The engine workspace is `~/whiteboard-studio`. `SKILL_DIR` below is this skill's folder.

## Workflow

Three phases, with two stops where the person decides. At a stop, end your turn and wait for their reply. Don't start the next phase early, and don't fill the wait with a stand-in: no edge-tts voice in place of their audio, no draft video "to show the idea".

| Phase | You do | Then stop and wait for |
|---|---|---|
| 1. Hooks | suggest 3 to 5 hooks | the person to pick one, or change one |
| 2. Transcript | write the ElevenLabs transcript and a short scene plan | the person's ElevenLabs MP3, and the clip file if the hook uses one |
| 3. Video | prepare the audio, write the script, build, review, render, verify | nothing: run to the end and send the video |

Posting comes after, and only when the person asks for it.

### Phase 1: suggest hooks, then stop

1. Set up:

```bash
bash "$SKILL_DIR/scripts/setup.sh"
```

It syncs the engine into the workspace. If it reports a missing tool, give the person the install command it printed and stop. Speech-to-text needs an ElevenLabs key in `~/.elevenlabs_key` (speech-to-text permission). Never print or repeat the key.

2. Read `references/writing.md`, section "The format: Hinglish interview reels", especially "The first line has everything" and "Facts".
3. Write 3 to 5 hooks. If the person named a topic, every hook is about it. If not, spread the hooks over 3 to 5 interview topics the channel hasn't covered yet (look in the channel folder). For each hook give:
   - the opening line as it will be spoken: Hinglish, with the roast, the company and package, the interview question with a number, and the concept name
   - the topic and the one scenario the reel follows, in a line
   - how it opens: on a borrowed viral clip (link, views or likes, what happens in its first 5 s, and how the line refers to it; `references/hook-stealing.md` sections 1 and 5), or straight on the diagram. Research clips in Claude in Chrome when it is connected; if it isn't, describe the kind of clip to look for.
   - any package or "this company asks this" claim you could not verify
4. Say which hook you would pick, in one sentence.
5. **Stop.** End your turn and wait for the pick. If the person changes a hook, rewrite it and show it again. Write no transcript and no script before they pick.

### Phase 2: write the transcript, then stop

1. Write the full transcript from the picked hook: about 190 words, energetic, with emotion tags and Devanagari for Hindi words (`references/writing.md`). Fact-check the package and the "this company asks this" claim, and say which claims you couldn't verify.
2. Create the channel folder, save the transcript as `transcript-elevenlabs.txt`, and paste it in a code block.
3. Under it, show the plan in short so the person can change it while they record: the scenes, one line each (mark which ones are the stage run), and, if the hook uses a clip, the clip timeline from `references/hook-stealing.md` section 4 (how long it plays alone, where the voice comes in, what happens to its sound, the stamps, the turn, the callbacks). The person has reshaped this before ("let the clip play 3 to 5 s first", "the helicopter clip is about the sound, don't mute it").
4. Say exactly what you need back: the ElevenLabs MP3, the downloaded clip file if the hook uses one, and the company's logo image (PNG, SVG or WebP) if the hook names a company. The hook scene shows it above the big number (`logo`). The person downloads clips; you don't (`references/hook-stealing.md` section 2).
5. **Stop.** End your turn and wait for the audio. When the person dislikes one line, change only that line, resend the whole transcript, and stop again.

### Phase 3: make the video

This starts when the MP3 arrives. From here, run to the end without asking; put your decisions in the final message instead.

#### Prepare the audio

```bash
cd ~/whiteboard-studio
.venv/bin/python tools/audio.py prep <their.mp3> <folder>/audio/fast-1.2.mp3
.venv/bin/python tools/audio.py lines <folder>/audio/fast-1.2.mp3
```

Copy their file to `audio/original.mp3` first. `prep` trims pauses and speeds the voice to 1.2x. Aim for 55 to 75 s of voice. If it is longer, cut whole sentences from the original yourself with `audio.py cut` (spans from `lines` run on the original), in the order `writing.md` gives (a line that repeats the hook, then a definition the example already showed, then side points), then `prep` again. Don't stop to ask; list what you cut in your final message. If the person later says the audio is too long, the same fix applies: trim pauses, speed up, then cut sentences, and send them the results to pick from (for example 1.2x and 1.3x).

If the hook uses a clip, copy the file they gave you to `hook-clip.mp4` and analyse it (`references/hook-stealing.md`, section 3):

```bash
.venv/bin/python tools/audio.py clip <folder>/hook-clip.mp4
```

#### Write script.json

Create `~/whiteboard-studio/videos/<slug>/script.json` (format in `references/scenes.md`; the clip scene is documented there). For this format:

- Top-level `"audio"`: the absolute path of `fast-1.2.mp3`.
- With a clip hook, scene 1 is the `clip` with `preroll` 3 to 6 s, following the clip timeline from phase 2. Without a clip, scene 1 is a `stage` or `screen` scene that shows the hook's question.
- Follow the scene plan you showed in phase 2, with any changes the person asked for.
- 13 to 16 scenes, one or two spoken sentences each, so every scene is 3 to 6 s. Each scene's narration is the Roman Hinglish of exactly what is said in that stretch, taken from `audio.py lines`, in order.
- The mechanism is one run of 3 to 6 `stage` scenes (`references/scenes.md`, stage). Write the whole run at once: the same node ids carried forward, one visible change per scene (the failure, the fix arriving, the fix working, the next failure).
- The arc: the hook (on the clip, if there is one), the scenario (`screen`), the stage run (the setup, the failure, the fix, the fix under stress), a mid-lesson clip callback if the clip's mechanic fits, the interviewer's next attack (`screen` or a second short stage run), the better fix (`compare`, or the stage run continuing), where the viewer has seen it (`screen` phone or `uses`), `takeaway` with a recap row, then the ending `clip` callback when the hook used a clip. Outside a stage run, don't repeat a type back to back.
- Stamps (`pops`) on the spoken numbers; cue every board element on the word that names it.

```bash
node ~/whiteboard-studio/tools/validate.mjs ~/whiteboard-studio/videos/<slug>/script.json
```

#### Build and review the storyboard

```bash
bash ~/whiteboard-studio/tools/build.sh <slug>
```

It transcribes the supplied audio once, matches the narration (it prints `matched N of M`; below 60% it stops), cuts the audio and the clip per scene, and writes `out/<slug>/preview/contact.jpg` and `motion.jpg`. Fix every `ERROR` and `WARN`, including `WARN scenes over 7 s`. Open both images and check them against "Reviewing the storyboard" below. Rebuild until clean. Don't run two builds at once.

#### Render and verify

```bash
bash ~/whiteboard-studio/tools/render.sh <slug> <channel folder>
```

It writes the video, the under-10 MB `-ig.mp4` copy, the cover, captions and `post.md`. Then verify, don't assume:

- Grab frames at the lead-in, the turn, one mid-lesson scene and the ending, and look at them.
- Transcribe the first 12 s of the render (ElevenLabs speech-to-text) and check the voice starts after the lead-in and the clip's sound is where the plan put it.

Send the person the MP4. Say what you checked and what you didn't (for example: "checked frames and the audio cut, didn't watch end to end"), and anything that differs from the phase 2 plan (sentences cut, scenes merged or split).

### Post (only when the person says so)

Posting is public; do it only on the person's explicit go-ahead for those videos. In their signed-in Instagram (Claude in Chrome):

1. Create, then Post. Find the dialog's file input with `find` and upload `<slug>-ig.mp4` with `file_upload`. When several file inputs exist, pick the newest one (the highest ref); another one changes the profile photo.
2. The crop opens square: open the crop menu (bottom left) and pick **Original**. Next.
3. Cover photo: upload `cover.png` to the cover's file input. Next.
4. Caption: the post caption, then two `shift+Enter`, then the hashtags. **Never press Escape** in this dialog: it opens "Discard post?". If it appears, click Cancel.
5. Leave the AI label off (the dot diagrams aren't a realistic photo or video); mention once that the voice is AI if they want to disclose it.
6. Share, wait until "Your reel has been shared" (30 to 60 s), click Done.

Add the views to the table at the top of this file when the person reports them.

## Reviewing the storyboard

In `contact.jpg`, every scene:

1. Text off the frame, overlapping, or a label spilling out. Numbers like 1,000,000 overflow `bars`: use `unit: "k"` (1000k vs 10k). A `meter` limit far below the value puts its label off the left edge: drop the limit.
2. `compare` side titles over about 10 characters wrap into the points ("Mumbai server" broke; "Mumbai" fits).
3. Stamps on a clip covering each other or the captions: give the earlier one `until`, or move one.
4. A title on three lines (keep under about 26 characters).
5. Two scenes in a row with the same type.
6. A scene that is mostly words; every scene draws icons.
7. A dim node with an x badge (or a `bad` tone) on something that isn't a problem; blue on more than one thing.
8. The narration says one thing and the picture another.
9. In `motion.jpg`, packets move and a `burst` shows by the 80% frame. Across a stage run, the nodes that should stay are in the same place from scene to scene (same id, same kind), and each scene shows its change by the last frame.
10. A stage label or chip touching another node.
11. A stage scene whose first seconds are empty because every node waits for a late cue: cue the first node in the first sentence, or leave it uncued.

The last caption words of a scene sometimes show at the bottom of its frame; that is the caption, not a stray element.

## Configuration

`~/whiteboard-studio/config.json`: `handle` (@techs0lved), `voice` and `rate` (edge-tts, used only for English reels without supplied audio), `music` (a track the person owns; never download music), `pronounce` (edge-tts only).

English reels without a supplied voice still work: leave out `"audio"`, write 250 to 320 English words over 11 to 14 scenes, and follow the English sections of `writing.md`. Do this only when the person asks for English with the built-in voice. Phase 1 still applies. In phase 2, show the narration and the scene plan and wait for the go-ahead instead of audio.

## When something fails

- `matched N of M` below 60%: the narration doesn't follow the audio. Rewrite each scene's narration from `audio.py lines`, word for word.
- Speech-to-text fails: the key lacks the speech_to_text permission or is missing. Tell the person; don't print the key.
- A clip error from ffmpeg: check the `edit` times are inside the clip's length (`audio.py clip` prints it) and that `rewind` goes from a later to an earlier time.
- The browser refuses an upload over 10 MB: use `<slug>-ig.mp4`.
- Downloading reels from the browser is refused: ask the person for the files.
- Render errors naming a scene field: compare the scene with `references/scenes.md`, `examples/load-balancer.json` (stage runs) and `examples/rate-limiting.json`.

## Changing the engine

The skill is the product; reels are its test runs. When a reel needs something the engine can't do, add it to the engine in `$SKILL_DIR/engine` (and document it in `references/`), run `setup.sh`, and check it on the next reel, rather than patching one video by hand. Keep the look consistent across the channel.
