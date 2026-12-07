# The whiteboard style

Read this only when changing the engine itself. Individual videos never need it: the engine applies the style.

## Idea

The system-design interview room: a dotted whiteboard, marker strokes, a sticky note for the fact to remember and a highlighter on the line to say out loud. It is light, warm and human, unlike the dark tech-reel look most channels use.

## Colour, one job each

| Token | Hex | Job |
|---|---|---|
| board | #F3F5F7 | background |
| grid | #D5DBE2 | dot grid, dividers |
| ink | #18202C | text, boxes, arrows |
| blue | #2457E6 | the one thing to look at in a scene |
| red | #E2443A | problems, warnings, crosses, circling the hook |
| highlight | #FFE04A | key phrase, active caption word |
| sticky | #FFE98A | sticky notes |
| dim | #5C6675 | secondary handwriting, header |
| card | #FFFFFF | code cards, chips |

Blue on one element per scene. Red only for something that is wrong or alarming. If everything is highlighted, nothing is.

## Type

- Bricolage Grotesque 800 for titles, big numbers and captions; 500 to 700 for body text and box labels.
- Kalam 700 for anything handwritten: annotations, chips, list rows, sticky notes, header.
- JetBrains Mono for code only, with ligatures off.

## Layout of the 1080x1920 frame

| Band | Y | Content |
|---|---|---|
| top margin | 0 to 150 | empty |
| header | 150 | handle left, "3 / 8" right, Kalam 30 |
| title | 230 to about 420 | up to 2 lines |
| stage | 500 to 1330 | the scene's drawing |
| captions | 1380 to about 1530 | 2 to 4 words, active word highlighted |
| bottom | 1530 to 1920 | empty; Instagram's buttons and caption cover it |

Side margins 90 px. Nothing important goes right of x 950 below y 1100 (the like and comment buttons).

## Motion

- Boxes, arrows and underlines draw on like a pen (12 to 16 frames).
- Text writes on left to right with a clip reveal.
- Sticky notes drop in with a small rotation and a pop sound.
- Highlighter swipes left to right in 10 frames.
- The whole board drifts in by 2% over each scene, so nothing is ever fully still.
- Orbs are the moving parts: marker-blue dots with an ink rim and a small shine (red when rejected, an empty ink circle when waiting). They travel along dotted paths and flow arrows, fill and drain buckets, line up in queues, and circle cycle loops. They never glow or blur; they are drawn on the same board as everything else.
- Numbers count up as they are written (stat values, meter counters).
- Icons are drawn on like everything else: their outlines draw on in about 14 frames, then the fill fades in. They are generic objects (a server, a phone, a container ship), drawn on a 100x100 grid with the same ink, a pale blue tint, sticky yellow and red. Never logos. The icon in the scene's focus is blue; a broken thing is red with a cross.
- Screens (a sketched phone or browser) and product cards are drawn in the same ink and marker colours as the rest of the board, never as screenshots or logos. Rows on a screen appear one by one on their cue, with a red cross or a blue tick.
- Cuts are a 12-frame slide to the left, like the camera panning to the next part of the board, with a soft whoosh.
- Every reveal is timed to a cue word in the narration.

## Audio

- Narration: edge-tts neural voice at +12% speed. Pauses between words longer than 0.24 s are cut down to 0.24 s and the lead-in silence is removed, so the voice never sits in dead air. Each scene's voice starts 4 frames in and the cut comes 14 frames after it ends.
- Sound effects (generated, in `engine/public/sfx`): `whoosh` on cuts, `pop` on sticky notes and big numbers, `tick` on checks and boxes. All quiet, under the voice.
- Optional music loops at 8% volume with fades.
- Final mix normalised to -14 LUFS, true peak -1.5 dB.

## Where things live

- `engine/src/theme.ts`: colours, fonts, layout bands.
- `engine/src/ui/`: pen strokes (`Sketch.tsx`), handwriting, highlighter and sticky notes (`Marker.tsx`), the scene frame and sound effects (`Board.tsx`), captions (`Captions.tsx`), cue timing (`anim.ts`).
- `engine/src/ui/Icons.tsx`: the icon set. Each icon is a list of SVG paths on a 100x100 grid with a fill and an ink colour. To add one, add an entry to `ICONS`, run `tools/icon-sheet.sh` to redraw `references/icons.jpg`, and look at it at small sizes. The validator reads the names from this file.
- `engine/src/scenes/`: the nineteen scene types. `basic.tsx` and `diagrams.tsx` hold the still ones, `motion.tsx` the animated ones (bucket, traffic, meter, array), `shapes.tsx` the ring and bar chart, and `examples.tsx` the real-world ones (screen, uses, analogy).
- `engine/tools/validate.mjs`: limits. If you change a layout, update its limits here and in `references/scenes.md`.

After any engine change: run `scripts/setup.sh`, then `tools/build.sh rate-limiting` with the example script, and look at the storyboard.
