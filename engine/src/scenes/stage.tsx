import React, { useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { colors, fonts, layout } from "../theme";
import { DotText } from "../ui/DotText";
import type { Scene } from "../types";
import { useScene } from "../ui/anim";
import { cloudShape, cubeShape, cylinderShape, gridShape, paintFills, phoneShape, pipeShape, rackShape, ringsShape, signalShape, sphereShape, userShape } from "../ui/dots";
import type { Fill, Shape } from "../ui/dots";

// The stage: a living diagram drawn in glowing dots, as in the reference reels.
// Nodes (orbs, servers, databases, cubes, users, grids and more, drawn by ui/dots) keep their id across
// consecutive stage scenes. A node that stays moves to its new place and keeps its state,
// a node that goes breaks into particles, and a new node forms out of particles (or out of
// another node with `from`). Requests travel along links as glowing dots. Since nothing is
// redrawn from scratch at a stage-to-stage cut, a run of stage scenes plays as one shot.
// Format: references/scenes.md, section "stage".

// ---------- types ----------
type P = { x: number; y: number };
type Dot = { x: number; y: number; s: number; a: number; b: number };
type Kind = "orb" | "crowd" | "server" | "db" | "box" | "phone" | "queue" | "cube" | "user" | "grid" | "signal" | "rings" | "cloud" | "pipe";
type State = "ok" | "down" | "busy" | "active" | "dim";
type NodeDef = {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  label?: string;
  text?: string;
  size?: "sm" | "md" | "lg";
  style?: "rings";
  tone?: "blue";
  cue?: string;
  from?: string;
  count?: number;
  state?: State;
};
type LinkDef = { from: string; to: string; cue?: string; state?: "broken" };
// blind: keep sending to targets that are down (no health checks), so those packets are lost.
type FlowDef = { from: string; to: string | string[]; via?: string; rate?: number; back?: boolean; ping?: boolean; blind?: boolean; until?: string };
type Action = {
  cue?: string;
  flow?: FlowDef;
  node?: string;
  state?: State;
  link?: string;
  chip?: string;
  near?: string;
  side?: "above" | "below";
  until?: string;
  stat?: number;
  from?: number;
  unit?: string;
  queue?: string;
  fill?: number;
};

// ---------- math ----------
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const eOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const eInOut = (x: number) => {
  const v = clamp01(x);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = s;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};
type Bez = [P, P, P, P];
const bez = (c: Bez, u: number): P => {
  const v = 1 - u;
  return {
    x: v * v * v * c[0].x + 3 * v * v * u * c[1].x + 3 * v * u * u * c[2].x + u * u * u * c[3].x,
    y: v * v * v * c[0].y + 3 * v * v * u * c[1].y + 3 * v * u * u * c[2].y + u * u * u * c[3].y,
  };
};

// ---------- world ----------
// x and y in a script are 0 to 100 across the stage band (the frame between title and captions).
export const STAGE = { x0: 90, x1: 990, y0: 590, y1: 1340 };
const wx = (x: number) => STAGE.x0 + (x / 100) * (STAGE.x1 - STAGE.x0);
const wy = (y: number) => STAGE.y0 + (y / 100) * (STAGE.y1 - STAGE.y0);
// Sizes in px by `size`. tools/validate.mjs keeps a copy of these for its overlap checks.
const ORB_R = { sm: 34, md: 56, lg: 80 };
const RACK = { w: 180, row: 38, gap: 9 };
const DB = { rx: 74, h: 148 };
const CUBE = { sm: 96, md: 124, lg: 160 };
const USER = { sm: 48, md: 64, lg: 84 };
const GRID_GAP = { sm: 18, md: 24, lg: 30 };
const SIGNAL = { sm: 70, md: 95, lg: 120 };
const RINGS = { sm: 32, md: 44, lg: 58 };
const CLOUD = { sm: 170, md: 220, lg: 280 };
const PIPE = { sm: 240, md: 320, lg: 420 };

const rrectPts = (x: number, y: number, w: number, h: number, r: number, gap: number): P[] => {
  const sw = w - 2 * r;
  const sh = h - 2 * r;
  const arc = (Math.PI * r) / 2;
  const L = 2 * sw + 2 * sh + 4 * arc;
  const pts: P[] = [];
  const corner = (cx: number, cy: number, a: number) => pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  for (let s = 0; s < L - gap * 0.5; s += gap) {
    let d = s;
    if (d < sw) { pts.push({ x: x + r + d, y }); continue; }
    d -= sw;
    if (d < arc) { corner(x + w - r, y + r, -Math.PI / 2 + d / r); continue; }
    d -= arc;
    if (d < sh) { pts.push({ x: x + w, y: y + r + d }); continue; }
    d -= sh;
    if (d < arc) { corner(x + w - r, y + h - r, d / r); continue; }
    d -= arc;
    if (d < sw) { pts.push({ x: x + w - r - d, y: y + h }); continue; }
    d -= sw;
    if (d < arc) { corner(x + r, y + h - r, Math.PI / 2 + d / r); continue; }
    d -= arc;
    if (d < sh) { pts.push({ x, y: y + h - r - d }); continue; }
    d -= sh;
    corner(x + r, y + r, Math.PI + d / r);
  }
  return pts;
};
const GOLD = Math.PI * (3 - Math.sqrt(5));
const orbDots = (out: Dot[], tSec: number, c: P, R: number, n: number, o: { spin?: number; phase?: number; blue?: number; dim?: number; size?: number; glow?: number }) => {
  const rot = tSec * (o.spin ?? 0.35) + (o.phase ?? 0);
  const ct = Math.cos(0.38);
  const st = Math.sin(0.38);
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const y0 = 1 - ((i + 0.5) / n) * 2;
    const rad = Math.sqrt(1 - y0 * y0);
    const x0 = Math.cos(GOLD * i) * rad;
    const z0 = Math.sin(GOLD * i) * rad;
    const x1 = x0 * cr + z0 * sr;
    const z1 = -x0 * sr + z0 * cr;
    const y2 = y0 * ct - z1 * st;
    const depth = (y0 * st + z1 * ct + 1) / 2;
    out.push({
      x: c.x + x1 * R,
      y: c.y + y2 * R,
      s: (o.size ?? 1.5) * (0.5 + 0.8 * depth),
      a: Math.min(1, (0.14 + 0.86 * depth) * (o.dim ?? 1) * (1 + (o.glow ?? 0))),
      b: o.blue ?? 0,
    });
  }
};

// ---------- node geometry ----------
type Geo = { hw: number; hh: number; R?: number; static: P[]; crowd?: { p: P; ph: number }[]; slots?: P[] };
const geometry = (d: NodeDef): Geo => {
  const seed = hash(d.id);
  switch (d.kind) {
    case "orb": {
      const R = ORB_R[d.size ?? "md"];
      return { hw: R, hh: R, R, static: [] };
    }
    case "crowd": {
      const n = Math.max(2, Math.min(30, d.count ?? 12));
      const cols = n <= 4 ? n : Math.ceil(Math.sqrt(n * 0.8));
      const rows = Math.ceil(n / cols);
      const r = rng(seed);
      const crowd = Array.from({ length: n }, (_, i) => ({
        p: { x: ((i % cols) - (cols - 1) / 2) * 62 + (r() - 0.5) * 18, y: (Math.floor(i / cols) - (rows - 1) / 2) * 58 + (r() - 0.5) * 16 },
        ph: r() * 6,
      }));
      return { hw: (cols * 62) / 2 + 6, hh: (rows * 58) / 2 + 4, static: [], crowd };
    }
    case "server":
      return { hw: RACK.w / 2, hh: (3 * RACK.row + 2 * RACK.gap) / 2, static: [] };
    case "db":
      return { hw: DB.rx, hh: DB.h / 2 + DB.rx * Math.sin(0.36), static: [] };
    case "cube": {
      const S = CUBE[d.size ?? "md"];
      return { hw: S * 0.76, hh: S * 0.8, static: [] };
    }
    case "user": {
      const R = USER[d.size ?? "md"];
      return { hw: R * 0.78, hh: R * 0.68, static: [] };
    }
    case "grid": {
      const n = Math.max(4, Math.min(14, d.count ?? 8));
      const half = ((n - 1) * GRID_GAP[d.size ?? "md"]) / 2 + 4;
      return { hw: half, hh: half, static: [] };
    }
    case "signal": {
      const R = SIGNAL[d.size ?? "md"];
      return { hw: R * 0.77, hh: R * 0.52, static: [] };
    }
    case "rings": {
      const R = RINGS[d.size ?? "md"];
      return { hw: R, hh: R, R, static: [] };
    }
    case "cloud": {
      const w = CLOUD[d.size ?? "md"];
      return { hw: w * 0.46, hh: w * 0.28, static: [] };
    }
    case "pipe":
      return { hw: PIPE[d.size ?? "md"] / 2, hh: 30, static: [] };
    case "box": {
      const w = Math.max(170, Math.min(320, (d.text ?? "").length * 17 + 70));
      const h = 104;
      return { hw: w / 2, hh: h / 2, static: rrectPts(-w / 2, -h / 2, w, h, 24, 7) };
    }
    case "phone":
      return { hw: 62, hh: 114, static: [] };
    case "queue": {
      const n = Math.max(3, Math.min(12, d.count ?? 8));
      const w = Math.max(200, n * 30 + 50);
      const h = 64;
      const slots = Array.from({ length: n }, (_, i) => ({ x: -w / 2 + 40 + i * ((w - 80) / Math.max(1, n - 1)), y: 0 }));
      return { hw: w / 2, hh: h / 2, static: rrectPts(-w / 2, -h / 2, w, h, 32, 7), slots };
    }
  }
};

// Point on the node's outline in the direction of `to`, so links start at the edge.
const edgePoint = (c: P, g: Geo, kind: Kind, to: P): P => {
  const dx = to.x - c.x;
  const dy = to.y - c.y;
  const len = Math.hypot(dx, dy) || 1;
  if (kind === "orb" || kind === "rings") return { x: c.x + (dx / len) * (g.hw + 12), y: c.y + (dy / len) * (g.hh + 12) };
  const sx = Math.abs(dx) > 1e-6 ? (g.hw + 12) / Math.abs(dx) : Infinity;
  const sy = Math.abs(dy) > 1e-6 ? (g.hh + 12) / Math.abs(dy) : Infinity;
  const k = Math.min(sx, sy);
  return { x: c.x + dx * k, y: c.y + dy * k };
};
const linkBez = (a: P, b: P): Bez => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy) * 0.8) return [a, { x: a.x + dx * 0.5, y: a.y }, { x: b.x - dx * 0.5, y: b.y }, b];
  return [a, { x: a.x, y: a.y + dy * 0.5 }, { x: b.x, y: b.y - dy * 0.5 }, b];
};

// ---------- cues ----------
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const makeCuer = (scene: Scene, fps: number, lead: number) => {
  const w = scene.words ?? [];
  let cursor = 0;
  const frameOf = (i: number) => Math.round(lead + w[i].s * fps) - 3;
  const find = (cue: string, from: number) => {
    const parts = cue.split(/\s+/).map(norm).filter(Boolean);
    if (!parts.length) return -1;
    for (let i = from; i < w.length; i++) if (parts.every((p, k) => i + k < w.length && norm(w[i + k].t).startsWith(p))) return i;
    return -1;
  };
  return {
    at(cue: string | undefined, fallback: number) {
      if (!cue || !w.length) return fallback;
      let i = find(cue, cursor);
      if (i < 0) i = find(cue, 0);
      if (i < 0) return fallback;
      cursor = i + 1;
      return frameOf(i);
    },
    after(cue: string, fromFrame: number, fallback: number) {
      const parts = cue.split(/\s+/).map(norm).filter(Boolean);
      for (let i = 0; i < w.length; i++) {
        if (frameOf(i) <= fromFrame) continue;
        if (parts.every((p, k) => i + k < w.length && norm(w[i + k].t).startsWith(p))) return frameOf(i);
      }
      return fallback;
    },
  };
};

// ---------- plan: everything about one stage scene that does not depend on the frame ----------
type NodePlan = { def: NodeDef; geo: Geo; pos: P; appear: number; persisted: boolean; prevPos?: P; fromPos?: P; seed: number; states: { f: number; s: State }[]; fills: { f: number; v: number }[] };
type LinkPlan = { key: string; a: string; b: string; appear: number; persisted: boolean; changes: { f: number; broken: boolean }[] };
type ChipPlan = { text: string; near: string; side: "above" | "below"; at: number; until: number; persisted: boolean };
type StatPlan = { at: number; from: number; to: number; unit: string; persisted: boolean };
type Seg = { a: string; b: string; t0: number; dur: number; blue: boolean; s: number; tail: number; member: number; drop: boolean };
type Plan = {
  nodes: NodePlan[];
  byId: Map<string, NodePlan>;
  links: LinkPlan[];
  chips: ChipPlan[];
  stat?: StatPlan;
  segs: Seg[];
  arrivals: Map<string, number[]>;
  flowing: { a: string; b: string; f0: number; f1: number }[];
  zoom: number;
  focus?: string;
  dur: number;
};

const PRE = 0; // frames: scene-local time origin
const MOVE = 28; // frames a persisted node takes to move to its new place

const stateAt = (n: NodePlan, f: number) => {
  let s = n.states[0].s;
  for (const c of n.states) if (c.f <= f) s = c.s;
  return s;
};

const planCache = new Map<string, Plan>();
export const planStage = (scene: Scene, prev: Plan | null, fps: number, lead: number): Plan => {
  const key = `${scene.id}:${scene.durationInFrames}:${prev ? "p" : "n"}`;
  const hit = planCache.get(key);
  if (hit) return hit;
  const dur = scene.durationInFrames;
  const defs = ((scene.nodes as NodeDef[]) ?? []).filter((d) => d && d.id && d.kind);
  const cueN = makeCuer(scene, fps, lead);
  const nodes: NodePlan[] = defs.map((def, i) => {
    const old = prev?.byId.get(def.id);
    const persisted = !!old && old.def.kind === def.kind;
    const appear = persisted ? -999 : cueN.at(def.cue, lead + 2 + i * 5);
    const fromNode = def.from ? (prev?.byId.get(def.from) ?? undefined) : undefined;
    const initial: State = def.state ?? (persisted && old ? old.states[old.states.length - 1].s : "ok");
    const fill0 = persisted && old && old.fills.length ? old.fills[old.fills.length - 1].v : 0;
    return {
      def,
      geo: geometry(def),
      pos: { x: wx(def.x), y: wy(def.y) },
      appear,
      persisted,
      prevPos: persisted && old ? old.pos : undefined,
      fromPos: fromNode ? fromNode.pos : undefined,
      seed: hash(def.id),
      states: [{ f: -999, s: initial }],
      fills: [{ f: -999, v: fill0 }],
    };
  });
  const byId = new Map(nodes.map((n) => [n.def.id, n]));
  // `from` may also name a node of this same scene.
  for (const n of nodes) if (n.def.from && !n.fromPos && byId.get(n.def.from)) n.fromPos = byId.get(n.def.from)!.pos;

  const cueL = makeCuer(scene, fps, lead);
  const prevLinks = new Map((prev?.links ?? []).map((l) => [l.key, l]));
  const links: LinkPlan[] = ((scene.links as LinkDef[]) ?? [])
    .filter((l) => byId.has(l.from) && byId.has(l.to))
    .map((l) => {
      const k = `${l.from}>${l.to}`;
      const old = prevLinks.get(k);
      const both = Math.max(byId.get(l.from)!.appear, byId.get(l.to)!.appear) + 10;
      const persisted = !!old && byId.get(l.from)!.persisted && byId.get(l.to)!.persisted;
      const was = old ? old.changes[old.changes.length - 1].broken : false;
      return {
        key: k,
        a: l.from,
        b: l.to,
        appear: persisted ? -999 : Math.max(both, cueL.at(l.cue, both)),
        persisted,
        changes: [{ f: -999, broken: l.state === "broken" ? true : was }],
      };
    });

  const cueA = makeCuer(scene, fps, lead);
  const chips: ChipPlan[] = [];
  let stat: StatPlan | undefined;
  const flows: { def: FlowDef; f0: number; f1: number }[] = [];
  const end = dur - 18;
  for (const act of (scene.do as Action[]) ?? []) {
    if (!act) continue;
    const f = cueA.at(act.cue, lead);
    const until = act.until ? cueA.after(act.until, f, end) : end;
    if (act.flow) flows.push({ def: act.flow, f0: f, f1: Math.min(until, end) });
    else if (act.node && act.state && byId.has(act.node)) byId.get(act.node)!.states.push({ f, s: act.state });
    else if (act.link && act.state) {
      const l = links.find((x) => x.key === act.link || `${x.b}>${x.a}` === act.link);
      if (l) l.changes.push({ f, broken: act.state === "down" || (act.state as string) === "broken" });
    } else if (act.chip && act.near && byId.has(act.near)) {
      const was = prev?.chips.find((c) => c.text === act.chip && c.near === act.near && c.until >= prev.dur);
      chips.push({ text: act.chip, near: act.near, side: act.side ?? "above", at: was && !act.cue ? -999 : f, until: act.until ? until : 1e9, persisted: !!was && !act.cue });
    } else if (typeof act.stat === "number") {
      const prevTo = prev?.stat?.to;
      stat = { at: act.cue ? f : -999, from: act.from ?? prevTo ?? 0, to: act.stat, unit: act.unit ?? prev?.stat?.unit ?? "", persisted: !act.cue && prevTo !== undefined };
      if (!act.cue && prevTo !== undefined && prevTo !== act.stat) stat.at = lead;
    } else if (act.queue && typeof act.fill === "number" && byId.has(act.queue)) byId.get(act.queue)!.fills.push({ f, v: act.fill });
  }
  for (const n of nodes) n.states.sort((a, b) => a.f - b.f);

  // Packets. Round robin over the targets that are not down when the packet gets there.
  const segs: Seg[] = [];
  const arrivals = new Map<string, number[]>();
  const flowing: Plan["flowing"] = [];
  const arrive = (id: string, f: number) => {
    if (!arrivals.has(id)) arrivals.set(id, []);
    arrivals.get(id)!.push(f);
  };
  const legDur = (a: string, b: string, ping: boolean) => {
    const pa = byId.get(a)!.pos;
    const pb = byId.get(b)!.pos;
    return Math.max(10, Math.round(Math.hypot(pb.x - pa.x, pb.y - pa.y) / (ping ? 26 : 20)));
  };
  flows.forEach((fl, fi) => {
    const d = fl.def;
    const targets = (Array.isArray(d.to) ? d.to : [d.to]).filter((t) => byId.has(t));
    if (!byId.has(d.from) || !targets.length || (d.via && !byId.has(d.via))) return;
    const every = Math.max(2, Math.round(fps / Math.max(0.5, Math.min(12, d.rate ?? 3))));
    // Packets wait until both ends are on screen, so nothing flies toward an empty spot.
    const ready = Math.max(byId.get(d.from)!.appear, d.via ? byId.get(d.via)!.appear : -999, Math.min(...targets.map((t) => byId.get(t)!.appear))) + 14;
    fl.f0 = Math.max(fl.f0, ready);
    const src = byId.get(d.from)!;
    const members = src.geo.crowd?.length ?? 1;
    let turn = 0;
    let j = 0;
    for (let t = Math.max(fl.f0, 0); t < fl.f1; t += every, j++) {
      let t1 = t;
      const member = members > 1 ? (j * 7 + fi * 3) % members : -1;
      const hops: string[] = d.via ? [d.from, d.via] : [d.from];
      if (d.via) {
        const l1 = legDur(d.from, d.via, !!d.ping);
        segs.push({ a: d.from, b: d.via, t0: t1, dur: l1, blue: !d.ping, s: d.ping ? 1.7 : 2.5, tail: d.ping ? 2 : 5, member, drop: false });
        arrive(d.via, t1 + l1);
        t1 += l1;
      }
      const last = hops[hops.length - 1];
      let target = targets[turn % targets.length];
      if (targets.length > 1 && !d.blind) {
        for (let k = 0; k < targets.length; k++) {
          const cand = targets[(turn + k) % targets.length];
          if (stateAt(byId.get(cand)!, t1 + 6) !== "down") {
            target = cand;
            turn += k;
            break;
          }
        }
      }
      turn++;
      const l2 = legDur(last, target, !!d.ping);
      const down = stateAt(byId.get(target)!, t1 + l2) === "down";
      segs.push({ a: last, b: target, t0: t1, dur: l2, blue: !d.ping, s: d.ping ? 1.7 : 2.6, tail: d.ping ? 2 : 6, member: d.via ? -1 : member, drop: down && !d.ping });
      if (!down) arrive(target, t1 + l2);
      if ((d.back || d.ping) && !down) {
        segs.push({ a: target, b: last, t0: t1 + l2 + 3, dur: l2, blue: false, s: d.ping ? 1.7 : 2.3, tail: d.ping ? 2 : 5, member: -1, drop: false });
        if (d.via && d.back) segs.push({ a: d.via, b: d.from, t0: t1 + 2 * l2 + 5, dur: legDur(d.via, d.from, false), blue: false, s: 2.3, tail: 5, member, drop: false });
      }
    }
    flowing.push({ a: d.via ?? d.from, b: "*", f0: fl.f0, f1: fl.f1 });
    if (d.via) flowing.push({ a: d.from, b: d.via, f0: fl.f0, f1: fl.f1 });
    for (const tg of targets) flowing.push({ a: d.via ?? d.from, b: tg, f0: fl.f0, f1: fl.f1 });
  });

  const plan: Plan = {
    nodes,
    byId,
    links,
    chips,
    stat,
    segs,
    arrivals,
    flowing,
    zoom: typeof scene.zoom === "number" ? Math.max(0.85, Math.min(1.3, scene.zoom as number)) : 1,
    focus: typeof scene.focus === "string" && byId.has(scene.focus as string) ? (scene.focus as string) : undefined,
    dur,
  };
  planCache.set(key, plan);
  return plan;
};

// The stage plan of scene i, built from the run of stage scenes before it.
const planFor = (scenes: Scene[], i: number, fps: number, lead: number): Plan | null => {
  if (scenes[i]?.type !== "stage") return null;
  let start = i;
  while (start > 0 && scenes[start - 1].type === "stage") start--;
  let prev: Plan | null = null;
  for (let k = start; k <= i; k++) prev = planStage(scenes[k], prev, fps, ((scenes[k].lead as number | undefined) ?? lead));
  return prev;
};

// ---------- per-frame state ----------
const flashOf = (list: number[] | undefined, f: number) => {
  if (!list) return 0;
  let v = 0;
  for (const a of list) if (a <= f && f - a < 30) v += Math.exp(-(f - a) / 4.5);
  return Math.min(1, v);
};
const stateLook = (s: State) => ({
  dim: s === "down" ? 0.22 : s === "dim" ? 0.35 : 1,
  blue: s === "active" ? 0.9 : 0,
  jit: s === "busy" ? 3.6 : 0,
  flick: s === "busy" ? 1 : 0,
});
const lookAt = (n: NodePlan, f: number) => {
  let cur = n.states[0];
  let prevS = n.states[0].s;
  for (const c of n.states) {
    if (c.f <= f) {
      prevS = cur.s;
      cur = c;
    }
  }
  const p = cur.f < -900 ? 1 : eInOut((f - cur.f) / 14);
  const A = stateLook(prevS);
  const B = stateLook(cur.s);
  return {
    state: cur.s,
    since: cur.f,
    dim: lerp(A.dim, B.dim, p),
    blue: lerp(A.blue, B.blue, p),
    jit: lerp(A.jit, B.jit, p) + (cur.s === "down" ? 4 * (1 - p) * (cur.f > -900 ? 1 : 0) : 0),
    flick: lerp(A.flick, B.flick, p),
  };
};
const fillAt = (n: NodePlan, f: number) => {
  let v = n.fills[0].v;
  let from = v;
  let at = -999;
  for (const c of n.fills) if (c.f <= f) { from = v; v = c.v; at = c.f; }
  return at < -900 ? v : lerp(from, v, eInOut((f - at) / 12));
};
const posAt = (n: NodePlan, f: number): P => (n.persisted && n.prevPos ? { x: lerp(n.prevPos.x, n.pos.x, eInOut(f / MOVE)), y: lerp(n.prevPos.y, n.pos.y, eInOut(f / MOVE)) } : n.pos);

// hitAge: frames since a packet last reached this node (a database runs a blue band down on it).
const nodeDots = (out: Dot[], n: NodePlan, c: P, f: number, tSec: number, flash: number, fills: Fill[], hitAge?: number) => {
  const L = lookAt(n, f);
  const g = n.geo;
  const baseBlue = n.def.tone === "blue" ? 0.6 : 0;
  const b = Math.max(baseBlue, L.blue);
  const size = n.def.size ?? "md";
  const ph = (n.seed % 100) * 0.1;
  const lit = Math.max(flash * L.dim, L.flick * (0.5 + 0.5 * Math.sin(tSec * 41 + n.seed)));
  // A shape from ui/dots, moved to the node and given its state. Library dot sizes are core
  // radii; this canvas's sprite core is 0.85 of s, hence the division.
  const lib = (sh: Shape, dy = 0, blue = b) => {
    for (const d of sh.dots) out.push({ x: c.x + d.x, y: c.y + d.y + dy, s: d.s / 0.85, a: Math.min(1, d.a * (1 + 0.6 * lit)) * L.dim, b: Math.max(d.b, blue, 0.7 * lit) });
    if (sh.fills) for (const fl of sh.fills) fills.push({ ...fl, x: fl.x + c.x, y: fl.y + c.y + dy, a: fl.a * L.dim, b: Math.max(fl.b ?? 0, blue) });
  };
  switch (n.def.kind) {
    case "orb": {
      const R = g.R!;
      lib(sphereShape(R, tSec, { style: n.def.style === "rings" ? "rings" : "fib", spin: 0.3 + (n.seed % 7) * 0.02, phase: ph }));
      if (n.def.size === "lg") {
        // Faint galaxy of particles around a big orb.
        const r = rng(n.seed);
        const ca = Math.cos(-0.32);
        const sa = Math.sin(-0.32);
        for (let i = 0; i < 340; i++) {
          const rr = R + 18 + r() * 140;
          const th = r() * Math.PI * 2 + tSec * 0.28 * (110 / rr);
          const ex = Math.cos(th) * rr;
          const ey = Math.sin(th) * rr * 0.42;
          out.push({ x: c.x + ex * ca - ey * sa, y: c.y + ex * sa + ey * ca, s: 0.9 + r() * 0.6, a: (0.07 + r() * 0.18) * (Math.sin(th) < 0 ? 0.6 : 1) * L.dim, b: b * 0.6 });
        }
      }
      return L;
    }
    case "crowd": {
      for (const m of g.crowd!) {
        const p = { x: c.x + m.p.x + Math.sin(tSec * 0.9 + m.ph) * 4, y: c.y + m.p.y + Math.sin(tSec * 1.3 + m.ph * 2) * 5 };
        orbDots(out, tSec, p, 14, 30, { spin: 0.5, phase: m.ph, size: 1.2, blue: b, dim: L.dim });
      }
      return L;
    }
    case "server":
      lib(rackShape(RACK.w, 3, tSec, { unitH: RACK.row, gap: RACK.gap, seed: n.seed, down: L.state === "down" ? [0, 1, 2] : undefined }));
      return L;
    case "db":
      lib(cylinderShape(DB.rx, DB.h, tSec, { rings: 5, pulse: hitAge !== undefined && hitAge < 30 ? -0.2 + (hitAge / 30) * 1.4 : undefined }));
      return L;
    case "phone":
      lib(phoneShape(124, 228, tSec, { feed: !n.def.text }));
      return L;
    case "cube":
      lib(cubeShape(CUBE[size], tSec, { phase: ph }));
      return L;
    case "user": {
      const R = USER[size];
      lib(userShape(R, tSec, { phase: ph }), R * 0.07);
      return L;
    }
    case "grid": {
      // "active" grows a blue patch from the middle instead of turning the whole grid blue.
      const cells = Math.max(4, Math.min(14, n.def.count ?? 8));
      const p = clamp01(L.blue / 0.9);
      const mid = (cells - 1) / 2;
      lib(gridShape(cells, cells, GRID_GAP[size], tSec, { cluster: p > 0 ? { cx: mid, cy: mid, r: cells * 0.42, p } : undefined }), 0, baseBlue);
      return L;
    }
    case "signal":
      lib(signalShape(SIGNAL[size], tSec));
      return L;
    case "rings":
      lib(ringsShape(RINGS[size], tSec));
      return L;
    case "cloud": {
      const w = CLOUD[size];
      lib(cloudShape(w, tSec), w * 0.075);
      return L;
    }
    case "pipe":
      lib(pipeShape(PIPE[size], 60, tSec, { count: Math.max(2, Math.min(10, n.def.count ?? 5)), accent: 3 }));
      return L;
    default: {
      // box and queue: a dotted outline over a faint body; the queue's slots fill on `fill`.
      fills.push({ x: c.x - g.hw, y: c.y - g.hh, w: g.hw * 2, h: g.hh * 2, r: n.def.kind === "queue" ? g.hh : 24, a: 0.045 * L.dim, b });
      for (const p of g.static) out.push({ x: c.x + p.x, y: c.y + p.y, s: 1.15, a: (0.46 + 0.3 * lit) * L.dim, b: Math.max(b, 0.7 * lit) });
      if (g.slots) {
        const fill = fillAt(n, f);
        g.slots.forEach((p, k) => {
          const on = clamp01(fill - k);
          out.push({ x: c.x + p.x, y: c.y + p.y, s: 1.6 + 0.9 * on, a: (0.22 + 0.78 * on) * L.dim, b: on });
        });
      }
      return L;
    }
  }
};

// Assemble (dots fly in from scattered dust or out of another node) and dissolve.
const transformDots = (
  buf: Dot[],
  seed: number,
  f: number,
  put: (d: Dot) => void,
  o: { appear: number; inDur: number; from?: P; outAt?: number; outDur?: number; jit: number; tSec: number },
) => {
  const r = rng(seed);
  for (let i = 0; i < buf.length; i++) {
    const d = buf[i];
    const r1 = r();
    const r2 = r();
    const r3 = r();
    const r4 = r();
    let x = d.x;
    let y = d.y;
    let a = d.a;
    let s = d.s;
    const ang = r2 * Math.PI * 2;
    if (f < o.appear + o.inDur) {
      const pIn = eOut((f - o.appear - r1 * 0.45 * o.inDur) / (o.inDur * 0.55));
      if (pIn <= 0) continue;
      if (o.from) {
        const sx = o.from.x + Math.cos(ang) * 28 * r3;
        const sy = o.from.y + Math.sin(ang) * 28 * r3;
        const dx = d.x - sx;
        const dy = d.y - sy;
        const len = Math.hypot(dx, dy) || 1;
        const bend = Math.sin(pIn * Math.PI) * (r4 - 0.5) * 150;
        x = lerp(sx, d.x, pIn) + (-dy / len) * bend;
        y = lerp(sy, d.y, pIn) + (dx / len) * bend;
        a *= 0.3 + 0.7 * pIn;
      } else {
        const dist = 260 * (0.35 + 0.65 * r3) * (1 - pIn);
        const sw = (1 - pIn) * 1.4;
        x = d.x + Math.cos(ang + sw) * dist;
        y = d.y + Math.sin(ang + sw) * dist;
        a *= pIn;
      }
      s *= 0.6 + 0.4 * pIn;
    }
    if (o.outAt !== undefined) {
      const od = o.outDur ?? 24;
      const pOut = eInOut((f - o.outAt - r4 * 0.4 * od) / (od * 0.6));
      if (pOut > 0) {
        const dist = 200 * (0.3 + 0.7 * r3) * pOut;
        x += Math.cos(ang - pOut) * dist;
        y += Math.sin(ang - pOut) * dist - pOut * 40;
        a *= 1 - pOut;
        s *= 1 - 0.4 * pOut;
      }
    }
    if (o.jit > 0) {
      x += Math.sin(o.tSec * 53 + i * 1.7) * o.jit;
      y += Math.cos(o.tSec * 47 + i * 2.3) * o.jit;
    }
    if (a > 0.004) put({ x, y, s, a, b: d.b });
  }
};

// ---------- canvas ----------
const sprite = (rgb: [number, number, number]) => {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  const col = (a: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
  grad.addColorStop(0, col(1));
  grad.addColorStop(0.17, col(1));
  grad.addColorStop(0.23, col(0.32));
  grad.addColorStop(0.45, col(0.08));
  grad.addColorStop(1, col(0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
};
let SPRITES: { w: HTMLCanvasElement; b: HTMLCanvasElement } | null = null;

type Cam = { x: number; y: number; z: number };
const camOf = (plan: Plan): Cam => {
  const fn = plan.focus ? plan.byId.get(plan.focus) : undefined;
  return { x: fn ? lerp(540, fn.pos.x, 0.35) : 540, y: fn ? lerp(965, fn.pos.y, 0.3) : 965, z: plan.zoom };
};
const FOCUS = { x: 540, y: 965 };

export const Stage: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene, fps, lead, index, scenes, starts } = useScene();
  const all = scenes ?? [scene];
  const plan = useMemo(() => planFor(all, index, fps, lead), [all, index, fps, lead]);
  const prevPlan = useMemo(() => (index > 0 && all[index - 1].type === "stage" ? planFor(all, index - 1, fps, lead) : null), [all, index, fps, lead]);
  const ref = useRef<HTMLCanvasElement>(null);
  const f = frame - PRE;
  const tSec = ((starts?.[index] ?? 0) + frame) / fps;

  // Camera: carries on from the previous stage scene, eases to this scene's framing, and drifts.
  const target = plan ? camOf(plan) : { x: 540, y: 920, z: 1 };
  const from = prevPlan ? camOf(prevPlan) : { x: target.x, y: target.y + 10, z: target.z * 1.05 };
  const pc = eInOut(f / 40);
  const cam: Cam = {
    x: lerp(from.x, target.x, pc) + Math.sin(tSec * 0.13) * 9,
    y: lerp(from.y, target.y, pc) + Math.cos(tSec * 0.1) * 7,
    z: lerp(from.z, target.z, pc) * (1 + 0.012 * Math.sin(tSec * 0.09)),
  };

  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv || !plan) return;
    const ctx = cv.getContext("2d")!;
    if (!SPRITES) SPRITES = { w: sprite([236, 236, 240]), b: sprite([64, 156, 255]) };
    const { w: sw, b: sb } = SPRITES;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 1080, 1920);
    ctx.globalCompositeOperation = "lighter";
    ctx.setTransform(cam.z, 0, 0, cam.z, FOCUS.x - cam.x * cam.z, FOCUS.y - cam.y * cam.z);
    const put = (d: Dot) => {
      const size = d.s * 10;
      const h = size / 2;
      if (d.b < 0.98) {
        ctx.globalAlpha = Math.min(1, d.a * (1 - d.b));
        ctx.drawImage(sw, d.x - h, d.y - h, size, size);
      }
      if (d.b > 0.02) {
        ctx.globalAlpha = Math.min(1, d.a * d.b);
        ctx.drawImage(sb, d.x - h, d.y - h, size, size);
      }
    };
    const buf: Dot[] = [];
    const fillBuf: Fill[] = [];
    // Faint bodies under racks, pipes, boxes and queues, faded with the node.
    const paintBodies = (k: number) => {
      if (!fillBuf.length || k <= 0.01) return;
      ctx.globalAlpha = 1;
      paintFills(ctx, fillBuf, k);
    };
    const posOf = (id: string) => {
      const n = plan.byId.get(id);
      return n ? posAt(n, f) : { x: 540, y: 920 };
    };

    // Nodes leaving: the previous scene's nodes that this scene does not keep.
    if (prevPlan && f < 40) {
      for (const n of prevPlan.nodes) {
        const keep = plan.byId.get(n.def.id);
        if (keep && keep.persisted) continue;
        buf.length = 0;
        fillBuf.length = 0;
        const fe = prevPlan.dur + f;
        const L = nodeDots(buf, n, n.pos, fe, tSec, 0, fillBuf);
        paintBodies(1 - eInOut(f / 26));
        transformDots(buf, n.seed, f, put, { appear: -999, inDur: 1, outAt: 0, outDur: 26, jit: L.jit, tSec });
      }
      for (const l of prevPlan.links) {
        if (plan.links.some((x) => x.key === l.key && x.persisted)) continue;
        const a = prevPlan.byId.get(l.a)!;
        const b = prevPlan.byId.get(l.b)!;
        const pa = edgePoint(a.pos, a.geo, a.def.kind, b.pos);
        const pb = edgePoint(b.pos, b.geo, b.def.kind, a.pos);
        const c = linkBez(pa, pb);
        const nDots = Math.floor(Math.hypot(pb.x - pa.x, pb.y - pa.y) / 9);
        const fade = 1 - eInOut(f / 16);
        for (let i = 0; i <= nDots; i++) {
          const p = bez(c, i / Math.max(1, nDots));
          put({ x: p.x, y: p.y, s: 1.2, a: 0.4 * fade, b: 0 });
        }
      }
    }

    // Links.
    for (const l of plan.links) {
      const A = plan.byId.get(l.a)!;
      const B = plan.byId.get(l.b)!;
      const ca = posAt(A, f);
      const cb = posAt(B, f);
      const pa = edgePoint(ca, A.geo, A.def.kind, cb);
      const pb = edgePoint(cb, B.geo, B.def.kind, ca);
      const c = linkBez(pa, pb);
      const nDots = Math.max(3, Math.floor(Math.hypot(pb.x - pa.x, pb.y - pa.y) / 9));
      const drawn = l.persisted ? 1 : eInOut((f - l.appear) / 18);
      if (drawn <= 0) continue;
      let broken = l.changes[0].broken;
      let since = -999;
      for (const ch of l.changes) if (ch.f <= f) { broken = ch.broken; since = ch.f; }
      const bk = broken ? (since < -900 ? 1 : eInOut((f - since) / 16)) : 0;
      const active = plan.flowing.some((x) => x.f0 <= f && f <= x.f1 + 10 && ((x.a === l.a && (x.b === l.b || x.b === "*")) || (x.a === l.b && x.b === l.a)));
      const dim = Math.min(lookAt(A, f).dim, lookAt(B, f).dim);
      for (let i = 0; i <= nDots; i++) {
        const u = i / nDots;
        if (u > drawn) break;
        const gap = bk > 0 && i % 4 >= 2 ? 1 - bk : 1;
        const p = bez(c, u);
        put({ x: p.x, y: p.y, s: 1.25, a: gap * lerp(active ? 0.8 : 0.5, 0.18, bk) * Math.max(0.5, dim), b: active ? 1 - bk : 0.25 * (1 - bk) });
      }
    }

    // Nodes.
    for (const n of plan.nodes) {
      if (f < n.appear) continue;
      buf.length = 0;
      fillBuf.length = 0;
      const c = posAt(n, f);
      const hits = plan.arrivals.get(n.def.id);
      let last = -1e9;
      if (hits) for (const h of hits) if (h <= f && h > last) last = h;
      const L = nodeDots(buf, n, c, f, tSec, flashOf(hits, f), fillBuf, last > -1e8 ? f - last : undefined);
      paintBodies(n.persisted ? 1 : eInOut((f - n.appear) / 36));
      transformDots(buf, n.seed, f, put, { appear: n.persisted ? -999 : n.appear, inDur: n.fromPos ? 42 : 36, from: n.fromPos, jit: L.jit, tSec });
    }

    // Packets: a glowing head with a fading tail.
    for (const sg of plan.segs) {
      const u = (f - sg.t0) / sg.dur;
      if (u < 0 || u > 1) continue;
      const A = plan.byId.get(sg.a)!;
      const B = plan.byId.get(sg.b)!;
      let ca = posOf(sg.a);
      const cb = posOf(sg.b);
      let pa: P;
      if (sg.member >= 0 && A.geo.crowd) {
        const m = A.geo.crowd[sg.member];
        ca = { x: ca.x + m.p.x, y: ca.y + m.p.y };
        pa = { x: ca.x + 16, y: ca.y };
      } else pa = edgePoint(ca, A.geo, A.def.kind, cb);
      const pb = edgePoint(cb, B.geo, B.def.kind, ca);
      const c = linkBez(pa, pb);
      const ue = eInOut(u) * 0.85 + u * 0.15;
      const fade = sg.drop ? 1 - clamp01((u - 0.75) / 0.25) : 1;
      for (let k = sg.tail; k >= 0; k--) {
        const uu = ue - k * 0.022;
        if (uu < 0) continue;
        const p = bez(c, uu);
        const q = 1 - k / (sg.tail + 1);
        put({ x: p.x, y: p.y, s: sg.s * (0.45 + 0.55 * q), a: q * q * fade, b: sg.blue ? 1 : 0 });
      }
    }
  });

  if (!plan) return null;

  // ---------- DOM text: labels, box text, chips, badges, stat ----------
  const vis = (at: number, dur = 12) => (at < -900 ? 1 : eOut((f - at) / dur));
  const fx = (v: number, dy = 8): React.CSSProperties => ({ opacity: clamp01(v), filter: v < 1 ? `blur(${(1 - clamp01(v)) * 10}px)` : undefined, transform: `translateY(${(1 - clamp01(v)) * dy}px)` });
  const at = (p: P, v: number, child: React.ReactNode, key: string) =>
    v <= 0.001 ? null : (
      <div key={key} style={{ position: "absolute", left: p.x, top: p.y, transform: "translate(-50%, -50%)" }}>
        <div style={fx(v)}>{child}</div>
      </div>
    );
  // A small pill in the background colour, so a link that passes under a label runs behind it.
  const label = (s: string) => (
    <div style={{ fontFamily: fonts.mono, fontSize: 24, color: colors.dim, whiteSpace: "nowrap", background: colors.board, borderRadius: 8, padding: "2px 10px" }}>{s}</div>
  );
  const chip = (s: string) => (
    <div style={{ fontFamily: fonts.mono, fontSize: 23, color: "#C9C9CE", background: colors.card, border: `1px solid ${colors.grid}`, borderRadius: 999, padding: "9px 20px", whiteSpace: "nowrap" }}>{s}</div>
  );
  const badge = (v: number) => (
    <div style={{ width: 46, height: 46, borderRadius: 23, background: "#F2F2F4", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 30px rgba(255,255,255,0.25)", transform: `scale(${0.4 + 0.6 * eOut(v)})` }}>
      <svg width="18" height="18" viewBox="0 0 18 18">
        <path d="M3 3 L15 15 M15 3 L3 15" stroke="#0A0A0A" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </div>
  );
  const items: React.ReactNode[] = [];
  const nodeIn = (n: NodePlan) => (n.persisted ? 1 : vis(n.appear + 14, 16));
  for (const n of plan.nodes) {
    const c = posAt(n, f);
    const v = nodeIn(n) * (lookAt(n, f).dim < 0.5 ? 0.6 : 1);
    if (n.def.label) items.push(at({ x: c.x, y: c.y + n.geo.hh + (n.def.size === "lg" ? 50 : 38) }, v, label(n.def.label), `l${n.def.id}`));
    if (n.def.text && (n.def.kind === "box" || n.def.kind === "phone"))
      items.push(
        at(c, v * lookAt(n, f).dim ** 0.5, <div style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 30, color: colors.ink, textAlign: "center", width: n.geo.hw * 2 - 30, lineHeight: 1.15 }}>{n.def.text}</div>, `t${n.def.id}`),
      );
    const L = lookAt(n, f);
    if (L.state === "down") items.push(at(c, 1, badge(L.since < -900 ? 1 : clamp01((f - L.since - 3) / 10)), `x${n.def.id}`));
  }
  if (prevPlan && f < 20) {
    for (const n of prevPlan.nodes) {
      if (plan.byId.get(n.def.id)?.persisted) continue;
      const v = 1 - eInOut(f / 14);
      if (n.def.label) items.push(at({ x: n.pos.x, y: n.pos.y + n.geo.hh + 38 }, v, label(n.def.label), `ol${n.def.id}`));
      if (n.def.text) items.push(at(n.pos, v, <div style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 30, color: colors.ink }}>{n.def.text}</div>, `ot${n.def.id}`));
    }
    for (const ch of prevPlan.chips) {
      if (plan.chips.some((x) => x.persisted && x.text === ch.text)) continue;
      const n = prevPlan.byId.get(ch.near)!;
      const y = ch.side === "above" ? n.pos.y - n.geo.hh - 58 : n.pos.y + n.geo.hh + (n.def.label ? 92 : 48);
      items.push(at({ x: n.pos.x, y }, 1 - eInOut(f / 12), chip(ch.text), `oc${ch.text}`));
    }
  }
  plan.chips.forEach((ch, k) => {
    const n = plan.byId.get(ch.near)!;
    const c = posAt(n, f);
    const y = ch.side === "above" ? c.y - n.geo.hh - 58 : c.y + n.geo.hh + (n.def.label ? 92 : 48);
    const v = Math.min(vis(ch.at), 1 - eInOut((f - ch.until) / 10));
    items.push(at({ x: c.x, y }, v, chip(ch.text), `c${k}`));
  });

  let statEl: React.ReactNode = null;
  const st = plan.stat;
  const prevSt = prevPlan?.stat;
  const fmt = (x: number) => (Math.abs(x) >= 1000 ? Math.round(x).toLocaleString("en-IN") : `${Math.round(x * 10) / 10}`);
  if (st) {
    const v = st.persisted ? 1 : vis(st.at, 14);
    const pv = st.at < -900 ? 1 : eInOut((f - st.at) / 50);
    const val = lerp(st.from, st.to, Math.pow(pv, st.to > st.from * 10 ? 2.2 : 1));
    statEl = (
      <div style={{ position: "absolute", top: layout.statY - 40, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 10, ...fx(v, 12) }}>
        <DotText text={fmt(val)} size={120} at={st.persisted ? -999 : st.at} />
        {st.unit ? <span style={{ fontFamily: fonts.mono, fontSize: 28, color: colors.dim, marginBottom: 24 }}>{st.unit}</span> : null}
      </div>
    );
  } else if (prevSt && f < 20) {
    statEl = (
      <div style={{ position: "absolute", top: layout.statY - 40, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 10, ...fx(1 - eInOut(f / 14), 12) }}>
        <DotText text={fmt(prevSt.to)} size={120} at={-999} />
        {prevSt.unit ? <span style={{ fontFamily: fonts.mono, fontSize: 28, color: colors.dim, marginBottom: 24 }}>{prevSt.unit}</span> : null}
      </div>
    );
  }

  return (
    <AbsoluteFill>
      <canvas ref={ref} width={1080} height={1920} style={{ position: "absolute", inset: 0 }} />
      <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${FOCUS.x - cam.x * cam.z}px, ${FOCUS.y - cam.y * cam.z}px) scale(${cam.z})` }}>{items}</div>
      {statEl}
    </AbsoluteFill>
  );
};
