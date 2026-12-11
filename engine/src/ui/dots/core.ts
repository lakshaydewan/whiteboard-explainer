// Shared math and drawing for the dot components (ui/dots). Every shape is a list of dots in
// local coordinates around (0, 0); a component turns that list into pixels with paintDots.

export type P = { x: number; y: number };
// s: dot radius in px. a: opacity 0..1. b: how blue 0..1 (0 white, 1 blue).
export type Dot = { x: number; y: number; s: number; a: number; b: number };
// Faint shapes drawn under the dots, such as the glassy body of a server unit.
export type Fill = { x: number; y: number; w: number; h: number; r: number; a: number; b?: number };
export type Shape = { dots: Dot[]; fills?: Fill[] };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const eOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const eInOut = (x: number) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const hashStr = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
export const GOLD = Math.PI * (3 - Math.sqrt(5));

// Rotate a 3D point around Y (yaw) then X (pitch). z comes out toward the viewer.
export const turn = (x: number, y: number, z: number, yaw: number, pitch: number) => {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  return { x: x1, y: y * cp - z1 * sp, z: y * sp + z1 * cp };
};

// Dots along a rounded rectangle, `gap` px apart.
export const rrectPts = (x: number, y: number, w: number, h: number, r: number, gap: number): P[] => {
  const sw = w - 2 * r;
  const sh = h - 2 * r;
  const arc = (Math.PI * r) / 2;
  const L = 2 * sw + 2 * sh + 4 * arc;
  const n = Math.max(8, Math.round(L / gap));
  const step = L / n;
  const pts: P[] = [];
  const corner = (cx: number, cy: number, a: number) => pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  for (let k = 0; k < n; k++) {
    let d = k * step;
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

// Dots along a circular arc (angles in radians, 0 = right, clockwise on screen).
export const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number, gap: number): P[] => {
  const n = Math.max(2, Math.round((Math.abs(a1 - a0) * r) / gap));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
};

// Dots switch on by flying in from scattered dust, and leave by drifting apart and fading.
export const assemble = (
  dots: Dot[],
  seed: number,
  f: number,
  o: { at: number; dur?: number; out?: number; outDur?: number; spread?: number },
): Dot[] => {
  const dur = o.dur ?? 26;
  const outDur = o.outDur ?? 22;
  const spread = o.spread ?? 120;
  if (f >= o.at + dur && (o.out === undefined || f < o.out)) return dots;
  const r = rng(seed);
  const res: Dot[] = [];
  for (const d of dots) {
    const r1 = r();
    const r2 = r();
    const r3 = r();
    const r4 = r();
    let { x, y, a, s } = d;
    const ang = r2 * Math.PI * 2;
    const pIn = eOut((f - o.at - r1 * 0.45 * dur) / (dur * 0.55));
    if (pIn <= 0) continue;
    if (pIn < 1) {
      const dist = spread * (0.35 + 0.65 * r3) * (1 - pIn);
      const swirl = (1 - pIn) * 1.3;
      x += Math.cos(ang + swirl) * dist;
      y += Math.sin(ang + swirl) * dist;
      a *= pIn;
      s *= 0.55 + 0.45 * pIn;
    }
    if (o.out !== undefined) {
      const pOut = eInOut((f - o.out - r4 * 0.4 * outDur) / (outDur * 0.6));
      if (pOut >= 1) continue;
      if (pOut > 0) {
        const dist = spread * 0.8 * (0.3 + 0.7 * r3) * pOut;
        x += Math.cos(ang - pOut) * dist;
        y += Math.sin(ang - pOut) * dist - pOut * 30;
        a *= 1 - pOut;
        s *= 1 - 0.4 * pOut;
      }
    }
    if (a > 0.004) res.push({ x, y, s, a, b: d.b });
  }
  return res;
};

// How far in (0..1) a shape is at frame f: used to fade fills with the dots.
export const presence = (f: number, at: number, out?: number, dur = 26, outDur = 22) =>
  clamp01((f - at) / dur) * (out === undefined ? 1 : 1 - clamp01((f - out) / outDur));

// ---------- painting ----------
// A dot is a solid core with a soft halo, drawn from a small pre-rendered sprite.
const CORE = 0.17;
const sprite = (rgb: [number, number, number]) => {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  const col = (a: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
  grad.addColorStop(0, col(1));
  grad.addColorStop(CORE, col(1));
  grad.addColorStop(CORE + 0.07, col(0.3));
  grad.addColorStop(0.45, col(0.07));
  grad.addColorStop(1, col(0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
};
let SPR: { w: HTMLCanvasElement; b: HTMLCanvasElement } | null = null;

export const paintDots = (g: CanvasRenderingContext2D, dots: Dot[]) => {
  SPR = SPR ?? { w: sprite([246, 246, 250]), b: sprite([48, 146, 255]) };
  for (const d of dots) {
    const D = (2 * d.s) / CORE;
    const wa = d.a * (1 - d.b);
    const ba = d.a * d.b;
    if (wa > 0.004) {
      g.globalAlpha = Math.min(1, wa);
      g.drawImage(SPR.w, d.x - D / 2, d.y - D / 2, D, D);
    }
    if (ba > 0.004) {
      g.globalAlpha = Math.min(1, ba);
      g.drawImage(SPR.b, d.x - D / 2, d.y - D / 2, D, D);
    }
  }
  g.globalAlpha = 1;
};

export const paintFills = (g: CanvasRenderingContext2D, fills: Fill[], k: number) => {
  for (const f of fills) {
    const b = f.b ?? 0;
    g.fillStyle = `rgba(${Math.round(255 - 207 * b)},${Math.round(255 - 109 * b)},255,${f.a * k})`;
    g.beginPath();
    g.roundRect(f.x, f.y, f.w, f.h, f.r);
    g.fill();
  }
};
