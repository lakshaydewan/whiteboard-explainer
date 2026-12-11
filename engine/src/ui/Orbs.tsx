import React from "react";
import { useCurrentFrame } from "remotion";
import { colors } from "../theme";

// Orbs are the moving parts: requests, tokens, messages, packets. Each one is a small
// sphere of dots that slowly turns, like the dotted spheres in the reference reels.

export type OrbTone = "blue" | "red" | "empty" | "ink" | "yellow";
const DOT: Record<OrbTone, string> = {
  blue: colors.blue,
  red: colors.red,
  empty: colors.grid,
  ink: colors.ink,
  yellow: "#FFFFFF",
};

const GOLD = Math.PI * (3 - Math.sqrt(5));

export const Orb: React.FC<{ x: number; y: number; r?: number; tone?: OrbTone; opacity?: number; scale?: number }> = ({
  x,
  y,
  r = 22,
  tone = "blue",
  opacity = 1,
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  if (opacity <= 0.01 || scale <= 0.01) return null;
  const R = r * scale;
  if (tone === "empty")
    return <circle cx={x} cy={y} r={R} fill="none" stroke={colors.dim} strokeWidth={2.6} strokeLinecap="round" strokeDasharray="0 7" opacity={opacity} />;
  const n = Math.max(18, Math.min(90, Math.round(R * R * 0.06)));
  const rot = frame * 0.03 + x * 0.013;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const ct = Math.cos(0.4);
  const st = Math.sin(0.4);
  const k = Math.max(1, R / 22);
  const col = DOT[tone];
  const dots: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const y0 = 1 - ((i + 0.5) / n) * 2;
    const rad = Math.sqrt(1 - y0 * y0);
    const x0 = Math.cos(GOLD * i) * rad;
    const z0 = Math.sin(GOLD * i) * rad;
    const x1 = x0 * cr + z0 * sr;
    const z1 = -x0 * sr + z0 * cr;
    const y2 = y0 * ct - z1 * st;
    const depth = (y0 * st + z1 * ct + 1) / 2;
    dots.push(<circle key={i} cx={x + x1 * R} cy={y + y2 * R} r={(0.75 + 1.05 * depth) * k} fill={col} opacity={0.2 + 0.8 * depth} />);
  }
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={R * 1.35} fill={col} opacity={0.07} />
      {dots}
    </g>
  );
};

// An empty slot: a faint dotted circle where an orb can sit.
export const Slot: React.FC<{ x: number; y: number; r?: number; opacity?: number }> = ({ x, y, r = 22, opacity = 1 }) => (
  <circle cx={x} cy={y} r={r} fill="none" stroke={colors.grid} strokeWidth={3} strokeLinecap="round" strokeDasharray="0 8" opacity={opacity * 1.4} />
);

// A ring of dots that expands and fades, for "something arrived here".
export const Pulse: React.FC<{ x: number; y: number; r: number; p: number; color?: string }> = ({ x, y, r, p, color = colors.blue }) =>
  p <= 0 || p >= 1 ? null : (
    <circle cx={x} cy={y} r={r * (1 + p * 0.6)} fill="none" stroke={color} strokeWidth={3.4 * (1 - p) + 1} strokeLinecap="round" strokeDasharray="0 9" opacity={1 - p} />
  );

// Point on a quadratic curve.
export const qpt = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, t: number) => {
  const u = 1 - t;
  return { x: u * u * x1 + 2 * u * t * cx + t * t * x2, y: u * u * y1 + 2 * u * t * cy + t * t * y2 };
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

// Pill (a track or queue), drawn dotted like every other outline.
export const sketchPillD = (x: number, y: number, w: number, h: number, _seed = 1) => {
  const r = h / 2;
  return [`M${x + r} ${y}`, `L${x + w - r} ${y}`, `A${r} ${r} 0 0 1 ${x + w - r} ${y + h}`, `L${x + r} ${y + h}`, `A${r} ${r} 0 0 1 ${x + r} ${y}`, "Z"].join(" ");
};

// Spawn times for a stream of orbs: one every `every` frames from `start`, faster during a burst.
export const spawnTimes = (start: number, end: number, every: number, burst?: { at: number; len: number; every: number }) => {
  const out: { t: number; inBurst: boolean }[] = [];
  if (start < 0) return out;
  let t = start;
  let guard = 0;
  while (t < end && guard++ < 600) {
    const inBurst = !!burst && burst.at >= 0 && t >= burst.at && t < burst.at + burst.len;
    out.push({ t, inBurst });
    let next = t + (inBurst ? burst!.every : every);
    // Snap into the burst exactly when it starts.
    if (burst && burst.at >= 0 && t < burst.at && next > burst.at) next = burst.at;
    t = next;
  }
  return out;
};
