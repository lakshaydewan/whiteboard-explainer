import React from "react";
import { colors } from "../theme";
import { jit } from "./anim";

// Orbs are the moving parts of the board: requests, tokens, messages, packets.
// They are plain marker dots (a filled circle with an ink rim and a small shine), so they
// belong to the whiteboard rather than looking like a separate motion-graphics layer.

export type OrbTone = "blue" | "red" | "empty" | "ink" | "yellow";
const FILL: Record<OrbTone, string> = {
  blue: colors.blue,
  red: colors.red,
  empty: colors.card,
  ink: colors.ink,
  yellow: colors.highlight,
};

export const Orb: React.FC<{ x: number; y: number; r?: number; tone?: OrbTone; opacity?: number; scale?: number }> = ({
  x,
  y,
  r = 22,
  tone = "blue",
  opacity = 1,
  scale = 1,
}) => {
  if (opacity <= 0.01 || scale <= 0.01) return null;
  const R = r * scale;
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={R} fill={FILL[tone]} stroke={colors.ink} strokeWidth={tone === "empty" ? 4 : 3} />
      {tone !== "empty" ? <circle cx={x - R * 0.32} cy={y - R * 0.34} r={R * 0.22} fill="#FFFFFF" opacity={0.55} /> : null}
    </g>
  );
};

// An empty slot: a faint dashed circle where an orb can sit.
export const Slot: React.FC<{ x: number; y: number; r?: number; opacity?: number }> = ({ x, y, r = 22, opacity = 1 }) => (
  <circle cx={x} cy={y} r={r} fill="none" stroke={colors.grid} strokeWidth={4} strokeDasharray="5 7" opacity={opacity} />
);

// A ring that expands and fades, for "something arrived here".
export const Pulse: React.FC<{ x: number; y: number; r: number; p: number; color?: string }> = ({ x, y, r, p, color = colors.blue }) =>
  p <= 0 || p >= 1 ? null : <circle cx={x} cy={y} r={r * (1 + p * 0.6)} fill="none" stroke={color} strokeWidth={5 * (1 - p)} opacity={1 - p} />;

// Point on a quadratic curve.
export const qpt = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, t: number) => {
  const u = 1 - t;
  return { x: u * u * x1 + 2 * u * t * cx + t * t * x2, y: u * u * y1 + 2 * u * t * cy + t * t * y2 };
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

// Hand-drawn pill (a track or queue) as one wobbly closed stroke.
export const sketchPillD = (x: number, y: number, w: number, h: number, seed = 1) => {
  const r = h / 2;
  const k = 4;
  const j = (i: number) => jit(seed + i) * k;
  return [
    `M${x + r} ${y + j(1)}`,
    `L${x + w - r} ${y + j(2)}`,
    `A${r} ${r} 0 0 1 ${x + w - r + j(3)} ${y + h}`,
    `L${x + r} ${y + h + j(4)}`,
    `A${r} ${r} 0 0 1 ${x + r + 6} ${y - 2}`,
  ].join(" ");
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
