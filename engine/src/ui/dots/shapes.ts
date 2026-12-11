// Shape generators for the dot components. Each returns the dots (and faint fills) of one shape
// at time tSec, in local coordinates around (0, 0). They hold no React state, so the stage scene
// and the components in ./components.tsx can share them.

import { arcPts, clamp01, Dot, Fill, GOLD, P, rng, rrectPts, Shape, turn } from "./core";

const depthLook = (depth: number, size: number) => ({ s: size * (0.5 + 0.7 * depth), a: 0.1 + 0.9 * Math.pow(depth, 1.25) });

// ---------- sphere ----------
// "fib": dots spread evenly over the surface (Fibonacci lattice), turning around a tilted axis.
// "rings": latitude rings with the pole facing the viewer, so the sphere reads as concentric
// circles whose dots stream around them.
export const sphereShape = (
  R: number,
  tSec: number,
  o: { style?: "fib" | "rings"; spin?: number; tilt?: number; density?: number; size?: number; phase?: number } = {},
): Shape => {
  const spin = o.spin ?? 0.35;
  const size = o.size ?? Math.max(1.2, Math.min(2.2, R / 48));
  const dots: Dot[] = [];
  if ((o.style ?? "fib") === "fib") {
    const n = Math.round(Math.max(40, Math.min(1500, R * R * 0.075 * (o.density ?? 1))));
    const yaw = tSec * spin + (o.phase ?? 0);
    const pitch = o.tilt ?? 0.38;
    for (let i = 0; i < n; i++) {
      const y0 = 1 - ((i + 0.5) / n) * 2;
      const rad = Math.sqrt(1 - y0 * y0);
      const p = turn(Math.cos(GOLD * i) * rad, y0, Math.sin(GOLD * i) * rad, yaw, pitch);
      const L = depthLook((p.z + 1) / 2, size);
      dots.push({ x: p.x * R, y: p.y * R, s: L.s, a: L.a, b: 0 });
    }
    return { dots };
  }
  const gap = Math.max(8.5, R / 13);
  const K = Math.max(4, Math.round((Math.PI * R) / gap / 1.7));
  const pitch = o.tilt ?? -0.42;
  for (let k = 0; k < K; k++) {
    const th = ((k + 0.5) / K) * Math.PI;
    const m = Math.max(6, Math.round((2 * Math.PI * R * Math.sin(th)) / gap));
    const rot = tSec * spin * 0.6 * (k % 2 ? 1 : -1) + (o.phase ?? 0) + k * 0.7;
    for (let j = 0; j < m; j++) {
      const ph = (j / m) * Math.PI * 2 + rot;
      const x = Math.sin(th) * Math.cos(ph);
      const y = Math.sin(th) * Math.sin(ph);
      const z = Math.cos(th);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const py = y * cp - z * sp;
      const pz = y * sp + z * cp;
      const L = depthLook((pz + 1) / 2, size);
      dots.push({ x: x * R, y: py * R, s: L.s, a: L.a, b: 0 });
    }
  }
  return { dots };
};

// ---------- cube (a cache, a container) ----------
const cubeUnit = new Map<number, [number, number, number][]>();
const cubePoints = (n: number) => {
  const hit = cubeUnit.get(n);
  if (hit) return hit;
  const seen = new Set<string>();
  const pts: [number, number, number][] = [];
  const add = (x: number, y: number, z: number) => {
    const k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (!seen.has(k)) { seen.add(k); pts.push([x, y, z]); }
  };
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      const u = -1 + (2 * i) / n;
      const v = -1 + (2 * j) / n;
      add(u, v, -1); add(u, v, 1); add(u, -1, v); add(u, 1, v); add(-1, u, v); add(1, u, v);
    }
  cubeUnit.set(n, pts);
  return pts;
};
export const cubeShape = (S: number, tSec: number, o: { spin?: number; tilt?: number; size?: number; phase?: number } = {}): Shape => {
  const n = Math.max(5, Math.round(S / 19));
  const half = S / 2;
  const yaw = 0.62 + tSec * (o.spin ?? 0.3) + (o.phase ?? 0);
  const pitch = o.tilt ?? 0.5;
  const size = o.size ?? Math.max(1.4, Math.min(2.4, S / 80));
  const dots: Dot[] = [];
  for (const [x, y, z] of cubePoints(n)) {
    const p = turn(x, y, z, yaw, pitch);
    const persp = 1 + p.z * 0.07;
    // Edges (two coordinates at the limit) are brighter and bigger than face dots, so the cube
    // keeps its shape when it is small or seen face-on.
    const edge = (Math.abs(x) > 0.999 ? 1 : 0) + (Math.abs(y) > 0.999 ? 1 : 0) + (Math.abs(z) > 0.999 ? 1 : 0) >= 2;
    const depth = (p.z / 1.732 + 1) / 2;
    const L = depthLook(depth, size);
    dots.push({ x: p.x * half * persp, y: p.y * half * persp, s: L.s * (edge ? 1.2 : 0.85), a: L.a * (edge ? 1 : 0.45) * (0.4 + 0.6 * depth), b: 0 });
  }
  return { dots };
};

// ---------- cylinder (a database) ----------
// Stacked rings seen from slightly above, a filled top made of smaller rings, and dots that
// stream around each ring. `pulse` (0..1 down the stack) lights one band blue: a write landing.
export const cylinderShape = (
  rx: number,
  h: number,
  tSec: number,
  o: { rings?: number; spin?: number; tilt?: number; pulse?: number; size?: number } = {},
): Shape => {
  const K = Math.max(3, o.rings ?? 5);
  const tilt = o.tilt ?? 0.36;
  const gap = Math.max(6.5, rx / 15);
  const size = o.size ?? Math.max(1.2, Math.min(2, rx / 70));
  const dots: Dot[] = [];
  const ring = (r: number, yl: number, rot: number, blue: number, bright = 1) => {
    const m = Math.max(8, Math.round((2 * Math.PI * r) / gap));
    for (let j = 0; j < m; j++) {
      const ph = (j / m) * Math.PI * 2 + rot;
      const x = Math.cos(ph) * r;
      const z = Math.sin(ph) * r;
      const depth = (z / rx + 1) / 2;
      const L = depthLook(0.25 + 0.75 * depth, size);
      dots.push({ x, y: yl + z * Math.sin(tilt), s: L.s, a: L.a * bright, b: blue });
    }
  };
  for (let k = 0; k < K; k++) {
    const yl = -h / 2 + (k * h) / (K - 1);
    const pos = k / (K - 1);
    const blue = o.pulse === undefined ? 0 : Math.exp(-(((pos - o.pulse) / 0.16) ** 2));
    ring(rx, yl, tSec * (o.spin ?? 0.25) * (k % 2 ? 1 : -1), blue);
    if (k === 0) for (const f of [0.74, 0.5, 0.27]) ring(rx * f, yl, -tSec * (o.spin ?? 0.25) * 1.4, blue, 0.85);
  }
  return { dots };
};

// ---------- server rack ----------
// Stacked glassy units with dotted outlines and status LEDs that blink at their own pace.
// `active` units turn blue; `down` units go dark.
export const rackShape = (
  w: number,
  units: number,
  tSec: number,
  o: { unitH?: number; gap?: number; active?: number[]; down?: number[]; seed?: number } = {},
): Shape => {
  const uh = o.unitH ?? Math.max(34, Math.min(58, w * 0.19));
  const gp = o.gap ?? uh * 0.26;
  const H = units * uh + (units - 1) * gp;
  const r = rng(o.seed ?? 7);
  const dots: Dot[] = [];
  const fills: Fill[] = [];
  for (let k = 0; k < units; k++) {
    const y = -H / 2 + k * (uh + gp);
    const on = o.active?.includes(k) ? 1 : 0;
    const dead = o.down?.includes(k) ? 1 : 0;
    fills.push({ x: -w / 2, y, w, h: uh, r: uh * 0.3, a: 0.05 + 0.04 * on, b: on });
    for (const p of rrectPts(-w / 2, y, w, uh, uh * 0.3, 6.2)) dots.push({ x: p.x, y: p.y, s: 1.05, a: dead ? 0.25 : 0.78, b: on * 0.85 });
    const leds = 1 + Math.floor(r() * 2);
    for (let l = 0; l < leds; l++) {
      const rate = 0.7 + r() * 1.6;
      const ph = r() * 6;
      const blink = Math.sin(tSec * rate * Math.PI * 2 + ph) > -0.2 ? 1 : 0.25;
      dots.push({ x: w / 2 - uh * 0.55 - l * uh * 0.5, y: y + uh / 2, s: 2.6, a: dead ? 0.12 : 0.35 + 0.65 * blink, b: on });
    }
  }
  return { dots, fills };
};

// ---------- pipe (a queue, a topic, a stream) ----------
// A pill with glowing messages travelling through it. `accent` marks every nth message blue.
export const pipeShape = (
  w: number,
  h: number,
  tSec: number,
  o: { count?: number; speed?: number; accent?: number; blue?: boolean } = {},
): Shape => {
  const dots: Dot[] = [];
  for (const p of rrectPts(-w / 2, -h / 2, w, h, h / 2, 6.2)) dots.push({ x: p.x, y: p.y, s: 1.05, a: 0.8, b: o.blue ? 0.8 : 0 });
  const count = o.count ?? 6;
  const x0 = -w / 2 + h * 0.6;
  const span = w - h * 1.2;
  const step = span / count;
  const speed = o.speed ?? 60;
  for (let i = 0; i < count; i++) {
    const raw = i * step + tSec * speed;
    const u = (((raw % span) + span) % span) / span;
    const edge = Math.min(1, u / 0.08, (1 - u) / 0.08);
    const idx = Math.floor(raw / span) * count + i;
    const blue = o.accent && idx % o.accent === 0 ? 1 : 0;
    dots.push({ x: x0 + u * span, y: 0, s: Math.max(2.4, h * 0.075), a: 0.95 * clamp01(edge), b: blue || (o.blue ? 1 : 0) });
  }
  return { dots, fills: [{ x: -w / 2, y: -h / 2, w, h, r: h / 2, a: 0.045 }] };
};

// ---------- grid (a population, a heatmap, a disk) ----------
// A square grid of dots that ripples on from the centre (`reveal` 0..1). A blue cluster grows
// at `cluster` (centre in grid cells, radius in cells, p 0..1) and its dots shiver.
export const gridShape = (
  cols: number,
  rows: number,
  gap: number,
  tSec: number,
  o: { reveal?: number; cluster?: { cx: number; cy: number; r: number; p: number }; size?: number } = {},
): Shape => {
  const dots: Dot[] = [];
  const W = (cols - 1) * gap;
  const H = (rows - 1) * gap;
  const maxD = Math.hypot(W, H) / 2;
  const rev = o.reveal ?? 1;
  const size = o.size ?? Math.max(1.4, Math.min(3, gap / 9));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = -W / 2 + i * gap;
      const y = -H / 2 + j * gap;
      const d = Math.hypot(x, y) / maxD;
      const on = clamp01((rev * 1.25 - d) / 0.25);
      if (on <= 0) continue;
      let b = 0;
      let jx = 0;
      let jy = 0;
      if (o.cluster) {
        const c = o.cluster;
        const dc = Math.hypot(i - c.cx, j - c.cy) / Math.max(0.01, c.r * c.p);
        if (dc < 1) {
          b = clamp01((1 - dc) * 3);
          jx = Math.sin(tSec * 7 + i * 1.7 + j) * gap * 0.12 * b;
          jy = Math.cos(tSec * 6 + j * 2.1 + i) * gap * 0.12 * b;
        }
      }
      dots.push({ x: x + jx, y: y + jy, s: size * (0.6 + 0.4 * on), a: (0.35 + 0.6 * on) * on, b });
    }
  return { dots };
};

// ---------- user ----------
// A small turning sphere for the head over dotted shoulder arcs.
export const userShape = (R: number, tSec: number, o: { phase?: number } = {}): Shape => {
  const head = sphereShape(R * 0.36, tSec, { spin: 0.5, phase: o.phase, size: Math.max(1, R / 70) }).dots.map((d) => ({ ...d, y: d.y - R * 0.38 }));
  const dots: Dot[] = [...head];
  const gap = Math.max(5.5, R / 14);
  for (const [k, f] of [0.78, 0.6, 0.42].entries())
    for (const p of arcPts(0, R * 0.78, R * f, Math.PI * 1.08, Math.PI * 1.92, gap)) dots.push({ x: p.x, y: p.y, s: Math.max(1, R / 75), a: 0.85 - k * 0.12, b: 0 });
  return { dots };
};

// ---------- phone ----------
// A dotted handset with a notch and a feed of faint rows that scrolls up.
export const phoneShape = (w: number, h: number, tSec: number, o: { notify?: number; feed?: boolean } = {}): Shape => {
  const dots: Dot[] = [];
  for (const p of rrectPts(-w / 2, -h / 2, w, h, w * 0.2, 6.2)) dots.push({ x: p.x, y: p.y, s: 1.1, a: 0.85, b: 0 });
  for (let x = -w * 0.12; x <= w * 0.12; x += 6) dots.push({ x, y: -h / 2 + h * 0.07, s: 1, a: 0.7, b: 0 });
  for (let x = -w * 0.16; x <= w * 0.16; x += 6) dots.push({ x, y: h / 2 - h * 0.05, s: 0.9, a: 0.5, b: 0 });
  const top = -h / 2 + h * 0.15;
  const bot = o.feed === false ? top - 1 : h / 2 - h * 0.12;
  const rowH = 22;
  const off = (tSec * 14) % rowH;
  const r = rng(11);
  const lens = Array.from({ length: 40 }, () => 0.35 + r() * 0.55);
  for (let k = 0; k < 40; k++) {
    const y = top + k * rowH - off;
    if (y > bot) break;
    if (y < top) continue;
    const fade = Math.min(1, (y - top) / 20, (bot - y) / 20);
    const idx = (k + Math.floor((tSec * 14) / rowH)) % 40;
    const len = (w - 36) * lens[idx];
    for (let x = -w / 2 + 18; x < -w / 2 + 18 + len; x += 5.5) dots.push({ x, y, s: 0.9, a: 0.32 * fade, b: 0 });
  }
  if (o.notify !== undefined) {
    const pulse = 0.5 + 0.5 * Math.sin(tSec * 5);
    dots.push({ x: w / 2 - 14, y: -h / 2 + 16, s: 4 + 1.5 * pulse * o.notify, a: o.notify, b: 1 });
  }
  return { dots };
};

// ---------- signal (wifi, a broadcast) ----------
// Arcs that light up from the inside out, over and over.
export const signalShape = (R: number, tSec: number, o: { arcs?: number; period?: number } = {}): Shape => {
  const n = o.arcs ?? 4;
  const per = o.period ?? 1.8;
  const cy = R * 0.5;
  const dots: Dot[] = [{ x: 0, y: cy, s: Math.max(2.5, R / 34), a: 1, b: 0.4 }];
  const gap = Math.max(6, R / 15);
  for (let k = 0; k < n; k++) {
    const rr = (R * (k + 1)) / n;
    const ph = ((tSec / per - k * 0.18) % 1 + 1) % 1;
    const lit = Math.exp(-(((ph - 0.15) / 0.12) ** 2));
    for (const p of arcPts(0, cy, rr, Math.PI * 1.22, Math.PI * 1.78, gap)) dots.push({ x: p.x, y: p.y, s: Math.max(1.2, R / 80) * (1 + 0.5 * lit), a: 0.35 + 0.65 * lit, b: lit * 0.9 });
  }
  return { dots };
};

// ---------- rings (a load balancer, a hub, a connection pool) ----------
// Concentric dotted circles turning in opposite directions around a bright centre.
export const ringsShape = (R: number, tSec: number, o: { count?: number; spin?: number } = {}): Shape => {
  const n = o.count ?? 3;
  const dots: Dot[] = [{ x: 0, y: 0, s: Math.max(2, R / 22), a: 1, b: 0 }];
  for (let k = 0; k < n; k++) {
    const rr = R * (1 - (k * 0.62) / Math.max(1, n - 1));
    const m = Math.max(8, Math.round((2 * Math.PI * rr) / 7));
    const rot = tSec * (o.spin ?? 0.5) * (k % 2 ? -1 : 1);
    for (let j = 0; j < m; j++) {
      const a = (j / m) * Math.PI * 2 + rot;
      dots.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, s: 1.1, a: 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(a * 2 + tSec * 2)), b: 0 });
    }
  }
  return { dots };
};

// ---------- cloud ----------
// A dotted cloud outline whose dots slowly shimmer.
export const cloudShape = (w: number, tSec: number): Shape => {
  const C = [
    { x: -0.27 * w, y: 0.04 * w, r: 0.19 * w },
    { x: -0.02 * w, y: -0.08 * w, r: 0.27 * w },
    { x: 0.26 * w, y: 0.03 * w, r: 0.2 * w },
  ];
  const base = 0.2 * w;
  const gap = Math.max(6.2, w / 48);
  // Inside another circle, or inside the body between the outer circles: not on the outline.
  const inside = (p: P, skip: number) =>
    C.some((c, i) => i !== skip && Math.hypot(p.x - c.x, p.y - c.y) < c.r - 1) || (p.x > C[0].x && p.x < C[2].x && p.y > C[1].y);
  const dots: Dot[] = [];
  C.forEach((c, i) => {
    for (const p of arcPts(c.x, c.y, c.r, 0, Math.PI * 2, gap)) if (p.y < base - gap * 0.5 && !inside(p, i)) dots.push({ x: p.x, y: p.y, s: 1.15, a: 0.8, b: 0 });
  });
  const x0 = C[0].x - Math.sqrt(Math.max(0, C[0].r ** 2 - (base - C[0].y) ** 2));
  const x1 = C[2].x + Math.sqrt(Math.max(0, C[2].r ** 2 - (base - C[2].y) ** 2));
  for (let x = x0; x <= x1; x += gap) dots.push({ x, y: base, s: 1.15, a: 0.8, b: 0 });
  dots.forEach((d, i) => (d.a *= 0.75 + 0.25 * Math.sin(tSec * 3 + i * 0.37)));
  return { dots };
};

// ---------- link ----------
// A curved path between two points: faint dots, an optional draw-in, and blue packets with tails.
export const linkShape = (
  a: P,
  b: P,
  tSec: number,
  o: { bend?: number; packets?: number; speed?: number; progress?: number; beam?: boolean; back?: boolean } = {},
): Shape => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const bend = o.bend ?? 0;
  const nx = -dy / len;
  const ny = dx / len;
  const c1 = { x: a.x + dx * 0.33 + nx * bend, y: a.y + dy * 0.33 + ny * bend };
  const c2 = { x: a.x + dx * 0.67 + nx * bend, y: a.y + dy * 0.67 + ny * bend };
  const at = (u: number): P => {
    const v = 1 - u;
    return {
      x: v * v * v * a.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * b.x,
      y: v * v * v * a.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * b.y,
    };
  };
  const prog = o.progress ?? 1;
  const dots: Dot[] = [];
  const n = Math.max(4, Math.round(len / (o.beam ? 2.5 : 9)));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    if (u > prog) break;
    const p = at(u);
    dots.push(o.beam ? { x: p.x, y: p.y, s: 1.3, a: 0.55 * (0.4 + 0.6 * u), b: 1 } : { x: p.x, y: p.y, s: 1, a: 0.3, b: 0 });
  }
  if (o.beam && prog > 0) {
    const p = at(Math.min(1, prog));
    dots.push({ x: p.x, y: p.y, s: 3.4, a: 1, b: 1 });
  }
  const k = o.packets ?? 0;
  for (let j = 0; j < k && prog >= 1; j++) {
    let u = ((tSec * (o.speed ?? 0.6) + j / k) % 1 + 1) % 1;
    if (o.back) u = 1 - u;
    for (let t = 0; t < 7; t++) {
      const ut = o.back ? u + t * 0.012 : u - t * 0.012;
      if (ut < 0 || ut > 1) continue;
      const p = at(ut);
      dots.push({ x: p.x, y: p.y, s: t === 0 ? 3 : 2.2 - t * 0.22, a: t === 0 ? 1 : 0.7 - t * 0.09, b: 1 });
    }
  }
  return { dots };
};
