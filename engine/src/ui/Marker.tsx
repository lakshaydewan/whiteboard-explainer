import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { colors, fonts } from "../theme";
import { prog } from "./anim";

// Text that comes in out of a blur, the reference reels' text reveal.
export const WriteOn: React.FC<{
  at: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
  dur?: number;
}> = ({ at, children, style, dur }) => {
  const frame = useCurrentFrame();
  const d = dur ?? 12;
  const p = interpolate(frame, [at, at + d], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (p <= 0) return <div style={{ ...style, visibility: "hidden" }}>{children}</div>;
  const e = 1 - Math.pow(1 - p, 3);
  return <div style={{ ...style, opacity: e, filter: p < 1 ? `blur(${(1 - e) * 10}px)` : undefined, transform: `${style?.transform ?? ""} translateY(${(1 - e) * 8}px)` }}>{children}</div>;
};

// Blue text-selection swipe behind inline text.
export const Highlight: React.FC<{ at: number; children: React.ReactNode; color?: string }> = ({
  at,
  children,
  color = colors.highlight,
}) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, 10);
  return (
    <span
      style={{
        backgroundImage: `linear-gradient(transparent 8%, ${color} 8%, ${color} 96%, transparent 96%)`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${p * 100}% 100%`,
        padding: "0 6px",
        margin: "0 -2px",
        boxDecorationBreak: "clone",
        WebkitBoxDecorationBreak: "clone",
      }}
    >
      {children}
    </span>
  );
};

// A fact card: dark fill, hairline border, rounded corners. (It replaced the sticky note.)
export const Sticky: React.FC<{
  at: number;
  children: React.ReactNode;
  x: number;
  y: number;
  w: number;
  rotate?: number;
  size?: number;
}> = ({ at, children, x, y, w, size = 44 }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, 12);
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        background: colors.sticky,
        border: `1.5px solid ${colors.grid}`,
        borderRadius: 30,
        padding: "36px 40px",
        boxSizing: "border-box",
        boxShadow: `0 0 ${50 * p}px rgba(47,143,255,0.08)`,
        transform: `translateY(${(1 - p) * 14}px)`,
        filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined,
        opacity: p,
        fontFamily: fonts.display,
        fontWeight: 500,
        fontSize: size * 0.92,
        lineHeight: 1.28,
        letterSpacing: -0.3,
        color: colors.ink,
      }}
    >
      {children}
    </div>
  );
};

// Label positioned absolutely.
export const Hand: React.FC<{
  at: number;
  x: number;
  y: number;
  w?: number;
  size?: number;
  color?: string;
  rotate?: number;
  align?: "left" | "center" | "right";
  children: React.ReactNode;
}> = ({ at, x, y, w = 600, size = 40, color = colors.ink, rotate = 0, align = "left", children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, transform: `rotate(${rotate}deg)`, transformOrigin: "left center" }}>
    <WriteOn at={at} style={{ fontFamily: fonts.hand, fontWeight: 500, fontSize: size * 0.94, lineHeight: 1.2, color, textAlign: align, letterSpacing: -0.3 }}>
      {children}
    </WriteOn>
  </div>
);

// Width of a single line of display text, in px, from per-character estimates.
// Tuned on the old Bricolage 800 metrics, which run wider than Inter 500 to 600, so text
// sized with it fits with room to spare.
const W: Record<string, number> = { " ": 0.26, ".": 0.3, ",": 0.3, ":": 0.3, ";": 0.3, "'": 0.25, "!": 0.32, i: 0.3, l: 0.3, j: 0.3, I: 0.34, f: 0.4, t: 0.42, r: 0.44, m: 0.88, w: 0.82, M: 0.9, W: 0.98, "%": 0.86, "@": 0.95, "+": 0.62, "/": 0.42, "-": 0.42, $: 0.64, "×": 0.6 };
export const textWidth = (text: string, size: number) =>
  [...text].reduce((a, ch) => a + (W[ch] ?? (/[0-9]/.test(ch) ? 0.62 : /[A-Z]/.test(ch) ? 0.72 : 0.58)) - 0.035, 0) * size;
// Largest size in [min, max] whose single line fits `width`.
export const fitWord = (text: string, width: number, max: number, min: number) =>
  Math.max(min, Math.min(max, Math.floor(width / Math.max(textWidth(text, 1), 0.1))));
// Keeps a number and its short unit on one line ("3 AM", "10 ms", "99.9 %").
export const keepUnits = (s: string) => s.replace(/(\d) (?=[^\s\d]{1,3}(\W|$))/g, "$1 ");

export const fitSize = (text: string, width: number, max: number, min: number, ratio = 0.56, lines = 1) => {
  const longest = lines === 1 ? text.length : Math.ceil(text.length / lines) + 3;
  return Math.max(min, Math.min(max, Math.floor(width / (Math.max(longest, 1) * ratio))));
};
