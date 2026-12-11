# The orb and dot style

Read this only when changing the engine itself. Individual videos never need it: the engine applies the style.

## Idea

A dark screen where everything is made of light dots: glowing dot spheres, dotted outlines, dotted curved links, packets that fly along them like comets, and dust drifting in the background. Nothing hard-cuts. A diagram builds once and then changes in place for several scenes, while the camera keeps drifting. The person chose this look on 2026-12-11 after the white whiteboard reels lost watch time; the approved sample is `reel-template/out/orbtest/orb-style-test.mp4` in the ed-videos project.

## Colour, one job each

| Token | Hex | Job |
|---|---|---|
| board | #0A0A0A | background (the backdrop adds a vignette from #141416 to #050505) |
| grid | #2A2A30 | hairline card borders, dividers |
| ink | #ECECF0 | text, dots, outlines |
| blue | #2F8FFF | the one thing to look at, packets, active links |
| blueText | #5AA9FF | blue text, the active caption word |
| red | #8E8E93 | problems: dim grey plus a white x badge, never a red colour |
| highlight | #1D4F91 | selection swipe behind a key phrase |
| sticky, card | #141417 | dark cards (notes, chips, code) |
| dim | #8A8A8E | secondary text |
| faint | #5E5E62 | handle |

Blue on one element per scene. A failure is shown by dimming the thing and putting a white x on it, not by colour. If everything glows, nothing does.

## Type

- Inter 500 to 600 for titles, body text and captions. No 800 weights.
- Hero text is drawn as dots (`ui/DotText.tsx`): the text is drawn in Inter 900 on a hidden canvas and sampled on a square grid (spacing = size / 21, at least 4.5 px). Only the letters get dots, all the same size with a slight fixed brightness variation; the space around them stays empty. The dots switch on left to right in about 10 frames, and a band of blue light sweeps across in a seamless loop from the first frame (one cycle is 2.5 s). It draws the hook's big word, stat values, the define term, stage stats, the meter number and the cover title. Doto 700 is left only for the small bucket counter. The `DotTextDemo` composition shows it at several sizes.
- JetBrains Mono for labels under nodes, chips, the handle and code.
- No step numbers or labels above the title.

## Layout of the 1080x1920 frame

| Band | Y | Content |
|---|---|---|
| top margin | 0 to 230 | empty |
| title | 300 to about 430 | Inter 500, up to 58 px, 2 lines past 28 chars, 110 px side margins |
| stat | 440 to 590 | stage scenes only: the dotted number and its unit |
| stage | 540 to 1340 | the scene's drawing; stage nodes live in 590 to 1340 |
| captions | 1420 to about 1560 | Inter 600 58 px, active word blue |
| handle | 1610 | mono 22, very faint |
| bottom | 1650 to 1920 | empty; Instagram's buttons and caption cover it |

Side margins 90 px. Nothing important goes right of x 950 below y 1100 (the like and comment buttons).

## Motion

- The backdrop, title, handle and captions are global layers over the whole reel. They never cut: titles blur out and in, the dust keeps drifting.
- Between consecutive `stage` scenes there is no transition at all. The diagram carries over: kept nodes glide to their new places (28 frames), removed nodes dissolve into dust (26 frames), new nodes assemble from scattered particles (36 frames) or fly out of a parent node (42 frames). The camera eases to the new focus and zoom over 40 frames and drifts on global time.
- Every other boundary is a 12-frame blur dissolve: the outgoing scene blurs to 16 px and scales up 3% as it fades, the incoming one sharpens from 14 px, and a swirl of 320 dust particles passes through. A soft whoosh plays only on these.
- Dot spheres rotate all the time; server lights blink; busy nodes shake. Nothing is ever still.
- Packets are blue comets with a tail; replies and health pings are small white dots. A link glows blue while packets use it.
- Outlines and icons draw on dot by dot (a masked reveal of a dotted stroke, 12 to 16 frames). Text blurs in from 10 px and rises 8 px.
- Numbers count up in the dotted face (stage stats, stat and meter values).
- Every reveal is timed to a cue word in the narration.

## Audio

- Narration: edge-tts neural voice at +12% speed, or the person's ElevenLabs audio for Hinglish reels. Pauses between words longer than 0.24 s are cut down to 0.24 s and the lead-in silence is removed. Each scene's voice starts 4 frames in and the scene ends 14 frames after it.
- Sound effects (generated, in `engine/public/sfx`): `whoosh` on dissolves (0.16), `pop` on cards and big numbers (0.3), `tick` on checks (0.2). All quiet, under the voice.
- Optional music loops at 8% volume with fades.
- Final mix normalised to -14 LUFS, true peak -1.5 dB.

## Where things live

- `engine/src/theme.ts`: colours, fonts, layout bands.
- `engine/src/scenes/stage.tsx`: the stage scene. It plans each scene from the script (nodes, links, actions, camera), walks back through the run of stage scenes so state carries over, and draws dots on a canvas with glow sprites. Labels, chips, badges and the stat are a DOM layer on top.
- `engine/src/ui/dots/`: the dot component library. `shapes.ts` has pure generators that return the dots of a shape at a time in seconds; `components.tsx` wraps each one as a canvas component placed by its centre that assembles from dust at `at` and dissolves at `out`, with `tone` ink, blue or dim. Components: `DotSphere` (style `fib` or `rings`), `DotCube` (a cache, a container), `DotCylinder` (a database; `writes` run a blue band down it), `DotRack` (server units with blinking LEDs; `active`, `down`), `DotPipe` (a queue or stream with moving messages), `DotGrid` (a population; ripple `reveal`, blue `cluster`), `DotUser`, `DotPhone` (scrolling feed, `notify`), `DotSignal` (wifi arcs), `DotRings` (a balancer or hub), `DotCloud`, and `DotLink` (dotted with packets, or a blue `beam` that draws in). The `DotShowcase` composition shows all of them in 30 s. The stage scene draws its nodes with these generators, so a script reaches them through node kinds (references/scenes.md, stage).
- `engine/src/ui/Board.tsx`: the backdrop (vignette, dust, dissolve swirls), the global title, the handle, the dissolve transition, the scene frame and sound effects.
- `engine/src/ui/`: dotted strokes (`Sketch.tsx`), text reveals, selection swipe and cards (`Marker.tsx`), dot spheres and slots (`Orbs.tsx`), captions (`Captions.tsx`), cue timing (`anim.ts`).
- `engine/src/ui/Icons.tsx`: the icon set, drawn as dotted strokes with a glow. Each icon is a list of SVG paths on a 100x100 grid. To add one, add an entry to `ICONS`, run `tools/icon-sheet.sh` to redraw `references/icons.jpg`, and look at it at small sizes. The validator reads the names from this file.
- `engine/src/scenes/`: the other nineteen scene types. `basic.tsx` and `diagrams.tsx` hold the still ones, `motion.tsx` the animated ones (bucket, traffic, meter, array), `shapes.tsx` the ring and bar chart, `examples.tsx` the real-world ones (screen, uses, analogy) and `clip.tsx` the borrowed video.
- `engine/src/Reel.tsx`: puts the scenes in a TransitionSeries, chooses the handover or the dissolve at each boundary, and draws the global layers.
- `engine/tools/validate.mjs`: limits. If you change a layout, update its limits here and in `references/scenes.md`.

After any engine change: run `scripts/setup.sh`, then `tools/build.sh load-balancer` with `examples/load-balancer.json` (stage runs) and `tools/build.sh rate-limiting` (the other types), and look at both storyboards and motion sheets.
