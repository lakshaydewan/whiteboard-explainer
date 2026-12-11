#!/usr/bin/env node
// Checks a script.json before any audio or rendering. Every limit here matches
// what the scene layouts can hold without overflowing, so a script that passes
// renders cleanly. Usage: node tools/validate.mjs videos/<slug>/script.json
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("usage: node tools/validate.mjs <script.json>");
  process.exit(2);
}
let doc;
try {
  doc = JSON.parse(fs.readFileSync(file, "utf8"));
} catch (e) {
  console.error(`ERROR cannot read ${file} as JSON: ${e.message}`);
  process.exit(1);
}

const errors = [];
const warns = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warns.push(`${where}: ${msg}`);
const str = (v) => typeof v === "string" && v.trim().length > 0;
const words = (s) => (s || "").trim().split(/\s+/).filter(Boolean);
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const text = (where, v, max, { required = true, min = 1 } = {}) => {
  if (v === undefined || v === null || v === "") {
    if (required) err(where, "is required");
    return;
  }
  if (typeof v !== "string") return err(where, "must be a string");
  if (v.length < min) err(where, `is too short (min ${min} chars)`);
  if (v.length > max) err(where, `is ${v.length} chars, max ${max}: "${v}"`);
};
const arr = (where, v, min, max) => {
  if (!Array.isArray(v)) return err(where, "must be an array"), false;
  if (v.length < min || v.length > max) err(where, `needs ${min} to ${max} entries, has ${v.length}`);
  return true;
};
const itemText = (x) => (typeof x === "string" ? x : x && (x.text ?? x.label));

// Icon names come straight from the engine's icon set, so the list can never drift.
const ICON_SRC = fs.readFileSync(new URL("../src/ui/Icons.tsx", import.meta.url), "utf8");
const ICONS = [...ICON_SRC.slice(ICON_SRC.indexOf("export const ICONS"), ICON_SRC.indexOf("export const ICON_NAMES")).matchAll(/^  ([a-z]+): /gm)].map((m) => m[1]);
const near = (name) => {
  const d = (a, b) => {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  };
  return ICONS.map((n) => [n, d(name, n)]).sort((a, b) => a[1] - b[1]).slice(0, 3).map((x) => x[0]);
};
// Every "icon" or "analogyIcon" value anywhere inside a scene, with its path.
const iconsIn = (v, path, out = []) => {
  if (Array.isArray(v)) v.forEach((x, j) => iconsIn(x, `${path}[${j}]`, out));
  else if (v && typeof v === "object")
    for (const [k, x] of Object.entries(v)) {
      if ((k === "icon" || k === "analogyIcon") && x !== undefined) out.push([`${path}.${k}`, x]);
      else if (k !== "cues") iconsIn(x, `${path}.${k}`, out);
    }
  return out;
};

// --- video level
if (!/^[a-z0-9][a-z0-9-]{2,40}$/.test(doc.slug || "")) err("slug", 'must be lowercase letters, numbers and dashes, like "kubernetes-basics"');
text("title", doc.title, 40);
text("topic", doc.topic, 24);
text("coverNote", doc.coverNote, 40, { required: false });
if (!doc.post || !str(doc.post.caption)) err("post.caption", "is required (the Instagram caption)");
else if (doc.post.caption.length > 600) warn("post.caption", "is long; keep it under 600 chars");
if (!doc.post || !Array.isArray(doc.post.hashtags) || doc.post.hashtags.length < 3) err("post.hashtags", "needs 3 to 12 hashtags");

// The glossary: every term a beginner might not know, with the plain words used to explain it.
// Writing it forces the script to explain each buzzword before relying on it.
if (!Array.isArray(doc.terms) || doc.terms.length === 0) warn("terms", 'list the jargon this video uses, like [{ "term": "partition", "plain": "one slice of a topic, stored on one server" }]. Every term must be explained in the narration the first time it is said');
const TYPES = ["hook", "define", "stat", "list", "takeaway", "flow", "cluster", "cycle", "compare", "code", "bucket", "traffic", "meter", "screen", "uses", "analogy", "array", "ring", "bars", "clip", "stage"];
const scenes = doc.scenes;
if (arr("scenes", scenes, 5, doc.audio ? 18 : 16)) {
  if (!["hook", "stat", "define", "meter", "screen", "clip", "stage"].includes(scenes[0]?.type)) err("scenes[0]", "the first scene must be a hook, stat, meter, screen, define, stage or clip scene");
  const lastReal = scenes[scenes.length - 1]?.type === "clip" ? scenes[scenes.length - 2] : scenes[scenes.length - 1];
  if (lastReal?.type !== "takeaway") err(`scenes[${scenes.length - 1}]`, "the last scene must be a takeaway scene (a short clip callback may follow it)");
  let total = 0;
  let spokenTotal = 0;
  scenes.forEach((s, i) => {
    const w = `scenes[${i}] (${s.type})`;
    if (!TYPES.includes(s.type)) return err(w, `unknown type "${s.type}". Use one of: ${TYPES.join(", ")}`);
    text(`${w}.title`, s.title, 34, { min: 3 });
    text(`${w}.step`, s.step, 18, { required: false });
    if (s.logo !== undefined && s.type !== "hook") warn(`${w}.logo`, "only the hook scene shows a logo; it is ignored here");
    if (!str(s.narration)) return err(`${w}.narration`, "is required");
    const n = words(s.narration).length;
    total += n;
    // "3.12" is read as four words and "3,000" as two, so count numbers the way the voice says them.
    spokenTotal += n + words(s.narration).reduce((a, x) => {
      const d = x.match(/\d[\d,]*(?:\.(\d+))?/);
      return a + (!d ? 0 : d[1] ? 1 + d[1].length : d[0].replace(/,/g, "").length > 1 ? 1 : 0);
    }, 0);
    if (n < 6) err(`${w}.narration`, `has ${n} words; a scene needs at least 6`);
    if (n > 50) err(`${w}.narration`, `has ${n} words, max 50. Split it into two scenes`);
    else if (n > 36) warn(`${w}.narration`, `has ${n} words; scenes over 36 words feel slow. Split it into two scenes with two pictures`);
    if (i === 0 && n > 22 && s.type !== "clip" && !doc.audio) warn(`${w}.narration`, `the hook has ${n} words; keep it under 22 so the first cut comes within 6 seconds`);
    if (/[—–]/.test(s.narration)) err(`${w}.narration`, "contains a dash character; use a comma or a full stop (TTS pauses oddly on dashes)");
    if (/[()\[\]{}*_#`]/.test(s.narration)) err(`${w}.narration`, "contains brackets or markdown symbols; narration is read aloud, write it as speech");

    const spoken = words(s.narration).map(norm);
    const cueOk = (where, cue) => {
      if (cue === undefined || cue === null) return;
      if (!str(cue)) return err(where, "cue must be a word from the narration");
      const parts = cue.split(/\s+/).map(norm).filter(Boolean);
      const hit = spoken.some((_, k) => parts.every((p, j) => spoken[k + j] && spoken[k + j].startsWith(p)));
      if (!hit) err(where, `cue "${cue}" is not in this scene's narration, so the cut would not line up with the voice`);
    };
    for (const [k, v] of Object.entries(s.cues || {})) cueOk(`${w}.cues.${k}`, v);
    // Animated scenes need narration time after their motion starts. A start or burst cue said in the
    // last third leaves the board still (or the burst unseen) for most of the scene.
    const cuePos = (cue) => {
      if (!str(cue)) return -1;
      const parts = cue.split(/\s+/).map(norm).filter(Boolean);
      return spoken.findIndex((_, k) => parts.every((p, j) => spoken[k + j] && spoken[k + j].startsWith(p)));
    };
    if (["bucket", "traffic", "meter", "array", "ring"].includes(s.type) && spoken.length) {
      for (const key of ["start", "burst", "down"]) {
        const at = cuePos(s.cues?.[key]);
        if (at >= 0 && at / spoken.length > 0.6) warn(`${w}.cues.${key}`, `"${s.cues[key]}" comes ${Math.round((at / spoken.length) * 100)}% of the way through the narration, so the motion has little time to play. Say it in the first 60%`);
      }
      // Orbs only travel to targets already drawn, so a target named late sits empty for most of the scene.
      if (s.type === "traffic")
        (s.targets || []).forEach((x, j) => {
          const at = cuePos(x?.cue);
          if (at >= 0 && at / spoken.length > 0.6) warn(`${w}.targets[${j}].cue`, `"${x.cue}" comes ${Math.round((at / spoken.length) * 100)}% of the way through the narration, so its orbs only play in the last part of the scene. Name every target in the first 60%`);
        });
    }
    const cueItems = (list, key) => (list || []).forEach((x, j) => x && typeof x === "object" && cueOk(`${w}.${key}[${j}].cue`, x.cue));

    // Elements are drawn in a fixed order per scene type, and each cue is searched for after the
    // previous one. A cue said earlier than the one before it still works, but its element pops in
    // early and out of order, so flag it.
    const C = s.cues || {};
    const each = (list) => (Array.isArray(list) ? list.map((x) => (x && typeof x === "object" ? x.cue : undefined)) : []);
    const order = {
      hook: [C.annotation, C.note], // the big word is drawn first whatever its cue
      define: [C.term, C.definition, ...each(s.examples), C.analogy],
      stat: [C.value, C.label, C.note],
      list: each(s.items),
      takeaway: [C.line, C.key, C.cta], // checks match anywhere
      flow: each(s.nodes),
      cluster: [C.label, ...each(s.groups)],
      cycle: each(s.nodes), // center matches anywhere
      compare: [C.left, C.right, C.verdict],
      code: [C.card, C.highlight, C.note],
      bucket: [C.bucket, C.start, C.burst],
      traffic: [s.source?.cue, s.middle?.cue, ...each(s.targets), C.start, C.burst],
      meter: [C.start, C.limit, C.note],
      screen: [C.card, ...each(s.rows), C.status, C.note],
      uses: each(s.items),
      array: [C.array, ...each(s.steps), C.note],
      ring: [C.ring, ...each(s.servers), ...each(s.keys), ...each(s.steps), C.note],
      bars: [C.label, ...each(s.bars), C.pick, C.note],
      analogy: [...(Array.isArray(s.pairs) ? s.pairs.flatMap((p) => [p?.from?.cue, p?.to?.cue]) : []), C.note],
    }[s.type] || [];
    // The first thing on the board appears on its cue word; until then the board is empty. Past about
    // a quarter of the narration that is seconds of blank board, which the storyboard cannot show.
    if (s.type !== "hook" && str(order[0]) && spoken.length) {
      const at = cuePos(order[0]);
      if (at >= 0 && at / spoken.length > 0.3) warn(w, `the first element's cue "${order[0]}" comes ${Math.round((at / spoken.length) * 100)}% of the way through the narration, so the board is empty until then. Cue it on a word in the first sentence`);
    }
    let cursor = 0;
    for (const cue of order) {
      if (!str(cue)) continue;
      const parts = cue.split(/\s+/).map(norm).filter(Boolean);
      const at = (from) => {
        for (let k = from; k < spoken.length; k++) if (parts.every((p, j) => spoken[k + j] && spoken[k + j].startsWith(p))) return k;
        return -1;
      };
      const k = at(cursor);
      if (k >= 0) cursor = k + 1;
      else if (at(0) >= 0) warn(w, `cue "${cue}" is spoken before the previous element's cue, so it will appear early and out of order. Pick a later word or reorder the narration`);
    }

    switch (s.type) {
      case "hook":
        text(`${w}.big`, s.big, 8);
        text(`${w}.annotation`, s.annotation, 20, { required: false });
        text(`${w}.note`, s.note, 60, { required: false });
        if (s.iconTone !== undefined && s.iconTone !== "bad") err(`${w}.iconTone`, 'must be "bad" (draws the icon red and crossed out) or left out');
        if (s.logo !== undefined) {
          // A company logo image the person supplied (PNG or SVG), shown above the big word.
          if (!str(s.logo)) err(`${w}.logo`, "must be the path of an image file");
          else {
            const lp = s.logo.startsWith("/") ? s.logo : new URL(s.logo, new URL(".", "file://" + fs.realpathSync(file))).pathname;
            if (!fs.existsSync(lp)) err(`${w}.logo`, `file not found: ${lp}`);
            else if (!/\.(png|svg|jpe?g|webp)$/i.test(lp)) err(`${w}.logo`, "must be a PNG, SVG, JPG or WebP file");
          }
        }
        break;
      case "define":
        text(`${w}.term`, s.term, 20);
        text(`${w}.definition`, s.definition, 110);
        if (s.examples !== undefined && arr(`${w}.examples`, s.examples, 1, 3)) s.examples.forEach((x, j) => text(`${w}.examples[${j}]`, itemText(x), 16));
        text(`${w}.analogy`, s.analogy, 70, { required: false });
        cueItems(s.examples, "examples");
        break;
      case "stat":
        text(`${w}.value`, s.value, 7);
        text(`${w}.label`, s.label, 40);
        text(`${w}.note`, s.note, 60, { required: false });
        break;
      case "list":
        if (arr(`${w}.items`, s.items, 2, 5)) s.items.forEach((x, j) => text(`${w}.items[${j}]`, itemText(x), 34));
        if (s.style && !["check", "number", "cross"].includes(s.style)) err(`${w}.style`, 'must be "check", "number" or "cross"');
        cueItems(s.items, "items");
        break;
      case "takeaway":
        if (s.recap !== undefined && arr(`${w}.recap`, s.recap, 2, 4)) {
          s.recap.forEach((x, j) => {
            if (!x || !str(x.icon)) err(`${w}.recap[${j}].icon`, "is required");
            text(`${w}.recap[${j}].label`, x?.label, s.recap.length === 4 ? 12 : 16, { required: false });
            if (x && x.tone !== undefined && x.tone !== "bad") err(`${w}.recap[${j}].tone`, 'must be "bad" (red, crossed out) or left out');
          });
          cueItems(s.recap, "recap");
          if (Array.isArray(s.checks) && s.checks.length > 2) err(`${w}.checks`, "with a recap there is room for 2 checks at most");
        }
        text(`${w}.line`, s.line, 120);
        text(`${w}.key`, s.key, 50);
        if ((s.line || "").length + (s.key || "").length > 160) err(`${w}`, "line + key is over 160 chars");
        if (s.checks !== undefined && arr(`${w}.checks`, s.checks, 1, 3)) s.checks.forEach((x, j) => text(`${w}.checks[${j}]`, itemText(x), s.cta ? 20 : 34));
        (Array.isArray(s.checks) ? s.checks : []).forEach((x, j) => { if (x && typeof x === "object" && x.tone !== undefined && !["good", "bad"].includes(x.tone)) err(`${w}.checks[${j}].tone`, `must be "good" or "bad", got "${x.tone}"`); });
        text(`${w}.cta`, s.cta, 30, { required: false });
        // The line on the board should be what the voice says, or the viewer reads one thing and hears another.
        if (str(s.line)) {
          const content = words(s.line).map(norm).filter((x) => x.length > 3);
          const said = new Set(spoken.map((x) => x.slice(0, 5)));
          const miss = content.filter((x) => !said.has(x.slice(0, 5)));
          if (!doc.audio && content.length >= 3 && miss.length / content.length > 0.5) warn(`${w}.line`, `most of the line is not in the narration (${miss.join(", ")}). Put the same sentence on the board that the voice says`);
        }
        cueItems(s.checks, "checks");
        break;
      case "flow":
        if (arr(`${w}.nodes`, s.nodes, 2, 5))
          s.nodes.forEach((x, j) => {
            text(`${w}.nodes[${j}].label`, x?.label, 18);
            text(`${w}.nodes[${j}].sub`, x?.sub, 24, { required: false });
          });
        if (s.links !== undefined && arr(`${w}.links`, s.links, 0, Math.max(0, (s.nodes || []).length - 1)))
          s.links.forEach((x, j) => text(`${w}.links[${j}]`, x, (s.nodes || []).length >= 4 ? 14 : 22, { required: false }));
        cueItems(s.nodes, "nodes");
        break;
      case "cluster":
        text(`${w}.label`, s.label, 20);
        if (arr(`${w}.groups`, s.groups, 1, 3))
          s.groups.forEach((g, j) => {
            text(`${w}.groups[${j}].label`, g?.label, 22);
            if (arr(`${w}.groups[${j}].items`, g?.items, 1, 6)) {
              g.items.forEach((x, k) => text(`${w}.groups[${j}].items[${k}]`, itemText(x), 12));
              const chars = g.items.map(itemText).join("").length + g.items.filter((x) => x && x.icon).length * 4;
              if (chars > (g.icon ? 44 : 56)) err(`${w}.groups[${j}].items`, "too much for one group row; shorten the items or drop some icons");
            }
          });
        cueItems(s.groups, "groups");
        break;
      case "cycle":
        if (arr(`${w}.nodes`, s.nodes, 3, 4))
          s.nodes.forEach((x, j) => {
            text(`${w}.nodes[${j}].label`, x?.label, 14);
            text(`${w}.nodes[${j}].sub`, x?.sub, 18, { required: false });
          });
        text(`${w}.center`, s.center, 16, { required: false });
        cueItems(s.nodes, "nodes");
        break;
      case "compare":
        for (const side of ["left", "right"]) {
          const v = s[side];
          if (!v) {
            err(`${w}.${side}`, "is required");
            continue;
          }
          text(`${w}.${side}.title`, v.title, 16);
          if (arr(`${w}.${side}.points`, v.points, 1, 4)) v.points.forEach((x, j) => text(`${w}.${side}.points[${j}]`, x, 24));
          if (v.tone && !["good", "bad", "neutral"].includes(v.tone)) err(`${w}.${side}.tone`, 'must be "good", "bad" or "neutral"');
        }
        text(`${w}.verdict`, s.verdict, 60, { required: false });
        break;
      case "code":
        text(`${w}.file`, s.file, 30, { required: false });
        if (arr(`${w}.lines`, s.lines, 1, 12)) s.lines.forEach((x, j) => typeof x !== "string" ? err(`${w}.lines[${j}]`, "must be a string") : x.length > 38 && err(`${w}.lines[${j}]`, `is ${x.length} chars, max 38`));
        (s.highlight || []).forEach((h) => (!Number.isInteger(h) || h < 0 || h >= (s.lines || []).length) && err(`${w}.highlight`, `line index ${h} does not exist`));
        text(`${w}.note`, s.note, 60, { required: false });
        break;
      case "bucket":
        text(`${w}.label`, s.label, 22);
        if (s.capacity !== undefined && (!Number.isInteger(s.capacity) || s.capacity < 3 || s.capacity > 12)) err(`${w}.capacity`, "must be a whole number from 3 to 12 (how many token orbs fit in the bucket)");
        if (s.mode && !["spend", "borrow"].includes(s.mode)) err(`${w}.mode`, 'must be "spend" (tokens refill from a tap) or "borrow" (tokens come back after use)');
        text(`${w}.unit`, s.unit, 12, { required: false });
        text(`${w}.in`, s.in, 16, { required: false });
        text(`${w}.out`, s.out, 10, { required: false });
        text(`${w}.reject`, s.reject, 18, { required: false });
        text(`${w}.refill`, s.refill, 24, { required: false });
        if (!C.bucket) warn(w, 'add cues.bucket so the bucket appears when it is named');
        if (!C.burst) warn(w, "add cues.burst: the word where traffic spikes and the bucket runs dry");
        break;
      case "traffic": {
        if (s.mode && !["balance", "filter", "queue", "fanout"].includes(s.mode)) err(`${w}.mode`, 'must be "balance", "filter", "queue" or "fanout"');
        if (!s.source || !str(s.source.label)) err(`${w}.source.label`, "is required");
        else text(`${w}.source.label`, s.source.label, 16);
        if (!s.middle || !str(s.middle.label)) err(`${w}.middle.label`, "is required");
        else text(`${w}.middle.label`, s.middle.label, 18);
        const maxT = s.mode === "filter" ? 1 : 3;
        if (arr(`${w}.targets`, s.targets, 1, maxT)) {
          const lim = s.targets.length === 1 ? 18 : s.targets.length === 2 ? 14 : 11;
          s.targets.forEach((x, j) => text(`${w}.targets[${j}].label`, x?.label, lim));
        }
        text(`${w}.reject`, s.reject, 20, { required: false });
        if (s.mode === "filter" && !s.reject) warn(w, 'filter mode drops orbs in red; add "reject" to say what happens to them ("429", "blocked")');
        cueOk(`${w}.source.cue`, s.source?.cue);
        cueOk(`${w}.middle.cue`, s.middle?.cue);
        cueItems(s.targets, "targets");
        if (s.mode === "filter" && (C.down || C.up)) warn(w, 'cues.down and cues.up do nothing in "filter" mode');
        if (C.up && !C.down) warn(w, "cues.up needs a cues.down before it");
        if (s.takeover !== undefined && (!Number.isInteger(s.takeover) || s.takeover < 1 || s.takeover >= (s.targets || []).length)) err(`${w}.takeover`, `must be the index of another target (1 to ${(s.targets || []).length - 1}) that takes the first target's whole share while it is down`);
        if (s.takeover !== undefined && !C.down) warn(w, "takeover does nothing without cues.down");
        if (s.downAs !== undefined && !["cross", "cut"].includes(s.downAs)) err(`${w}.downAs`, 'must be "cross" (the first target gets a red cross) or "cut" (the line to it breaks)');
        // The first target must be on the board before it can go down, or the cross lands on an empty spot.
        if (C.down && s.targets?.[0]?.cue) {
          const d = cuePos(C.down);
          const t0 = cuePos(s.targets[0].cue);
          if (d >= 0 && t0 >= 0 && d < t0) warn(`${w}.cues.down`, `"${C.down}" is said before the first target "${s.targets[0].cue}" appears, so it goes down before it is drawn. Name the target first`);
        }
        break;
      }
      case "screen": {
        const phone = s.device === "phone";
        if (s.device && !["browser", "phone"].includes(s.device)) err(`${w}.device`, 'must be "browser" or "phone"');
        text(`${w}.app`, s.app, phone ? 18 : 28);
        if (arr(`${w}.rows`, s.rows, 1, s.status && !phone ? 4 : 5))
          s.rows.forEach((r, j) => {
            text(`${w}.rows[${j}].text`, r?.text, phone ? 20 : 34);
            if (r?.tone && !["normal", "good", "bad", "accent"].includes(r.tone)) err(`${w}.rows[${j}].tone`, 'must be "normal", "good", "bad" or "accent"');
          });
        text(`${w}.status`, s.status, 26, { required: false });
        if (s.statusTone && !["good", "bad"].includes(s.statusTone)) err(`${w}.statusTone`, 'must be "good" or "bad"');
        text(`${w}.note`, s.note, 36, { required: false });
        if (s.noteTone && !["good", "bad"].includes(s.noteTone)) err(`${w}.noteTone`, 'must be "good" (blue) or "bad" (red, the default)');
        cueItems(s.rows, "rows");
        break;
      }
      case "analogy":
        text(`${w}.left`, s.left, 20, { required: false });
        text(`${w}.right`, s.right, 20, { required: false });
        if (arr(`${w}.pairs`, s.pairs, 2, 3))
          s.pairs.forEach((p, j) => {
            for (const side of ["from", "to"]) {
              if (!p || !p[side]) {
                err(`${w}.pairs[${j}].${side}`, 'is required: { "icon": "ship", "label": "Cargo ship", "cue": "ship" }');
                continue;
              }
              if (!str(p[side].icon)) err(`${w}.pairs[${j}].${side}.icon`, "is required; the analogy scene is pictures");
              text(`${w}.pairs[${j}].${side}.label`, p[side].label, 18);
              cueOk(`${w}.pairs[${j}].${side}.cue`, p[side].cue);
            }
          });
        text(`${w}.note`, s.note, 60, { required: false });
        if (s.note && Array.isArray(s.pairs) && s.pairs.length > 2) err(`${w}.note`, "there is only room for a note with 2 pairs");
        break;
      case "uses":
        if (arr(`${w}.items`, s.items, 2, 4))
          s.items.forEach((x, j) => {
            text(`${w}.items[${j}].name`, x?.name, 20);
            text(`${w}.items[${j}].use`, x?.use, 36);
          });
        cueItems(s.items, "items");
        break;
      case "array": {
        text(`${w}.label`, s.label, 26, { required: false });
        const n = Array.isArray(s.values) ? s.values.length : 0;
        if (arr(`${w}.values`, s.values, 3, 10))
          s.values.forEach((v, j) => {
            if (typeof v !== "string" && typeof v !== "number") err(`${w}.values[${j}]`, "must be a number or a short string");
            else if (String(v).length > (n > 8 ? 3 : 4)) err(`${w}.values[${j}]`, `"${v}" is too long for a cell; use at most ${n > 8 ? 3 : 4} characters`);
          });
        if (arr(`${w}.steps`, s.steps, 1, 6))
          s.steps.forEach((st, j) => {
            const at = `${w}.steps[${j}]`;
            if (!st || typeof st !== "object") return err(at, 'must be { "from": 0, "to": 9, "mark": 4, "say": "check the middle", "cue": "middle" }');
            for (const k of ["from", "to"]) if (st[k] !== undefined && (!Number.isInteger(st[k]) || st[k] < 0 || st[k] >= n)) err(`${at}.${k}`, `must be a cell index from 0 to ${n - 1}`);
            if (Number.isInteger(st.from) && Number.isInteger(st.to) && st.from > st.to) err(at, "from is after to");
            const ms = st.mark === undefined ? [] : Array.isArray(st.mark) ? st.mark : [st.mark];
            if (ms.length > 2) err(`${at}.mark`, "at most 2 pointers");
            ms.forEach((m) => (!Number.isInteger(m) || m < 0 || m >= n) && err(`${at}.mark`, `${m} is not a cell index from 0 to ${n - 1}`));
            if (st.tone !== undefined && !["found", "miss"].includes(st.tone)) err(`${at}.tone`, 'must be "found" (blue, the answer) or "miss" (red cross)');
            text(`${at}.say`, st.say, 34, { required: false });
            text(`${at}.markLabel`, st.markLabel, 12, { required: false });
            if (!st.cue) warn(at, "add a cue so this step moves when the narration says it");
          });
        text(`${w}.note`, s.note, 60, { required: false });
        cueItems(s.steps, "steps");
        break;
      }
      case "ring": {
        const deg = (where, v) => (typeof v !== "number" || v < 0 || v >= 360) && err(where, "must be an angle from 0 to 359 (0 is the top, 90 the right, clockwise)");
        if (arr(`${w}.servers`, s.servers, 1, 5))
          s.servers.forEach((x, j) => {
            text(`${w}.servers[${j}].label`, x?.label, 10);
            deg(`${w}.servers[${j}].at`, x?.at);
          });
        if (arr(`${w}.keys`, s.keys, 1, 6))
          s.keys.forEach((x, j) => {
            text(`${w}.keys[${j}].label`, x?.label, 10);
            deg(`${w}.keys[${j}].at`, x?.at);
          });
        const placed = [...(s.servers || []), ...(s.keys || []), ...((s.steps || []).map((x) => x?.add).filter(Boolean))].map((x) => x?.at).filter((x) => typeof x === "number").sort((a, b) => a - b);
        for (let j = 1; j < placed.length; j++) if (placed[j] - placed[j - 1] < 22) { warn(w, `two things sit ${placed[j] - placed[j - 1]} degrees apart (at ${placed[j - 1]} and ${placed[j]}); keep 22 or more so their labels do not overlap`); break; }
        if (s.steps !== undefined && arr(`${w}.steps`, s.steps, 1, 3))
          s.steps.forEach((st, j) => {
            const at = `${w}.steps[${j}]`;
            if (!st || (!st.add && st.remove === undefined)) return err(at, 'needs "add": { "label", "at" } or "remove": <server index>');
            if (st.add) {
              text(`${at}.add.label`, st.add.label, 10);
              deg(`${at}.add.at`, st.add.at);
            }
            if (st.remove !== undefined && (!Number.isInteger(st.remove) || st.remove < 0)) err(`${at}.remove`, "must be a server index (0 is the first server)");
            text(`${at}.say`, st.say, 34, { required: false });
            if (!st.cue) warn(at, "add a cue so the change happens when the narration says it");
          });
        text(`${w}.note`, s.note, 60, { required: false });
        cueItems(s.servers, "servers");
        cueItems(s.keys, "keys");
        cueItems(s.steps, "steps");
        break;
      }
      case "bars": {
        text(`${w}.label`, s.label, 40, { required: false });
        if (arr(`${w}.bars`, s.bars, 2, 5))
          s.bars.forEach((b, j) => {
            text(`${w}.bars[${j}].label`, b?.label, b?.icon ? 10 : 14);
            if (typeof b?.value !== "number" || b.value < 0) err(`${w}.bars[${j}].value`, "must be a number, 0 or more");
            if (b?.tone !== undefined && !["accent", "bad"].includes(b.tone)) err(`${w}.bars[${j}].tone`, 'must be "accent" (blue) or "bad" (red)');
          });
        text(`${w}.unit`, s.unit, 4, { required: false });
        if (s.pick !== undefined && (!Number.isInteger(s.pick) || s.pick < 0 || s.pick >= (s.bars || []).length)) err(`${w}.pick`, "must be the index of a bar");
        text(`${w}.note`, s.note, 60, { required: false });
        cueItems(s.bars, "bars");
        break;
      }
      case "clip": {
        // A video clip from a file: the hook reel, or a callback to it. See references/scenes.md, clip.
        if (!str(s.clip)) err(`${w}.clip`, "is required: the path of the video file");
        else {
          const cp = s.clip.startsWith("/") ? s.clip : new URL(s.clip, new URL(".", "file://" + fs.realpathSync(file))).pathname;
          if (!fs.existsSync(cp)) err(`${w}.clip`, `file not found: ${cp}`);
        }
        if (s.edit !== undefined && !Array.isArray(s.edit)) err(`${w}.edit`, "must be a list of steps: {play: [a, b]}, {rewind: [a, b], over}, {freeze: t, for}");
        (s.edit || []).forEach((st, j) => { if (!st || !("play" in st || "rewind" in st || "freeze" in st)) err(`${w}.edit[${j}]`, "needs play, rewind or freeze"); });
        (s.pops || []).forEach((p, j) => text(`${w}.pops[${j}].text`, p?.text, 18));
        if (s.preroll !== undefined && (typeof s.preroll !== "number" || s.preroll < 0 || s.preroll > 8)) err(`${w}.preroll`, "is seconds of clip before the voice starts, 0 to 8");
        break;
      }
      case "stage": {
        // A living dot diagram; consecutive stage scenes play as one shot. references/scenes.md, stage.
        const KINDS = ["orb", "crowd", "server", "db", "box", "phone", "queue", "cube", "user", "grid", "signal", "rings", "cloud", "pipe"];
        const STATES = ["ok", "down", "busy", "active", "dim"];
        const prev = i > 0 && scenes[i - 1]?.type === "stage" ? scenes[i - 1] : null;
        const prevIds = new Set((prev?.nodes || []).map((x) => x?.id));
        const nodes = Array.isArray(s.nodes) ? s.nodes.filter((x) => x && typeof x === "object") : [];
        if (!arr(`${w}.nodes`, s.nodes, 1, 8)) break;
        const ids = new Map();
        // Sizes in px, copied from engine/src/scenes/stage.tsx.
        const ORB = { sm: 34, md: 56, lg: 80 };
        const SZ = {
          cube: { sm: 96, md: 124, lg: 160 },
          user: { sm: 48, md: 64, lg: 84 },
          grid: { sm: 18, md: 24, lg: 30 },
          signal: { sm: 70, md: 95, lg: 120 },
          rings: { sm: 32, md: 44, lg: 58 },
          cloud: { sm: 170, md: 220, lg: 280 },
          pipe: { sm: 240, md: 320, lg: 420 },
        };
        const half = (nd) => {
          const z = SZ[nd.kind]?.[nd.size ?? "md"] ?? SZ[nd.kind]?.md;
          switch (nd.kind) {
            case "orb": return [ORB[nd.size] ?? 56, ORB[nd.size] ?? 56];
            case "crowd": {
              const n = Math.max(2, Math.min(30, nd.count ?? 12));
              const cols = n <= 4 ? n : Math.ceil(Math.sqrt(n * 0.8));
              return [(cols * 62) / 2 + 6, (Math.ceil(n / cols) * 58) / 2 + 4];
            }
            case "server": return [90, 66];
            case "db": return [74, 101];
            case "cube": return [z * 0.76, z * 0.8];
            case "user": return [z * 0.78, z * 0.68];
            case "grid": { const h = ((Math.max(4, Math.min(14, nd.count ?? 8)) - 1) * z) / 2 + 4; return [h, h]; }
            case "signal": return [z * 0.77, z * 0.52];
            case "rings": return [z, z];
            case "cloud": return [z * 0.46, z * 0.28];
            case "pipe": return [z / 2, 30];
            case "box": return [Math.max(170, Math.min(320, (nd.text ?? "").length * 17 + 70)) / 2, 52];
            case "phone": return [62, 114];
            case "queue": return [Math.max(200, Math.max(3, Math.min(12, nd.count ?? 8)) * 30 + 50) / 2, 32];
            default: return [60, 60];
          }
        };
        const box = (nd) => {
          const [hw, hh] = half(nd);
          const cx = 90 + nd.x * 9;
          const cy = 590 + nd.y * 7.5;
          const lab = nd.label ? 50 + (nd.size === "lg" ? 12 : 0) : 0;
          const labW = nd.label ? (nd.label.length * 14.5) / 2 : 0;
          return { x0: cx - Math.max(hw, labW), x1: cx + Math.max(hw, labW), y0: cy - hh, y1: cy + hh + lab, cx, cy };
        };
        let nodeCursor = 0;
        nodes.forEach((nd, j) => {
          const q = `${w}.nodes[${j}]`;
          if (!str(nd.id)) return err(q, 'needs an "id" (reuse the same id in the next stage scene to keep the node on screen)');
          if (ids.has(nd.id)) err(q, `duplicate id "${nd.id}"`);
          ids.set(nd.id, nd);
          if (!KINDS.includes(nd.kind)) return err(`${q}.kind`, `must be one of: ${KINDS.join(", ")}`);
          for (const k of ["x", "y"]) if (typeof nd[k] !== "number" || nd[k] < 0 || nd[k] > 100) err(`${q}.${k}`, "must be a number from 0 to 100 (percent across the stage)");
          text(`${q}.label`, nd.label, 18, { required: false });
          if (nd.text !== undefined) {
            if (!["box", "phone"].includes(nd.kind)) warn(`${q}.text`, "only box and phone nodes show text; use label for a name under the node");
            text(`${q}.text`, nd.text, nd.kind === "phone" ? 14 : 22, { required: false });
          }
          if (nd.kind === "box" && !str(nd.text)) err(`${q}.text`, "a box needs its text (what the box is: API, cache, worker)");
          if (nd.size !== undefined && !["sm", "md", "lg"].includes(nd.size)) err(`${q}.size`, 'must be "sm", "md" or "lg"');
          if (nd.tone !== undefined && nd.tone !== "blue") err(`${q}.tone`, 'can only be "blue" (the one thing to look at)');
          if (nd.state !== undefined && !STATES.includes(nd.state)) err(`${q}.state`, `must be one of: ${STATES.join(", ")}`);
          const CNT = { crowd: [2, 30], queue: [3, 12], grid: [4, 14], pipe: [2, 10] };
          if (nd.count !== undefined) {
            const r = CNT[nd.kind];
            if (!r) warn(`${q}.count`, "only crowd, queue, grid and pipe nodes use count");
            else if (typeof nd.count !== "number" || nd.count < r[0] || nd.count > r[1]) err(`${q}.count`, `must be a number from ${r[0]} to ${r[1]} for a ${nd.kind}`);
          }
          if (nd.style !== undefined && (nd.kind !== "orb" || nd.style !== "rings")) err(`${q}.style`, 'only an orb takes a style, and it can only be "rings"');
          if (nd.from !== undefined && !prevIds.has(nd.from) && !nodes.some((o) => o.id === nd.from)) err(`${q}.from`, `"${nd.from}" is not a node of this or the previous stage scene`);
          if (prevIds.has(nd.id) && (prev.nodes.find((o) => o?.id === nd.id)?.kind === nd.kind)) {
            if (nd.cue) warn(`${q}.cue`, `"${nd.id}" stays on screen from the previous stage scene, so it is already there and the cue does nothing`);
          } else if (nd.cue !== undefined) {
            cueOk(`${q}.cue`, nd.cue);
            const parts = String(nd.cue).split(/\s+/).map(norm).filter(Boolean);
            let k = -1;
            for (let a = nodeCursor; a < spoken.length; a++) if (parts.every((p, b) => spoken[a + b] && spoken[a + b].startsWith(p))) { k = a; break; }
            if (k >= 0) nodeCursor = k + 1;
            else if (cuePos(nd.cue) >= 0) warn(`${q}.cue`, `"${nd.cue}" is spoken before the previous node's cue; list nodes in the order the narration names them`);
          }
          const b = box(nd);
          if (b.x0 < 50 || b.x1 > 1030) err(q, `"${nd.id}" runs off the side of the frame; move it toward x 50`);
          if (b.y0 < 585 || b.y1 > 1360) err(q, `"${nd.id}" runs out of the stage band (into the title and number row, or into the captions); move it toward y 50`);
        });
        for (let a = 0; a < nodes.length; a++)
          for (let b2 = a + 1; b2 < nodes.length; b2++) {
            const A = nodes[a];
            const B = nodes[b2];
            if (!KINDS.includes(A.kind) || !KINDS.includes(B.kind) || typeof A.x !== "number" || typeof B.x !== "number") continue;
            const p = box(A);
            const q = box(B);
            if (p.x0 < q.x1 + 24 && q.x0 < p.x1 + 24 && p.y0 < q.y1 + 16 && q.y0 < p.y1 + 16) err(`${w}.nodes`, `"${A.id}" and "${B.id}" overlap (with their labels); move them apart`);
          }
        if (nodes.filter((x) => x.tone === "blue").length > 1) warn(`${w}.nodes`, "more than one blue node; blue marks the one thing to look at");
        (Array.isArray(s.links) ? s.links : []).forEach((l, j) => {
          const q = `${w}.links[${j}]`;
          if (!l || !ids.has(l.from) || !ids.has(l.to)) return err(q, 'needs "from" and "to" naming nodes of this scene');
          cueOk(`${q}.cue`, l.cue);
          if (l.state !== undefined && l.state !== "broken") err(`${q}.state`, 'can only be "broken"');
        });
        let cur = 0;
        (Array.isArray(s.do) ? s.do : []).forEach((a, j) => {
          const q = `${w}.do[${j}]`;
          if (!a || typeof a !== "object") return err(q, "must be an action object");
          const kinds = ["flow", "chip", "stat", "fill"].filter((k) => a[k] !== undefined).concat(a.state !== undefined ? ["state"] : []);
          if (kinds.length !== 1) return err(q, "needs exactly one of: flow, state (with node or link), chip, stat, fill (with queue)");
          if (a.cue !== undefined) {
            cueOk(`${q}.cue`, a.cue);
            const parts = String(a.cue).split(/\s+/).map(norm).filter(Boolean);
            let k = -1;
            for (let x = cur; x < spoken.length; x++) if (parts.every((p, b) => spoken[x + b] && spoken[x + b].startsWith(p))) { k = x; break; }
            if (k >= 0) cur = k + 1;
            else if (cuePos(a.cue) >= 0) warn(`${q}.cue`, `"${a.cue}" is spoken before the previous action's cue; list actions in narration order`);
          }
          if (a.until !== undefined) cueOk(`${q}.until`, a.until);
          if (a.flow) {
            const f = a.flow;
            if (!ids.has(f.from)) err(`${q}.flow.from`, `"${f.from}" is not a node of this scene`);
            const to = Array.isArray(f.to) ? f.to : [f.to];
            if (!to.length || to.some((t) => !ids.has(t))) err(`${q}.flow.to`, "must name a node of this scene, or a list of them (round robin)");
            if (f.via !== undefined && !ids.has(f.via)) err(`${q}.flow.via`, `"${f.via}" is not a node of this scene`);
            if (f.rate !== undefined && (typeof f.rate !== "number" || f.rate < 0.5 || f.rate > 12)) err(`${q}.flow.rate`, "is packets a second, 0.5 to 12");
            if (f.until !== undefined) err(`${q}.flow.until`, "put until on the action, next to cue");
            const at = cuePos(a.cue);
            if (at >= 0 && spoken.length && at / spoken.length > 0.7) warn(`${q}.cue`, `the flow starts ${Math.round((at / spoken.length) * 100)}% into the narration, so it barely plays; start it earlier`);
          } else if (a.state !== undefined) {
            if (a.node !== undefined) {
              if (!ids.has(a.node)) err(`${q}.node`, `"${a.node}" is not a node of this scene`);
              if (!STATES.includes(a.state)) err(`${q}.state`, `must be one of: ${STATES.join(", ")}`);
            } else if (a.link !== undefined) {
              const [x, y] = String(a.link).split(">");
              if (!(s.links || []).some((l) => l && ((l.from === x && l.to === y) || (l.from === y && l.to === x)))) err(`${q}.link`, 'must be "from>to" of a link in this scene');
              if (!["broken", "ok"].includes(a.state)) err(`${q}.state`, 'a link state is "broken" or "ok"');
            } else err(q, "a state action needs node or link");
          } else if (a.chip !== undefined) {
            text(`${q}.chip`, a.chip, 24);
            if (!ids.has(a.near)) err(`${q}.near`, "must name the node the chip sits next to");
            if (a.side !== undefined && !["above", "below"].includes(a.side)) err(`${q}.side`, 'must be "above" or "below"');
          } else if (a.stat !== undefined) {
            if (typeof a.stat !== "number") err(`${q}.stat`, "must be a number");
            if (a.from !== undefined && typeof a.from !== "number") err(`${q}.from`, "must be a number");
            text(`${q}.unit`, a.unit, 10, { required: false });
            if (typeof a.stat === "number" && Math.round(a.stat).toLocaleString("en-IN").length > 9) err(`${q}.stat`, "is too long to show; use a smaller unit (2.4 with unit \"lakh/s\")");
          } else if (a.fill !== undefined) {
            if (!ids.has(a.queue) || ids.get(a.queue)?.kind !== "queue") err(`${q}.queue`, "must name a queue node");
            if (typeof a.fill !== "number" || a.fill < 0) err(`${q}.fill`, "must be how many slots are full");
          }
        });
        if (!(s.do || []).some((a) => a && (a.flow || a.state || a.stat !== undefined || a.fill !== undefined)) && !nodes.some((x) => !prevIds.has(x.id)))
          warn(w, "nothing happens in this stage scene: no new node, flow, state change, stat or fill. Give it one change the viewer can see");
        if (s.zoom !== undefined && (typeof s.zoom !== "number" || s.zoom < 0.85 || s.zoom > 1.3)) err(`${w}.zoom`, "must be 0.85 to 1.3");
        if (s.focus !== undefined && !ids.has(s.focus)) err(`${w}.focus`, "must name a node of this scene");
        break;
      }
      case "meter":
        text(`${w}.label`, s.label, 40);
        if (typeof s.to !== "number") err(`${w}.to`, "must be a number (where the counter ends)");
        if (s.from !== undefined && typeof s.from !== "number") err(`${w}.from`, "must be a number");
        if (s.limit !== undefined && typeof s.limit !== "number") err(`${w}.limit`, "must be a number");
        text(`${w}.unit`, s.unit, 6, { required: false });
        text(`${w}.limitLabel`, s.limitLabel, 18, { required: false });
        text(`${w}.note`, s.note, 60, { required: false });
        if (typeof s.to === "number" && (Math.round(s.to).toLocaleString("en-US") + (s.unit || "")).length > 9) err(`${w}.to`, "the number and unit are too long to show; use a smaller unit (2.4 with unit \"k\")");
        break;
    }

    // Pictures: every icon must exist, and most scenes should show things rather than only words.
    const icons = iconsIn(s, w);
    for (const [where, name] of icons) {
      if (!str(name)) err(where, "must be an icon name");
      else if (!ICONS.includes(name)) err(where, `unknown icon "${name}". Closest: ${near(name).join(", ")}. All icons: references/icons.jpg`);
    }
    const NEEDS_PICTURE = ["hook", "define", "stat", "list", "compare", "uses", "flow", "cluster", "cycle", "traffic", "meter"];
    if (NEEDS_PICTURE.includes(s.type) && icons.length === 0)
      warn(w, ["flow", "cluster", "cycle", "traffic"].includes(s.type)
        ? "the boxes show only names. Give the nodes an icon (laptop, server, database, user...) so the viewer sees the things"
        : "this scene is only words on the board. Add an icon (references/scenes.md, Icons) so the viewer has a picture to look at");
    if (s.type === "analogy" && Array.isArray(s.pairs)) s.pairs.forEach((p, j) => { if (p?.from?.icon && p.from.icon === p?.to?.icon) warn(`${w}.pairs[${j}]`, `both sides use the "${p.from.icon}" icon, so the pair shows nothing; pick a different everyday icon (box, ship, truck)`); });
    if (s.type === "define" && s.analogy && !s.analogyIcon) warn(`${w}.analogyIcon`, "draw the analogy: add analogyIcon (ship, guard, bike, ticket...) next to the sticky, or follow with an analogy scene");
  });
  if (Array.isArray(doc.terms)) {
    const allSpoken = scenes.map((x) => words(x.narration).map(norm));
    doc.terms.forEach((t, j) => {
      if (!t || !str(t.term) || !str(t.plain)) return err(`terms[${j}]`, 'needs "term" and "plain"');
      // "dependency" also matches "dependencies", "replica" matches "replicas".
      const stem = (p) => (p.length > 4 && p.endsWith("ies") ? p.slice(0, -3) : p.length > 4 && p.endsWith("y") ? p.slice(0, -1) : p.length > 3 && p.endsWith("s") ? p.slice(0, -1) : p);
      const parts = t.term.split(/\s+/).map(norm).filter(Boolean).map(stem);
      const first = allSpoken.findIndex((sp) => sp.some((_, k) => parts.every((p, q) => sp[k + q] && sp[k + q].startsWith(p))));
      if (first < 0) warn(`terms[${j}]`, `"${t.term}" is never said in the narration; drop it from terms or explain it`);
    });
  }
  const secs = spokenTotal / 2.95; // about 2.95 spoken words a second on rendered reels (round 7: 320 words gave 106 to 112 s)
  if (doc.audio) {
    // The length comes from the supplied audio; build.sh measures it. Check the format instead.
    if (scenes[0]?.type !== "clip") warn("scenes[0]", "supplied-audio reels open on a clip scene: a borrowed hook that plays alone for 3 to 6 s (references/hook-stealing.md)");
    if (scenes.length < 12) warn("scenes", `${scenes.length} scenes; a 60 to 80 s reel needs 13 to 16 so the picture changes every 3 to 6 s`);
  } else if (total > 380) err("narration", `${total} words in total (about ${Math.round(secs)} s). Cut it to 250 to 320 words`);
  else if (!doc.audio && (total > 320 || total < 200 || secs > 113)) warn("narration", `${total} words in total (about ${Math.round(secs)} s spoken); aim for 250 to 320 words, 85 to 110 seconds`);
  if (!scenes.some((x) => x.type === "screen")) warn("scenes", "no screen scene. Show the idea happening in a real product the viewer knows (references/writing.md, the arc steps 2 and 8)");
  if (!doc.audio && !scenes.some((x) => x.type === "uses")) warn("scenes", "no uses scene. Before the takeaway, show 2 to 4 real products that use this and what for");
  if (scenes.filter((x) => x.type === "code").length > 1) warn("scenes", "more than one code scene; code is text on the board, so keep at most one and make the rest pictures");
  const last = scenes[scenes.length - 1];
  if (last?.type === "takeaway" && !last.recap) warn(`scenes[${scenes.length - 1}] (takeaway)`, 'add "recap": 2 to 4 icons that replay the story (problem, idea, result), so the ending is a picture too');
  const moving = scenes.filter((x) => ["bucket", "traffic", "meter", "array", "ring", "stage"].includes(x.type)).length;
  if (moving === 0) warn("scenes", "no animated scene (stage, bucket, traffic, meter, array or ring). Use at least one where the idea has moving parts; it is what makes the reel feel alive");
  // The look is built on stage runs: the diagram stays and changes instead of cutting away.
  let run = 0;
  let best = 0;
  scenes.forEach((x) => { run = x.type === "stage" ? run + 1 : 0; best = Math.max(best, run); });
  if (best < 3) warn("scenes", `the longest run of stage scenes is ${best}. Tell the mechanism as one run of 3 to 6 stage scenes that keep their node ids, so the diagram moves and changes instead of cutting (references/scenes.md, stage)`);
  console.log(doc.audio ? `narration: ${total} words (the length comes from the supplied audio)` : `narration: ${total} words, about ${Math.round(secs)} seconds`);
}

warns.forEach((w) => console.log(`WARN  ${w}`));
errors.forEach((e) => console.log(`ERROR ${e}`));
if (errors.length) {
  console.log(`\n${errors.length} error(s). Fix them in the script and run again.`);
  process.exit(1);
}
console.log("OK script is valid");
