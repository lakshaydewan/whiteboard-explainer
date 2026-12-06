import React from "react";
import { useCurrentFrame } from "remotion";
import { colors } from "../theme";
import { jit, prog } from "./anim";

type Stroke = { color?: string; width?: number; at: number; dur?: number; seed?: number; dash?: boolean };

// A path that draws itself on from frame `at`.
export const DrawPath: React.FC<Stroke & { d: string; fill?: string }> = ({
  d,
  color = colors.ink,
  width = 5,
  at,
  dur = 14,
  fill = "none",
  dash,
}) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, dur);
  if (p <= 0) return null;
  return (
    <path
      d={d}
      fill={fill}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      pathLength={1}
      strokeDasharray={dash ? undefined : "1 1"}
      strokeDashoffset={dash ? undefined : 1 - p}
      opacity={dash ? p : 1}
      style={dash ? { strokeDasharray: "2 14" } : undefined}
    />
  );
};

// Hand-drawn rectangle as four slightly wobbly strokes whose ends overshoot.
export const sketchRectD = (x: number, y: number, w: number, h: number, seed = 1, k = 5) =>
  [
    `M${x - 8} ${y + jit(seed) * k} Q ${x + w / 2} ${y + jit(seed + 1) * k} ${x + w + 9} ${y + jit(seed + 2) * k}`,
    `M${x + w + jit(seed + 3) * k} ${y - 7} Q ${x + w + jit(seed + 4) * k} ${y + h / 2} ${x + w + jit(seed + 5) * k} ${y + h + 9}`,
    `M${x + w + 8} ${y + h + jit(seed + 6) * k} Q ${x + w / 2} ${y + h + jit(seed + 7) * k} ${x - 9} ${y + h + jit(seed + 8) * k}`,
    `M${x + jit(seed + 9) * k} ${y + h + 8} Q ${x + jit(seed + 10) * k} ${y + h / 2} ${x + jit(seed + 11) * k} ${y - 9}`,
  ].join(" ");

export const SketchRect: React.FC<Stroke & { x: number; y: number; w: number; h: number }> = ({
  x,
  y,
  w,
  h,
  seed = 1,
  ...s
}) => <DrawPath d={sketchRectD(x, y, w, h, seed)} {...s} />;

// Loose ellipse that does not quite close, like circling something with a pen.
export const sketchEllipseD = (cx: number, cy: number, rx: number, ry: number, seed = 1) => {
  const pts: string[] = [];
  const steps = 28;
  const start = -0.6 + jit(seed) * 0.2;
  for (let i = 0; i <= steps; i++) {
    const a = start + (i / steps) * Math.PI * 2.12;
    const r = 1 + jit(seed + i) * 0.035;
    pts.push(`${cx + Math.cos(a) * rx * r} ${cy + Math.sin(a) * ry * r}`);
  }
  return `M${pts[0]} ` + pts.slice(1).map((p) => `L${p}`).join(" ");
};

export const SketchEllipse: React.FC<Stroke & { cx: number; cy: number; rx: number; ry: number }> = ({
  cx,
  cy,
  rx,
  ry,
  seed = 1,
  ...s
}) => <DrawPath d={sketchEllipseD(cx, cy, rx, ry, seed)} {...s} />;

// Control point of SketchArrow's curve, so orbs can travel along the same path.
export const arrowCtrl = (x1: number, y1: number, x2: number, y2: number, bend = 0.15, seed = 1) => ({
  mx: (x1 + x2) / 2 - (y2 - y1) * bend + jit(seed) * 6,
  my: (y1 + y2) / 2 + (x2 - x1) * bend + jit(seed + 1) * 6,
});

// Curved arrow from (x1,y1) to (x2,y2). `bend` pushes the curve sideways.
export const SketchArrow: React.FC<
  Stroke & { x1: number; y1: number; x2: number; y2: number; bend?: number; head?: number }
> = ({ x1, y1, x2, y2, bend = 0.15, head = 22, at, dur = 12, color = colors.ink, width = 5, seed = 1, dash }) => {
  const frame = useCurrentFrame();
  const { mx, my } = arrowCtrl(x1, y1, x2, y2, bend, seed);
  const ang = Math.atan2(y2 - my, x2 - mx);
  const a1 = ang + Math.PI * 0.82;
  const a2 = ang - Math.PI * 0.82;
  const headD = `M${x2 + Math.cos(a1) * head} ${y2 + Math.sin(a1) * head} L${x2} ${y2} L${x2 + Math.cos(a2) * head} ${y2 + Math.sin(a2) * head}`;
  const headOn = prog(frame, at + dur - 2, 5) > 0;
  return (
    <>
      <DrawPath d={`M${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} at={at} dur={dur} color={color} width={width} dash={dash} />
      {headOn ? <DrawPath d={headD} at={at + dur - 2} dur={5} color={color} width={width} /> : null}
    </>
  );
};

// Hand-drawn tick or cross mark.
export const Mark: React.FC<{ kind: "tick" | "cross" | "dot"; x: number; y: number; size?: number; at: number; color?: string }> = ({
  kind,
  x,
  y,
  size = 40,
  at,
  color,
}) => {
  const s = size;
  if (kind === "tick")
    return <DrawPath d={`M${x} ${y + s * 0.5} L${x + s * 0.38} ${y + s * 0.9} L${x + s} ${y}`} at={at} dur={8} width={6} color={color ?? colors.blue} />;
  if (kind === "cross")
    return (
      <>
        <DrawPath d={`M${x} ${y} L${x + s} ${y + s}`} at={at} dur={5} width={6} color={color ?? colors.red} />
        <DrawPath d={`M${x + s} ${y} L${x} ${y + s}`} at={at + 4} dur={5} width={6} color={color ?? colors.red} />
      </>
    );
  return <DrawPath d={sketchEllipseD(x + s / 2, y + s / 2, s * 0.18, s * 0.18, 3)} at={at} dur={6} width={10} color={color ?? colors.ink} />;
};

// Full-frame SVG layer for drawing on.
export const Canvas: React.FC<{ children: React.ReactNode; h?: number }> = ({ children, h = 1920 }) => (
  <svg width={1080} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
    {children}
  </svg>
);
