# Script format and scene types

## Contents
- Top-level fields
- Fields every scene has
- stage (the main diagram; runs of stage scenes play as one shot)
- hook, define, stat, list, takeaway
- flow, cluster, cycle, compare, code
- Animated: bucket, traffic, meter, array, ring
- Charts: bars
- Real world: screen, uses, analogy
- Video: clip (a borrowed hook, callbacks)
- Icons
- Limits at a glance

`examples/load-balancer.json` shows the main pattern: one run of stage scenes that tells the mechanism, then a screen, uses and takeaway. `examples/rate-limiting.json` shows the older animated types next to the static ones. When in doubt, copy the shape from these.

The look is dark, with dotted outlines, glowing dot spheres and particles. Older field docs below still use the whiteboard words for tones: "red" means the problem tone, which draws the thing dim grey with a white x badge; "highlighted" means a blue selection swipe behind the text; a "sticky note" is a dark rounded card. The fields work as described.

**Draw things, not names.** Almost every scene type takes `icon` fields: dotted line pictures (a laptop, a server rack, a database cylinder, a shipping container, a bouncer) that draw on dot by dot. A box that says "Server" is a label; a server rack with "Server" beside it is a picture the viewer recognises before they read. Give every node, side, item and number an icon where one fits, and see the Icons section at the end for the list. The validator warns about scenes that are only words.

Moving dots are how the reel shows things moving. In `stage` scenes they are glowing packets on curved links. `bucket` and `traffic` are built on them, `flow` arrows and `cycle` loops carry them once drawn, and `stat` and `meter` numbers count up. Animated scenes run for the whole scene, so they never look finished and still.

Elements draw in the order their cue keys are listed for each type below, and each cue is searched for after the previous one. Pick cue words that are spoken in that same order; the validator warns when one is not.

## Top-level fields

```json
{
  "slug": "kubernetes",
  "title": "Kubernetes, explained",
  "topic": "Kubernetes",
  "coverNote": "Save this for your interview",
  "post": { "caption": "...", "hashtags": ["#kubernetes", "#devops", "#systemdesign"] },
  "terms": [
    { "term": "container", "plain": "your app packed with everything it needs to run" },
    { "term": "node", "plain": "one machine in the group" }
  ],
  "pronounce": { "kubectl": "cube control" },
  "voice": "en-US-AndrewMultilingualNeural",
  "scenes": [ ... ]
}
```

| Field | Required | Limit | Notes |
|---|---|---|---|
| slug | yes | `a-z0-9-`, 3 to 41 chars | folder and file names |
| title | yes | 40 chars | cover title |
| topic | yes | 24 chars | cover chip |
| coverNote | no | 40 chars | sticky note on the cover |
| post.caption | yes | about 600 chars | Instagram caption |
| post.hashtags | yes | 3 to 12 | with the `#` |
| terms | yes (warns) | | the glossary: every term a beginner might not know, with the plain words the narration uses to explain it. Each `term` must be said in the narration |
| pronounce | no | | spoken replacements, captions keep the written word |
| audio | no | absolute path | a voiceover the person made (ElevenLabs). The build matches each scene's narration to it and cuts it per scene; edge-tts is not used. Narration must be the spoken words, in order |
| voice, rate, handle, music | no | | override `config.json` for this video only |

## Fields every scene has

| Field | Limit | Notes |
|---|---|---|
| type | one of the twenty below | |
| title | 3 to 34 chars, aim for 26 or fewer | headline at the top |
| narration | 6 to 55 words | spoken and captioned; no dashes, brackets or markdown |
| cues | object | for single elements: `{ "big": "word" }`. Array items carry their own `cue` |

The first scene must be `clip`, `stage`, `hook`, `stat`, `meter` or `screen` (`define` is also accepted, but opening on a definition rarely hooks anyone). The last must be `takeaway`, optionally followed by one `clip` callback.

---

## stage

A living diagram of dots: glowing dot spheres, server racks, databases, crowds of users and boxes, joined by dotted curved links that packets fly along. **Consecutive stage scenes play as one continuous shot.** A node that keeps its `id` (and `kind`) from the previous stage scene stays on screen: it glides to its new `x`, `y` and keeps its state. A node that is gone dissolves into dust. A new node assembles from scattered particles, or flies out of an existing node when it has `from`. Only the title and captions change at the boundary; the camera keeps drifting. Use a run of 3 to 6 stage scenes for the core mechanism: the problem, the fix arriving, the fix working, a failure, the recovery. The validator warns when a reel's longest stage run is shorter than 3.

```json
{
  "type": "stage",
  "title": "Put a load balancer in front",
  "narration": "So you put a load balancer in front. Every request hits it first, and it hands them out to the servers in turns.",
  "nodes": [
    { "id": "users", "kind": "crowd", "count": 24, "x": 16, "y": 55, "label": "users" },
    { "id": "lb", "kind": "orb", "size": "lg", "tone": "blue", "x": 48, "y": 55, "label": "load balancer", "cue": "load balancer" },
    { "id": "s1", "kind": "server", "x": 82, "y": 28, "label": "server 1" },
    { "id": "s2", "kind": "server", "x": 82, "y": 55, "label": "server 2" },
    { "id": "s3", "kind": "server", "x": 82, "y": 82, "label": "server 3" }
  ],
  "links": [
    { "from": "users", "to": "lb" },
    { "from": "lb", "to": "s1" }, { "from": "lb", "to": "s2" }, { "from": "lb", "to": "s3" }
  ],
  "do": [
    { "cue": "every request", "flow": { "from": "users", "via": "lb", "to": ["s1", "s2", "s3"], "rate": 5 } },
    { "cue": "turns", "chip": "round robin", "near": "lb", "side": "above" }
  ]
}
```

**Nodes** (1 to 8, unique `id`s). `x` and `y` are percent of the stage, which runs from y 590 to 1340 px under the title and the number row: x 16 is the left column, 48 the middle, 82 the right; y 28, 55 and 82 are three rows. `kind`:

| kind | picture | size on screen |
|---|---|---|
| `orb` | a turning sphere of dots, the star of the diagram. `"style": "rings"` draws it as concentric rings of streaming dots instead. `"tone": "blue"` on the one thing to look at (a load balancer, a cache, a leader) | radius 34, 56 or 80 px |
| `crowd` | `count` small dot spheres in a grid (2 to 30, default 12): users, clients, devices | about 62 px per column |
| `server` | a rack of three glassy units with blinking LEDs; the LEDs go dark when it is `down` | 180 x 132 px |
| `db` | a database: stacked rings of streaming dots with a filled top. A blue band runs down it each time a packet arrives (a write landing) | 148 x 202 px |
| `cube` | a turning cube of dots: a cache, a container, a block of memory | 146, 188 or 243 px |
| `user` | one person: a turning sphere head over shoulder arcs. Use `crowd` for many | 75, 100 or 131 px wide |
| `grid` | a square of `count` x `count` dots (4 to 14, default 8): a population, a disk, a heatmap. `active` grows a blue patch from the middle | 18, 24 or 30 px per cell |
| `signal` | wifi arcs that light up from the inside out: a broadcast, a network, a push | 108, 146 or 185 px wide |
| `rings` | concentric dotted rings turning in opposite directions: a load balancer, a hub, a connection pool | radius 32, 44 or 58 px |
| `cloud` | a dotted cloud outline: the internet, a cloud provider, a region | 156, 202 or 258 px wide |
| `pipe` | a pill with `count` glowing messages streaming through it (2 to 10, default 5): a stream, a topic, a pipeline that never stops | 240, 320 or 420 px wide |
| `box` | a dotted rounded box with `text` inside (up to 22 chars): an API, a worker, anything without its own picture | 170 to 320 px wide |
| `phone` | a dotted phone; a feed scrolls on its screen, or it shows `text` (up to 14 chars) | 124 x 228 px |
| `queue` | a dotted pill of `count` slots (3 to 12) that fill with `fill` actions, for "how full is the queue" | about 30 px per slot |

`size` (`sm`, `md` default, `lg`) sets the three sizes in the right column; server, db, box, phone and queue have one size. Pick the kind by what the thing is: a cache is a `cube`, a balancer is `rings` or a blue `orb`, a database is `db`, people are `user` or `crowd`, a stream is `pipe`. The shapes are drawn by `engine/src/ui/dots`.

`label` (up to 18 chars) is a mono caption under the node. `cue` makes a new node appear on that word; with no cue it is there from the start. A node that stays from the previous scene ignores `cue`. `from` names a node (in this or the previous stage scene) that the new node flies out of: one server splitting into three, a leader spawning replicas. `state` sets the starting state.

**Links** join two nodes with a dotted curve: `{ "from", "to", "cue" }`. Add `"state": "broken"` for a cut link. A link glows blue while packets use it.

**Actions** (`do`, in narration order; each needs exactly one of these). `cue` starts it; leave the cue out to have it running from the start, which is how you continue a flow or keep a chip from the previous scene. `until` (a word) ends a flow or hides a chip.

- `flow`: packets travel `from` a node `to` a node or a list of nodes, optionally `via` a middle node. A list takes turns (round robin) and skips targets that are `down`; add `"blind": true` to keep sending to a dead target, so its packets are lost (a balancer with no health checks). `rate` is packets a second (0.5 to 12, default 3). `"back": true` sends a white reply back after each packet. `"ping": true` draws small white pings with replies, for health checks and heartbeats. A flow stops just before the scene ends unless the next scene repeats it.
- `node` + `state`: `down` dims the node and gives it a white x badge (packets to it are dropped); `busy` makes it shake and flicker (overloaded); `active` lights it blue; `dim` greys it out; `ok` brings it back.
- `link` + `state`: `"link": "lb>s2"` with `"state": "broken"` cuts that link, `"ok"` mends it.
- `chip` + `near` (+ `side` `above` or `below`): a small mono tag next to a node, up to 24 chars ("round robin", "latency 3,000 ms", "no reply"). Repeat it without a cue in the next scene to keep it.
- `stat`: a big dot-matrix number over the diagram that counts from `from` (or the last stat) to `stat`, with an optional `unit` up to 10 chars. Indian grouping (1,00,000). It is drawn in the dotted LED face with a blue shimmer, in its own row under the title, so it never covers a node. Repeat it without a cue in the next scene to keep it on screen.
- `queue` + `fill`: fill that many slots of a queue node, animated.

**Camera.** `focus` (a node id) leans the camera toward that node and `zoom` (0.85 to 1.3) moves it in; both ease over about 1.3 s from the previous scene's camera. Use them on the scene where one node is the point ("server two dies").

**How to plan a run.** Write all the stage scenes of the run together. Copy the node list forward and change only what the story changes: add the new part with `cue` (or `from`), remove what leaves, flip states with actions. Keep positions the same unless something has to make room, since moving nodes draws the eye. Repeat flows (without a cue) so traffic never stops between scenes. Each scene needs at least one visible change: a new node, a state flip, a flow starting, a stat or a chip. Put a `screen` or another type between runs, not inside one; a different type breaks the shot with a blur dissolve.

Limits: nodes 1 to 8, label 18, box text 22, phone text 14, chip 24, stat unit 10, crowd count 2 to 30, queue count 3 to 12, grid count 4 to 14, pipe count 2 to 10. The validator checks ids, overlaps (with labels), nodes that leave the stage band, references in links and actions, and cue order.

## hook

A huge word or number drawn as a dotted LED matrix with a blue shimmer sweeping across it, an optional company logo above it, a small annotation pill under it and a card with the key fact. The big word appears immediately whatever its cue says, so the reel never opens on an empty screen.

```json
{
  "type": "hook",
  "title": "Why did my API say 429?",
  "narration": "Your app sends one more request, and the server says 429. Too many requests.",
  "big": "429",
  "annotation": "too many requests",
  "note": "142 calls in one minute. The limit is 100.",
  "cues": { "annotation": "too", "note": "rate" }
}
```

Optional `logo`: the path of an image file (PNG, SVG, JPG or WebP; relative paths start at script.json) of the company the hook names, drawn 150 px tall above the big word. Use the file the person gave you; download one only with the person's OK (name the file, the source and the size when asking). Optional `icon`: a picture beside the card (the phone that shows the error, the server that crashed); cue key `icon` (any word, default soon after `big`). Add `"iconTone": "bad"` when the thing is broken ("one of your servers dies"): it draws red and gets crossed out. The cover shows the same icon, so pick one that reads on its own.

`big` 1 to 8 chars (shorter is bigger: a number, an acronym, a short word). The size follows the real width of the text, so "3 AM" or "MTTR" fit as well as "429". `annotation` up to 20 chars. `note` up to 60 chars. Cue keys: `annotation`, `note` (in that order), and `big`, which only needs to be a word in the narration because the big word is drawn first anyway.

## define

The term in big blue letters with a red underline, a definition underneath and up to three example chips.

```json
{
  "type": "define",
  "title": "So what is it?",
  "narration": "That manager is Kubernetes. It runs your containers across many machines and keeps them running. Think of a restaurant manager who replaces any cook who walks out.",
  "term": "Kubernetes",
  "definition": "Software that runs containers across many machines and keeps them healthy.",
  "examples": [{ "text": "deploys", "cue": "runs" }, { "text": "self-heals", "cue": "keeps" }],
  "analogy": "Like a restaurant manager who replaces any cook who walks out",
  "cues": { "term": "kubernetes", "definition": "runs", "analogy": "think" }
}
```

Optional `icon`: the thing itself. With no examples and no analogy it is drawn big in the empty lower half; with examples and no analogy it fills the lower right and the example chips stack beside it; with an analogy it sits beside the term. Optional `analogyIcon`: the everyday object from the analogy (`ship`, `guard`, `bike`), drawn next to the sticky. Always give an `analogy` its `analogyIcon`, or draw it as an `analogy` scene.

`term` up to 20 chars. `definition` up to 110 chars, plain English. `examples` 1 to 3 chips of up to 16 chars, as strings or `{ "text", "cue" }`. `analogy` up to 70 chars, shown on a sticky note: the everyday comparison from the narration. Cue keys: `term`, `definition`, `analogy`.

## stat

One big number centred, double red underline, a handwritten label and an optional sticky note.

```json
{
  "type": "stat",
  "title": "A typical setting",
  "narration": "A common setup is one hundred tokens with a refill of ten per second.",
  "value": "100",
  "label": "tokens, refilling 10 per second",
  "note": "Bursts are fine. Floods are not.",
  "cues": { "value": "hundred", "label": "refill", "note": "bursts" }
}
```

Optional `icon`: what the number counts (users, servers, coins), drawn beside the sticky note.

`value` up to 7 chars ("99.9%", "5M", "3x", "200ms"). A value that starts with a number counts up to it as it is written. `label` up to 40 chars. `note` up to 60 chars. Cue keys: `value`, `label`, `note`.

## list

2 to 5 handwritten rows, each ticked, crossed or numbered as the voice reaches it.

```json
{
  "type": "list",
  "title": "Do it well",
  "narration": "Three tips. Key the bucket by user. Return a Retry After header. Keep buckets in Redis.",
  "style": "number",
  "items": [
    { "text": "Key by user or API key", "cue": "key" },
    { "text": "Send a Retry-After header", "cue": "retry" },
    { "text": "Share buckets in Redis", "cue": "redis" }
  ]
}
```

`style`: `check` (default), `number`, or `cross` (red, for problems). `items` 2 to 5, up to 34 chars each. Items may be `{ "text", "cue", "icon" }`: with icons, each row leads with its picture instead of a checkbox (and `cross` draws a red cross over it).

## takeaway

The closing answer. `line` is the sentence, `key` is the phrase that gets highlighted after it. Optional ticks and a call-to-action sticky note.

```json
{
  "type": "takeaway",
  "title": "Say this in the interview",
  "narration": "Kubernetes runs your containers for you, and keeps the cluster matching what you asked for. Follow for more.",
  "line": "Kubernetes runs your containers across machines.",
  "key": "It keeps reality matching what you declared.",
  "checks": [{ "text": "self-healing", "cue": "keeps" }, { "text": "scales out", "cue": "cluster" }],
  "cta": "Follow for more DevOps",
  "cues": { "line": "kubernetes", "key": "keeps", "cta": "follow" }
}
```

`line` up to 120 chars, `key` up to 50, together up to 160. `checks` 1 to 3, up to 20 chars each when there is a `cta` (34 without). `cta` up to 30 chars. Cue keys: `line`, `key`, `cta`. Each check has its own `cue`; checks sum up the scene, so their cue may be any word in the narration, in any order. Optional `recap`: 2 to 4 `{ "icon", "label", "cue" }` (labels up to 16 chars, 12 with 4) drawn as a row of pictures joined by arrows under the line (add `"tone": "bad"` to the problem step to draw it red and crossed out): the reel's story in pictures, such as bot floods, token bucket, site stays up. With a recap there is room for 2 checks. A check is a blue tick by default; give the trade-off `"tone": "bad"` to draw a red cross instead (`{ "text": "overkill for tiny apps", "tone": "bad", "cue": "overkill" }`).

---

## flow

2 to 5 sketched boxes joined by arrows, top to bottom. With 4 or 5 boxes they zig-zag. Use for request paths, pipelines, handoffs.

```json
{
  "type": "flow",
  "title": "Where it sits",
  "narration": "Every request from the client hits the limiter first. If it's allowed, it goes on to your API.",
  "nodes": [
    { "label": "Client", "icon": "phone", "cue": "client" },
    { "label": "Rate limiter", "sub": "checks the budget", "accent": true, "icon": "funnel", "cue": "limiter" },
    { "label": "Your API", "icon": "server", "cue": "API" }
  ],
  "links": ["every request", "allowed"]
}
```

`nodes` 2 to 5: `label` up to 18 chars, optional `sub` up to 24, `accent: true` draws it in blue (use on one node at most), `icon` draws the thing on the left of its box (give every node one), `"tone": "bad"` draws a node in red with a cross over its icon (the part that fails). `links` are arrow labels between consecutive nodes, up to 22 chars (14 with 4 or more nodes, where the label sits in the free corner beside the zig-zag arrow); use `""` to skip one. An arrow draws just before its target node. Once an arrow is drawn, small orbs travel down the path from the first box, so the flow reads as live traffic; set `"traffic": false` for a flow where nothing travels (an org chart, a timeline).

## cluster

An outer blue boundary holding 1 to 3 groups, each a box with a label and up to 6 small chips. Use for containment: cluster, then nodes, then pods; region, then zones, then servers.

```json
{
  "type": "cluster",
  "title": "Inside a cluster",
  "narration": "A cluster is a set of machines called nodes. Each node runs pods, and each pod wraps your containers.",
  "label": "Cluster",
  "groups": [
    { "label": "Node 1", "items": ["pod", "pod", "pod"], "cue": "nodes" },
    { "label": "Node 2", "items": ["pod", "pod"], "cue": "each" },
    { "label": "Control plane", "items": ["API server", "scheduler"], "accent": true, "cue": "pod" }
  ],
  "cues": { "label": "cluster" }
}
```

`label` up to 20 chars. `groups` 1 to 3: `label` up to 22 chars, `items` 1 to 6 chips of up to 12 chars each and about 56 chars in total per group. `accent: true` draws one group in blue. A group's `icon` sits left of its label (a `server` for a node, a `cloud` for a region). Items may be `{ "text", "icon" }` for a small picture inside the chip (`{ "text": "pod", "icon": "box" }`); with icons, keep the items shorter. Cue keys: `label` (the outer boundary draws first, so its cue must be spoken before any group's cue); each group has its own `cue`.

## cycle

3 or 4 steps around a loop with arrows, plus an optional word in the middle. Use for control loops, retries and lifecycles.

```json
{
  "type": "cycle",
  "title": "The control loop",
  "narration": "Kubernetes watches the cluster, compares it to what you asked for, and fixes any difference. Then it watches again.",
  "nodes": [
    { "label": "Watch", "cue": "watches" },
    { "label": "Compare", "cue": "compares" },
    { "label": "Fix", "accent": true, "cue": "fixes" }
  ],
  "center": "forever",
  "cues": { "center": "again" }
}
```

`nodes` 3 or 4: `label` up to 14 chars, optional `sub` up to 18, `icon` drawn left of the label inside the node (`search` for watch, `balance` for compare, `gear` for fix). `center` up to 16 chars. Cue keys: `center` (any word in the narration, in any order); each node has its own `cue`.

## compare

Two columns, each with a title and up to 4 points, and an optional highlighted verdict. `tone` sets the marks: `good` (blue ticks), `bad` (red crosses), `neutral` (dots).

```json
{
  "type": "compare",
  "title": "Bucket vs fixed window",
  "narration": "A fixed window counts requests per minute, so bursts at the edge can double traffic. The token bucket smooths that out.",
  "left": { "title": "Fixed window", "points": ["counts per minute", "edge bursts double"], "tone": "bad" },
  "right": { "title": "Token bucket", "points": ["smooth refill", "bursts stay capped"], "tone": "good" },
  "verdict": "Token bucket is the safer default",
  "cues": { "left": "fixed", "right": "token", "verdict": "smooths" }
}
```

Each side may have an `icon`, drawn big above its title in the side's colour (`clock` for a minute counter, `bucket` for a token bucket, `server` vs `box` for a VM vs a container). Use them: two pictures side by side make the difference visible before the points are read.

`title` up to 16 chars per side. `points` 1 to 4, up to 24 chars. `verdict` up to 60 chars. Cue keys: `left`, `right`, `verdict`.

## code

A short snippet on a white card, typed in line by line, with chosen lines highlighted when mentioned and a blue handwritten note under it.

```json
{
  "type": "code",
  "title": "Declare what you want",
  "narration": "You write a short file saying you want three copies of your app. Kubernetes makes it so.",
  "file": "deployment.yaml",
  "lines": ["kind: Deployment", "spec:", "  replicas: 3", "  template:", "    containers:", "    - image: my-app:1.4"],
  "highlight": [2],
  "note": "you declare, it does the rest",
  "cues": { "card": "file", "highlight": "three", "note": "makes" }
}
```

`lines` 1 to 12, up to 38 chars each, spaces kept. `highlight` holds line indexes (from 0). `file` up to 30 chars. `note` up to 60 chars. Cue keys: `card`, `highlight`, `note`.

---

## bucket

A sketched bucket of token orbs over a track. Requests roll in from the left as empty circles; each one takes a token from the bucket and leaves for the box on the right as a blue orb. In `"mode": "spend"` (default) a tap drips new tokens in at a steady rate. In `"mode": "borrow"` there is no tap: each token goes out with its request and flies back to the bucket after use. A counter shows tokens left. At the `burst` cue requests arrive fast, the bucket runs dry, the counter turns red, and the next requests turn red and drop off the track with a red cross and the `reject` label.

Use it for anything with a limited supply: token bucket rate limiting, API quotas, connection pools and thread pools (`borrow`), semaphores, a cache's capacity.

```json
{
  "type": "bucket",
  "title": "A bucket of tokens",
  "mode": "spend",
  "narration": "The usual algorithm is the token bucket. Each request takes a token, and a tap refills it at a steady rate. A burst drains it, and then requests bounce.",
  "label": "Token bucket",
  "capacity": 8,
  "unit": "tokens left",
  "in": "requests",
  "out": "API",
  "reject": "429 Too Many",
  "refill": "+1 token every 0.5 s",
  "cues": { "bucket": "bucket", "start": "each", "burst": "burst" }
}
```

`label` up to 22 chars. `capacity` 3 to 12 (default 8). `unit` up to 12 (default "tokens"). `in` up to 16, `out` up to 10 (the box on the right: "API", "Postgres"), `reject` up to 18 ("429 Too Many", "wait"), `refill` up to 24 (the tap's label in `spend` mode; in `borrow` mode a note such as "returned after use"). Cue keys, in this order: `bucket` (the bucket draws), `start` (requests start rolling), `burst` (the spike). Always give `burst` a cue: the drain and the red rejects are the point of the scene, and they need narration time after the word, so say it in the first two thirds of the scene.

## traffic

Orbs stream from a source at the top, through a middle box, down to 1 to 3 targets, along dotted paths. Each target pulses when an orb arrives. Four modes:

- `"balance"` (default): orbs take turns across the targets. Load balancers, sharding, Kafka partitions, CDNs. To show failover, give `cues.down`: the first target gets a red cross and the rest take its share (Kubernetes moving pods off a dead node, a load balancer skipping a failed server). With a single target, orbs fail in red while it is down. `cues.up` brings it back.
- `"fanout"`: every orb is copied to every target. Publish and subscribe: Kafka consumers each reading every message, notifications going to email, SMS and push, a webhook calling several services. `cues.down` works here too: the first target stops getting copies.
- `"filter"`: one target; some orbs turn red at the middle and drop off to the side with the `reject` label. Rate limiters, firewalls, auth checks, validation. With a `burst` cue, orbs are dropped only during the burst; without one, every third orb is dropped.
- `"queue"`: the middle is a long pill where orbs line up and wait; the targets take one at a time, slower than they arrive, so the line grows. If the scene has a `reject` label, the queue is bounded: past 9 waiting, new orbs overflow in red with that label. Leave `reject` out for systems that keep everything (Kafka, durable queues) and the line simply grows. Message queues, job queues, buffers, backpressure. A `burst` cue makes orbs arrive much faster for about two seconds, so the line visibly grows; say it in the first half of the scene. To show a consumer that crashes, give `cues.down`: the first target gets a red cross on its box and turns red. With one target, nothing leaves the line, and without a `burst` arrivals also speed up so the line grows; with two or three, the others keep taking orbs. Optionally add `cues.up`: the cross goes and the consumer works through the backlog fast until the line is empty, so say "catches up" or "nothing is lost" after it. Both match anywhere in the narration. Use one target with `down` in queue mode unless the others really keep working.

```json
{
  "type": "traffic",
  "title": "Where it sits",
  "mode": "filter",
  "narration": "Every request hits the limiter first. Most go on to your API. When a client floods it, the extras bounce off with a 429.",
  "source": { "label": "Clients", "cue": "request" },
  "middle": { "label": "Rate limiter", "cue": "limiter" },
  "targets": [{ "label": "Your API", "cue": "API" }],
  "reject": "429 Too Many",
  "cues": { "burst": "floods" }
}
```

```json
{
  "type": "traffic",
  "title": "Spread the load",
  "narration": "Users hit the load balancer, and it hands each request to the next server in line. No single server gets buried.",
  "source": { "label": "Users", "cue": "users" },
  "middle": { "label": "Load balancer", "cue": "balancer" },
  "targets": [{ "label": "Server 1", "cue": "hands" }, { "label": "Server 2", "cue": "next" }, { "label": "Server 3", "cue": "line" }]
}
```

Patterns that are easy to miss:

- **The link breaks, not the box.** Add `"downAs": "cut"` with `cues.down`: instead of a cross on the first target, the line to it turns red and snaps with a zigzag, and orbs go to the other targets. Use it for network partitions (CAP theorem, split brain), a cut cable, a lost connection to one region. The box itself stays ink, because nothing is wrong with it.
- **Everything gets refused.** Balance mode with one target and `cues.down` (no `up`): from the `down` word on, every orb turns red and falls away. Use it for an outage, a dead database, a DNS server that does not answer.
- **Look up, then answer** (DNS, a cache hit, a database index): traffic has no return trip. Show the lookup as `balance` with the middle as the thing that knows (`"middle": { "label": "DNS resolver", "icon": "contacts" }`) and the answer in the narration and a following `stat` or `screen` scene ("93.184.216.34", "found in 1 ms"). For hit against miss, use `filter`: hits go through to the target, misses drop to the side with `"reject": "miss: ask the DB"`.
- **One neighbour takes it all.** Add `"takeover": 1` with `cues.down`: while the first target is down, its whole share goes to target 1 only and the other targets keep their own share. Use it for a plain hash ring losing a server (the next server clockwise takes every key) before virtual nodes spread the load.
- **Down needs the target first.** Say the first target's cue before the `down` word, or the cross is drawn on an empty spot. The validator warns.

`source`, `middle` and each target take an `icon` (`users` for the source, `funnel` or `balance` for the middle, `server` or `database` for targets). The source icon sits left of its ellipse, the others inside their boxes; the middle icon is skipped in `queue` mode, where the pill is the picture. A target that goes `down` turns red.

`source.label` up to 16 chars, `middle.label` up to 18. `targets` 1 to 3 (exactly 1 in `filter` mode), labels up to 18 / 14 / 11 chars for 1 / 2 / 3 targets. `reject` up to 20. `downAs` is `"cross"` (default) or `"cut"`. Cue order: `source.cue`, `middle.cue`, each target's `cue`, then `cues.start` (orbs start; default: once the boxes are drawn) and `cues.burst` (traffic spikes: denser orbs, and drops in `filter` mode). Timing rule for every animated scene: say each motion cue (`start`, `burst`, `down`) and name each traffic target in the first 60% of the narration, so the motion has time to play. Orbs only go to targets already on the board. A target without a cue is drawn at an even spread, which can be before the source. The validator warns past 60%.

## meter

A big number counts up while a sketched bar fills. With a `limit`, a red line marks it; the number and the part of the bar past the line turn red. Use it for "it grows past what the system can take": requests per minute against a limit, memory against RAM, latency against a target, cost.

```json
{
  "type": "meter",
  "title": "Too many, too fast",
  "narration": "This minute your app made one hundred forty two calls. The server allows one hundred. Every call past that line gets rejected.",
  "label": "requests this minute",
  "to": 142,
  "limit": 100,
  "limitLabel": "limit 100",
  "note": "Every call past 100 gets a 429.",
  "cues": { "start": "one", "limit": "allows", "note": "every" }
}
```

Optional `icon`: what is being loaded (a `server`, a `database`, a `coin` for cost). It turns red when the count passes the limit.

Without a `limit` the bar ends full. The counter shows as many decimals as the most precise of `from`, `to` and `limit`, so `"from": 0.4, "to": 2.5, "unit": "s"` counts 0.4s, 1.6s, 2.5s.

`label` up to 40 chars. `to` (required) and `from` (default 0) are numbers; the count runs from `start` for about 1.5 to 2.5 seconds. `unit` up to 6 chars ("%", "ms", "k", " GB"); the number plus unit must fit in 9 characters, so write 2,400,000 as `"to": 2.4, "unit": "M"`. `limit` is a number, `limitLabel` up to 18 chars (default "limit N"). `note` up to 60 chars on a sticky. Cue keys: `start`, `limit`, `note`.

## array

A row of up to 10 cells that an algorithm walks through. Each step, on its cue, moves the blue bracket over the cells still in play (the rest go grey), points an arrow at one or two cells and writes one short line under the row. Use it for binary search, two pointers, sliding windows, a linear scan, a hash table's buckets: any idea that is "which cells do we still look at".

```json
{
  "type": "array",
  "title": "Halve it every time",
  "label": "Find 23",
  "icon": "search",
  "values": [2, 5, 8, 12, 16, 23, 38, 56, 72, 91],
  "steps": [
    { "from": 0, "to": 9, "mark": 4, "markLabel": "middle", "say": "16 is too small", "cue": "middle" },
    { "from": 5, "to": 9, "mark": 7, "markLabel": "middle", "say": "56 is too big", "cue": "big" },
    { "from": 5, "to": 6, "mark": 5, "tone": "found", "say": "found it in 3 checks", "cue": "found" }
  ],
  "note": "Each check throws away half",
  "narration": "Look at the middle first. Sixteen is too small, so the left half is gone. Fifty six is too big. Then twenty three, found in three checks.",
  "cues": { "array": "Look", "note": "three" }
}
```

Add `"reveal": true` to keep each cell empty until a step points at it or past it: a reply written token by token, a queue filling up, a list being built. The whole row uses one text size, set by the longest value.

`values` 3 to 10 numbers or strings, up to 4 chars each (3 with more than 8 cells). `steps` 1 to 6, each with `from` and `to` (cell indexes, 0-based, of the range still in play; leave them out to keep the last range), `mark` (one index, or two like `[0, 9]` for two pointers), `markLabel` up to 12 chars under the arrow (two pointers: `"left/right"`), `say` up to 34 chars, `tone` `"found"` (the cell fills blue) or `"miss"` (red cross) and a `cue`. `label` up to 26 chars at the top with an optional `icon`. `note` up to 60 chars on a sticky. Cue keys: `array`, each step's `cue`, `note`. Spread the steps over the narration: one step every sentence or so, so each move gets a second on screen.

## ring

Servers and keys on one circle. Each key belongs to the next server clockwise, drawn as a blue arc from the key to its server. Steps add or remove a server on their cue; the arcs of the keys that change owner swing to the new server in red for a moment, so the viewer sees exactly which keys moved. Use it for consistent hashing, hash rings, round robin, anything that goes round.

```json
{
  "type": "ring",
  "title": "Add one server",
  "servers": [
    { "label": "Cache 1", "at": 0, "cue": "three" },
    { "label": "Cache 2", "at": 120 },
    { "label": "Cache 3", "at": 240 }
  ],
  "keys": [
    { "label": "photo 7", "at": 40, "cue": "photos" },
    { "label": "photo 42", "at": 160 },
    { "label": "photo 99", "at": 200 },
    { "label": "photo 3", "at": 300 }
  ],
  "steps": [{ "add": { "label": "Cache 4", "at": 180 }, "say": "only photo 42 moves", "cue": "add" }],
  "note": "A new server takes one slice",
  "narration": "Three caches sit on the ring, and each of the photos walks clockwise to the next one. Now add a fourth cache. Only one photo moves.",
  "cues": { "ring": "ring", "note": "only" }
}
```

`at` is an angle: 0 is the top, 90 the right, 180 the bottom, clockwise. Keep everything at least 22 degrees apart so labels do not overlap; the validator warns. `servers` 1 to 5 and `keys` 1 to 6, labels up to 10 chars, optional server `icon` (default `server`). `steps` 1 to 3, each `{ "add": { "label", "at" } }` or `{ "remove": <server index> }` with an optional `say` (up to 34 chars) and a `cue`. Servers added by a step are blue. `note` up to 60 chars. Cue keys: `ring`, each server's and key's `cue`, each step's `cue`, `note`.

## bars

2 to 5 labelled bars that grow on their cues while their values count up. One can be picked: it turns blue with a pulse. Use it for probabilities (which next word wins), market shares, sizes, "which is biggest".

```json
{
  "type": "bars",
  "title": "Every word gets a score",
  "label": "Chai is best with...",
  "unit": "%",
  "bars": [
    { "label": "milk", "value": 41, "cue": "milk" },
    { "label": "ginger", "value": 22, "cue": "ginger" },
    { "label": "rusk", "value": 14, "cue": "rusk" },
    { "label": "others", "value": 23, "cue": "rest" }
  ],
  "pick": 0,
  "narration": "The model gives milk forty one percent, ginger twenty two, rusk fourteen, and the rest share what is left. Then it picks milk.",
  "cues": { "pick": "picks" }
}
```

`label` up to 40 chars above the bars. Bar `label` up to 14 chars (10 with an `icon`), `value` a number, `tone` `"accent"` (blue) or `"bad"` (red). `unit` up to 4 chars. `pick` is a bar index. `note` up to 60 chars. Cue keys: `label`, each bar's `cue`, `pick`, `note`.

## screen

A sketched browser window or phone showing the moment the viewer has lived: an error page, an order screen, a notification, a dashboard. Up to 5 rows of content appear on their cues; a row can be `bad` (red with a cross), `good` (blue with a tick) or `accent` (highlighted). An optional status pill pops at the bottom, and an optional red note points at the screen from below. Use it for the opening scenario, the failure, and the same scenario fixed at the end.

```json
{
  "type": "screen",
  "title": "Sale starts at 12:00",
  "device": "phone",
  "app": "ShopKart",
  "narration": "Say it's a Diwali sale on a shopping app. At noon, two lakh people tap Buy Now in the same second. Most of them get an error.",
  "rows": [
    { "text": "Diwali sale is live", "cue": "sale" },
    { "text": "iPhone 16 at 40% off", "tone": "accent", "cue": "noon" },
    { "text": "Buy now: failed", "tone": "bad", "cue": "error" }
  ],
  "status": "Too many requests",
  "note": "2 lakh taps in one second",
  "cues": { "card": "say", "status": "most", "note": "two" }
}
```

`device` is `"browser"` (default, `app` is the URL, up to 28 chars) or `"phone"` (`app` is the app name, up to 18). `rows` 1 to 5, text up to 34 chars in a browser and 20 on a phone; a browser with a `status` holds 4 rows. `tone`: `normal`, `good`, `bad` or `accent`. A row's `icon` replaces its dot with a small picture (`robot` for a bot, `user` for a shopper, `cart`). `status` up to 26 chars, `statusTone` `"bad"` (default, red) or `"good"` (blue). `note` up to 36 chars, red by default; set `"noteTone": "good"` for a note that is a plain fact or good news ("Busiest hour of the week"), so red stays for problems. Cue keys, in order: `card`, each row's `cue`, `status`, `note`. Use real-feeling names, but don't put a real company's logo-style branding on a screen that shows it failing; a made-up shop name is fine.

## uses

Two to four cards, each a real product or company and what it uses the idea for. The first card is drawn in blue. Use it as the second-to-last scene to answer "where would I actually see this?".

```json
{
  "type": "uses",
  "title": "Where you've met it",
  "narration": "GitHub gives each user five thousand API calls an hour. Twitter caps how many posts you can read. And your bank's OTP page stops you after a few tries.",
  "items": [
    { "name": "GitHub", "use": "5,000 API calls an hour", "icon": "code", "cue": "github" },
    { "name": "X (Twitter)", "use": "caps posts you can read", "icon": "message", "cue": "twitter" },
    { "name": "Bank OTP", "use": "blocks after a few tries", "icon": "bank", "cue": "bank" }
  ]
}
```

`items` 2 to 4: `name` up to 20 chars, `use` up to 36. Each item has its own `cue` and an `icon` for what the product is or does (generic pictures, never logos: `code` for GitHub, `card` for a payments company, `video` for Netflix, `bank` for a bank). Every fact on a card must be true; check numbers with web search when you can.

## analogy

The analogy, drawn. Two or three rows: the everyday thing on the left, the tech part it stands for on the right, joined by an arrow that a marker dot travels along. Use it right after `define` (or instead of `define`'s `analogy` sticky) whenever the analogy has parts that map: a bouncer is the rate limiter, guests are requests, the club is the server.

```json
{
  "type": "analogy",
  "title": "Like a bouncer",
  "narration": "Think of a bouncer at a club door. He's your rate limiter. Guests are your requests. The club is your server, and it never gets too packed.",
  "left": "At a club",
  "right": "On ShopKart",
  "pairs": [
    { "from": { "icon": "guard", "label": "Bouncer", "cue": "bouncer" }, "to": { "icon": "funnel", "label": "Rate limiter", "cue": "limiter" } },
    { "from": { "icon": "users", "label": "Guests", "cue": "guests" }, "to": { "icon": "phone", "label": "Requests", "cue": "requests" } },
    { "from": { "icon": "house", "label": "The club", "cue": "club" }, "to": { "icon": "server", "label": "Your server", "cue": "server" } }
  ]
}
```

`pairs` 2 or 3; each side needs an `icon` and a `label` up to 18 chars. `left` and `right` are optional column headings up to 20 chars. `note` up to 60 chars on a sticky, only with 2 pairs. Cue order: the first pair's `from` then `to`, then the next pair, then `note`. Write the narration so each everyday thing is said just before its tech match ("Think of a bouncer. He's your rate limiter."). More examples: Docker is a shipping container (`ship` to `server`, `box` to `container`, `truck` to `laptop`; the two sides of a pair are always different icons); Kafka is a group chat (`message` to `book`, `users` to `server`); a connection pool is a bike rental stand (`bike` to `plug`, `users` to `server`).

---

## clip

A real video clip, full screen, used as is by default (no crop, no edits, `zoom: [1, 1]`; see hook-stealing.md): the borrowed viral hook that opens the reel, a callback to it in the middle, or the ending loop. Read `references/hook-stealing.md` first. The build cuts the clip with ffmpeg (keeping its own sound), so the scene only draws on top of it: stamps, heart marks, a slow push-in, and a zoom into the next scene.

```json
{
  "type": "clip",
  "title": "Helicopter helicopter",
  "clip": "/Users/me/channel/04-like-counter/hook-clip.mp4",
  "preroll": 4.5,
  "edit": [{ "play": [0, 4.5] }, { "freeze": 4.45, "for": 30 }],
  "narration": "Ruko ruko, helicopter ginne mein fail ho aur Meta ka 50 LPA interview yahi poochta hai, 10 lakh likes ek second mein, ginoge kaise?",
  "zoom": [1, 1.15],
  "origin": [540, 900],
  "pops": [
    { "text": "META: 50 LPA", "cue": "50", "tone": "red", "y": 260 },
    { "text": "10 LAKH LIKES/SEC", "cue": "likes", "tone": "yellow", "y": 490, "size": 84, "rot": 4 }
  ],
  "marks": [{ "icon": "heart", "cue": "ginoge", "points": [[540, 20], [536, 180], [536, 340]], "size": 130 }],
  "sfx": [{ "kind": "scratch", "at": 4.42 }]
}
```

Fields:

- `clip` (required): path of the video file. A clip scene's time runs from the scene start; `at` values are seconds from there.
- `preroll`: seconds the clip plays alone, with its sound at full volume, before the voice starts. 3 to 6 on the opening clip; 0 on callbacks.
- `edit`: the clip's timeline, in order. `{"play": [a, b]}` plays source seconds a to b with sound. `{"rewind": [a, b], "over": s}` plays from a back to b (a > b) in s seconds, silent. `{"freeze": t, "for": s}` holds the frame at source second t, silent. After the last step the final frame is held to the end of the scene. Default: play from 0.
- `crop`: `[top, bottom]` fractions of the height to keep, for example `[0, 0.5]` for the gameplay half of a split-screen reel (drops the facecam). `fit`: `"cover"` (default, fills the frame) or `"blur"` (the whole crop over a blurred copy of itself; use it for a wide shot so nothing important is cut off).
- `clipVolume` (default 1) before the voice, `duck` (default 0.15) times that while the voice talks. A frozen or rewinding clip is silent anyway. Use `duck: 0.35` on a callback whose sound is the joke.
- `pops`: stamps, up to 18 characters: `text`, `cue` or `at`, `tone` (`red` for money and stakes, `yellow` for the question or scale, `blue` for the concept name, `white` for a time or place), `y` (top edge in px, 0 to 1920), `x` (centre, default 540), `size` (default 110), `rot` (degrees, default -5), `until` (seconds; hide it so a later stamp can use the space). Each lands with a stamp sound.
- `marks`: icons popped over points in the frame, one after another: `{"icon": "heart", "cue": "...", "points": [[x, y], ...], "size": 130}`. Points are in 1080x1920 px of the cropped frame; read them off a gridded frame grab (`ffmpeg ... -vf scale=540:960,drawgrid=w=54:h=96:c=red@0.5`, then double them).
- `sfx`: extra sounds: `{"kind": "scratch" | "rewind" | "stamp" | "pop" | "whoosh" | "tick", "at": s}` or with `cue`.
- `grey`: `{"at": s}` or `{"cue": "..."}` drains the colour (the "this is serious now" beat after a rewind).
- `zoom`: `[from, to]` scale over the scene (default `[1, 1.08]`), around `origin` `[x, y]`. `exit`: `"zoom"` (default) pushes into the frame and fades to the board at the end; `"none"` for the last scene.

Captions over a clip get white backgrounds so they read over video. Keep stamps away from the caption band (y 1380 to 1530) and from the clip's own on-screen text.

## Icons

Every `icon` field takes one of these names. `references/icons.jpg` shows them all; look at it once before choosing. The validator rejects unknown names and suggests the closest.

| Group | Icons |
|---|---|
| People | `user`, `users`, `guard`, `chef`, `brain`, `contacts` |
| Devices | `laptop`, `phone`, `desktop`, `server`, `database`, `cpu`, `robot`, `headphones`, `gamepad` |
| Software | `browser`, `file`, `copy`, `folder`, `code`, `terminal`, `layers`, `checklist`, `book`, `bookmark`, `queue` |
| Containers and transport | `container`, `box`, `ship`, `crane`, `truck`, `car`, `bike`, `cart`, `tap`, `bucket` |
| Places | `road`, `mailbox`, `store`, `warehouse`, `bank`, `house`, `door`, `cloud`, `globe`, `pin`, `network`, `wifi` |
| Security and money | `lock`, `key`, `shield`, `idcard`, `card`, `coin`, `ticket` |
| Messages and states | `mail`, `message`, `megaphone`, `bell`, `clock`, `hourglass`, `calendar`, `chart`, `bolt`, `fire`, `warning`, `bug`, `bulb`, `search`, `star`, `heart`, `signal`, `video`, `photo` |
| Tools and actions | `gear`, `wheel`, `plug`, `balance`, `funnel`, `trash`, `upload`, `download`, `sync`, `rocket`, `food`, `scissors`, `split`, `tag`, `dice` |
| Shapes | `tree` (a data tree: root and children), `ring` (nodes on a circle: a hash ring, a round robin) |

Pick the icon a beginner would draw for the thing: a request is a `mail` or `phone` tap, a cache is a `bolt`, a log is a `book`, an offset is a `bookmark`, a load balancer is a `balance`, a queue is a `queue`, an image is `layers`, a registry is a `warehouse`, a replica is a `copy`, a pod is a `box`, a broadcast is a `megaphone`, AI is a `brain`, a crash is `fire`, a slow thing is an `hourglass`, a lookup or address book (DNS) is `contacts`, an address, label or key is a `tag`, a hierarchy or index is a `tree`, sharding or splitting is `split`, cutting or pruning is `scissors`, randomness or sampling is `dice`, a hash ring is `ring`. A server that died is `server` with `"tone": "bad"` on a node or `"iconTone": "bad"` on a hook. Icons are generic drawings: never try to draw a company logo, and name the product in the label instead. A real logo image goes only in the hook, through its `logo` field.

| Scene | Icon fields |
|---|---|
| hook | `icon` |
| define | `icon`, `analogyIcon` |
| stat, meter | `icon` |
| list | `items[].icon` |
| takeaway | `recap[].icon` |
| flow, cycle | `nodes[].icon` |
| cluster | `groups[].icon`, `groups[].items[].icon` |
| compare | `left.icon`, `right.icon` |
| traffic | `source.icon`, `middle.icon`, `targets[].icon` |
| screen | `rows[].icon` |
| uses | `items[].icon` |
| analogy | `pairs[].from.icon`, `pairs[].to.icon` (required) |
| array | `icon` (next to the label) |
| ring | `servers[].icon` |
| bars | `bars[].icon` |

---

## Limits at a glance

| Type | Main limits |
|---|---|
| stage | 1 to 8 nodes, label 18, box text 22, phone text 14, chip 24, crowd 2 to 30, queue 3 to 12, zoom 0.85 to 1.3 |
| hook | big 8, annotation 20, note 60 |
| define | term 20, definition 110, examples 3 x 16, analogy 70 |
| stat | value 7, label 40, note 60 |
| list | 2 to 5 items x 34 |
| takeaway | line 120, key 50, checks 3 x 20 (34 without cta; 2 with a recap), cta 30, recap 2 to 4 x 16 (12 with 4) |
| flow | 2 to 5 nodes, label 18, sub 24, links 22 (14 with 4+ nodes) |
| cluster | 1 to 3 groups, label 22, 1 to 6 items x 12 |
| cycle | 3 to 4 nodes, label 14, center 16 |
| compare | title 16, 1 to 4 points x 24, verdict 60 |
| code | 1 to 12 lines x 38 |
| bucket | label 22, capacity 3 to 12, in 16, out 10, reject 18, refill 24 |
| traffic | source 16, middle 18, 1 to 3 targets x 18/14/11, reject 20 |
| meter | label 40, number + unit 9, limitLabel 18, note 60 |
| screen | app 28 (phone 18), 1 to 5 rows x 34 (phone 20), status 26, note 36 |
| uses | 2 to 4 items, name 20, use 36 |
| analogy | 2 to 3 pairs, label 18, left/right 20, note 60 (2 pairs only) |
| array | 3 to 10 values x 4 (3 above 8 cells), 1 to 6 steps, say 34, markLabel 12, label 26, note 60 |
| ring | 1 to 5 servers, 1 to 6 keys, labels 10, 1 to 3 steps, say 34, note 60 |
| bars | 2 to 5 bars, label 14 (10 with icon), unit 4, label 40, note 60 |
| clip | pops 18 chars, preroll 0 to 8 s |

`tools/validate.mjs` enforces all of these and explains each failure.
