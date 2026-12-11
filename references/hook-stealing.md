# Hook stealing: a viral clip up front, our lesson after it

A reel opens on a few seconds of a clip that already went viral for its own reasons (a satisfying physics sim, a car crash in a game, a meme sound), then a roast line turns it into an interview lesson. The clip stops the scroll; the line makes the viewer feel called out; the dot diagrams teach.

Measured on @techs0lved: plain English whiteboard reels got 34 and 68 views. The first Hinglish interview-hook reel got 1,329. The two hook-steal reels (like counter, clock drift) went up on 2026-12-10; record their numbers in the channel notes when they come in.

## 1. Research viral reels

Use the browser (Claude in Chrome, signed in to the person's Instagram) to find candidates. Look in the Reels tab, Explore, and the hashtags that carry this kind of content: `#oddlysatisfying`, `#satisfying`, `#simulation`, `#beamngdrive`, `#physics`, `#mergegame`, `#gameplay`, `#asmr`.

A good hook clip has all of these:

- **Proven reach.** Hundreds of thousands of likes or millions of views, shown on the reel page.
- **It works in the first 3 to 6 seconds.** Something happens fast: objects pour in and merge, a car crashes, a sound drops. A clip that needs 20 s to pay off is useless.
- **No talking head, no text-heavy story.** We talk over it later; their voice or long captions would fight ours.
- **A mechanic you can pun on or map to a concept.** Helicopters merging into one is a sharded counter adding up. A limo drifting is clock drift. A crash is "your offer crashing". Things piling into a ring are requests hitting one database row.
- **Find out whether the hook is the sound or the picture.** Some clips are all about a meme sound (the helicopter reel's "helikopter helikopter" chant); muting those kills the hook.

Offer the clips inside the hook options of phase 1 (SKILL.md), one clip per hook that uses one: the link, likes or views, what the hook is (sound or picture, and what happens in the first 5 s), the topic it pairs with, and the opening line that refers to it. Get page text with `get_page_text` for counts and captions; take two or three screenshots a second or two apart to see the motion.

## 2. Get the file

The person downloads the chosen reel and gives you the file with their audio, at the end of phase 2. Saving a video out of the browser with scripts (fetching the CDN URL, blob downloads) is not allowed in this setup and was refused when tried; do not try to get around that. Ask once, plainly: "Save these two reels with your downloader and give me the files."

Copy each file to the video's channel folder as `hook-clip.mp4`. Check the names: two downloads are easy to swap. Look at the frames before trusting a file name.

## 3. Analyse the clip

```bash
~/whiteboard-studio/.venv/bin/python ~/whiteboard-studio/tools/audio.py clip <hook-clip.mp4>
```

It prints the length, loudness every half second, what speech-to-text hears in the first 15 s (with sound events), and writes `out/clip-check.jpg` with frames at 0.5, 2, 4 and 7 s. Open the image. Note:

- **The moments**: when things merge, crash or flip (grab extra frames around them with ffmpeg if needed). Time the stamps to these.
- **The sound**: a steady engine noise is background; a chant or meme sound that restarts on each event is the hook.
- **Use the clip as is.** Full original frame, including a split-screen facecam, playing straight through with its own sound: no `crop`, no `fit: "blur"`, no `rewind`/`freeze`/`grey`, `zoom: [1, 1]`. The person rejected a cropped, blurred, rewound limo clip and had it re-posted. Only overlays (stamps, hearts, captions) go on top. Change the clip only if the person asks.
- **On-screen text and watermarks**: leave the creator's watermark in. Note where their text sits so captions don't collide.

## 4. Plan the transition and show it with the transcript

Show this plan under the transcript in phase 2, so the person can change it while they record. Write it as a short timeline:

1. **The clip plays alone for 3 to 6 seconds** with its own sound at full volume. No voice, no stamps, no captions. Starting the voice instantly defeats the point of stealing the hook. This is `preroll` on the clip scene (4 to 4.5 s worked).
2. **The voice comes in on the roast line.** The clip keeps playing as is; its sound ducks under the voice (`duck: 0.2`, or 0.35 when the sound is the joke).
3. **Stamps land on the spoken numbers**: the package ("META: 50 LPA"), the scale ("10 LAKH LIKES/SEC"), the time ("RAAT 2 BAJE"), the competitor ("BATCHMATE: 35 LPA"). One stamp per number, placed where they don't cover each other; give a stamp `until` when the next one needs its spot.
4. **The turn**: an effect that ties the clip to the topic, right as the hook line ends.
   - Turn the clip's objects into the topic's objects: hearts popped over every helicopter (`marks`) for likes.
   - Stamp the interview question on the dramatic moment as it plays ("KAUN PEHLE AAYA?" on the limo crash).
   - Then the clip zooms into the first diagram (`exit: "zoom"`, default).
5. **The first diagram scene echoes the clip's shape**: hearts pouring into one database row after helicopters poured into a ring; two clocks after the crash.
6. **A mid-lesson callback** where the clip's mechanic is the concept: the helicopter merge comes back for 2 to 4 s on "100 counters jod lo", chant under the voice (`duck: 0.35`), with "100 → 1 TOTAL" and "SHARDED COUNTER" stamps. Use one when the mechanic maps to a step; skip it otherwise.
7. **The ending callback**: the clip returns for the "Comment mein batao, follow kar lo" line with COMMENT KARO and FOLLOW stamps and `exit: "none"`, so the reel loops back into its own opening.

Keep the borrowed footage short: the opening (6 to 15 s) plus 2 to 4 s per callback. Everything else is our own diagrams. Tell the person once that borrowed footage can draw a reused-content limit or a copyright claim; it is their call.

## 5. Topic pairing

The roast connects the clip to the viewer's career; the concept connects to the clip's mechanic. Pairings that worked:

| Clip | Mechanic | Topic | Turn |
|---|---|---|---|
| Helicopters falling into a glowing ring, merging, "helikopter" chant | many small things merge into one | sharded counter, like counter at scale | hearts over helicopters, merge callback for "jod lo" |
| BeamNG limo drifting and crashing (split-screen with facecam, used as is) | drift, crash | clock drift, ordering events | "KAUN PEHLE AAYA?" stamped as it crashes |

More ideas in the same spirit: marbles racing down a track for load balancing, a domino run for cascading failure, a ball bouncing between walls for retries with backoff, a pile-up for a thundering herd, a merge game for compaction.
