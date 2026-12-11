import React, { useLayoutEffect, useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { assemble, Dot, hashStr, P, paintDots, paintFills, presence, Shape } from "./core";
import {
  cloudShape,
  cubeShape,
  cylinderShape,
  gridShape,
  linkShape,
  phoneShape,
  pipeShape,
  rackShape,
  ringsShape,
  signalShape,
  sphereShape,
  userShape,
} from "./shapes";

// Animated dot components, drawn on canvas. Each one is placed by its centre (x, y) in the
// 1080x1920 frame, assembles from scattered dust at frame `at` and dissolves at frame `out`.
// tone "blue" lights the whole shape blue, "dim" fades it back for things that are not the
// point right now.

export type Tone = "ink" | "blue" | "dim";
export type DotBase = { x: number; y: number; at?: number; out?: number; tone?: Tone; seed?: string };

const SCALE = 2;
const SPREAD = 120;

const applyTone = (dots: Dot[], tone: Tone | undefined) => {
  if (!tone || tone === "ink") return dots;
  if (tone === "blue") return dots.map((d) => ({ ...d, b: Math.max(d.b, 0.92) }));
  return dots.map((d) => ({ ...d, a: d.a * 0.38, b: d.b * 0.5 }));
};

// Low-level: a canvas of size w x h (the shape's own box) centred on (x, y), with room around it
// for the dust that flies in. `make` builds the shape for a time in seconds.
export const DotCanvas: React.FC<DotBase & { w: number; h: number; make: (tSec: number, f: number) => Shape; spread?: number }> = ({
  x,
  y,
  w,
  h,
  at = 0,
  out,
  tone,
  seed = "dot",
  make,
  spread = SPREAD,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const pad = spread + 30;
  const W = Math.ceil(w + pad * 2);
  const H = Math.ceil(h + pad * 2);
  const visible = frame >= at && (out === undefined || frame < out + 30);
  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    if (!visible) return;
    g.setTransform(SCALE, 0, 0, SCALE, (W / 2) * SCALE, (H / 2) * SCALE);
    const shape = make(frame / fps, frame);
    const k = presence(frame, at, out);
    if (shape.fills && k > 0) paintFills(g, tone === "dim" ? shape.fills.map((f) => ({ ...f, a: f.a * 0.5 })) : shape.fills, k);
    paintDots(g, assemble(applyTone(shape.dots, tone), hashStr(seed), frame, { at, out, spread }));
  });
  return (
    <canvas
      ref={ref}
      width={W * SCALE}
      height={H * SCALE}
      style={{ position: "absolute", left: x - W / 2, top: y - H / 2, width: W, height: H, pointerEvents: "none" }}
    />
  );
};

export const DotSphere: React.FC<DotBase & { r: number; style?: "fib" | "rings"; spin?: number; tilt?: number; density?: number }> = ({ r, style, spin, tilt, density, ...b }) => (
  <DotCanvas {...b} w={r * 2 + 8} h={r * 2 + 8} seed={b.seed ?? `sphere${b.x}${b.y}`} make={(t) => sphereShape(r, t, { style, spin, tilt, density, phase: (b.x + b.y) * 0.01 })} />
);

export const DotCube: React.FC<DotBase & { size: number; spin?: number }> = ({ size, spin, ...b }) => (
  <DotCanvas {...b} w={size * 1.9} h={size * 1.9} seed={b.seed ?? `cube${b.x}${b.y}`} make={(t) => cubeShape(size, t, { spin })} />
);

// `writes`: frames at which a blue band runs down the stack (a write landing).
export const DotCylinder: React.FC<DotBase & { r: number; h: number; rings?: number; writes?: number[] }> = ({ r, h, rings, writes, ...b }) => (
  <DotCanvas
    {...b}
    w={r * 2 + 10}
    h={h + r * 0.8 + 10}
    seed={b.seed ?? `cyl${b.x}${b.y}`}
    make={(t, f) => {
      const w = writes?.filter((s) => f >= s && f < s + 30).pop();
      return cylinderShape(r, h, t, { rings, pulse: w === undefined ? undefined : -0.2 + ((f - w) / 30) * 1.4 });
    }}
  />
);

export const DotRack: React.FC<DotBase & { w?: number; units?: number; active?: number[]; down?: number[] }> = ({ w = 260, units = 3, active, down, ...b }) => {
  const uh = Math.max(34, Math.min(58, w * 0.19));
  const H = units * uh + (units - 1) * uh * 0.26;
  return <DotCanvas {...b} w={w + 10} h={H + 10} seed={b.seed ?? `rack${b.x}${b.y}`} make={(t) => rackShape(w, units, t, { active, down, seed: Math.round(b.x + b.y) })} />;
};

export const DotPipe: React.FC<DotBase & { w: number; h?: number; count?: number; speed?: number; accent?: number }> = ({ w, h = 70, count, speed, accent, ...b }) => (
  <DotCanvas {...b} w={w + 10} h={h + 10} seed={b.seed ?? `pipe${b.x}${b.y}`} make={(t) => pipeShape(w, h, t, { count, speed, accent, blue: b.tone === "blue" })} />
);

// `reveal`: [from, to] frames for the ripple. `cluster`: a blue patch that grows over [from, to].
export const DotGrid: React.FC<DotBase & { cols: number; rows: number; gap?: number; reveal?: [number, number]; cluster?: { cx: number; cy: number; r: number; from: number; to: number } }> = ({
  cols,
  rows,
  gap = 40,
  reveal,
  cluster,
  ...b
}) => (
  <DotCanvas
    {...b}
    w={(cols - 1) * gap + 20}
    h={(rows - 1) * gap + 20}
    spread={40}
    seed={b.seed ?? `grid${b.x}${b.y}`}
    make={(t, f) =>
      gridShape(cols, rows, gap, t, {
        reveal: reveal ? Math.max(0, Math.min(1, (f - reveal[0]) / (reveal[1] - reveal[0]))) : 1,
        cluster: cluster ? { cx: cluster.cx, cy: cluster.cy, r: cluster.r, p: Math.max(0, Math.min(1, (f - cluster.from) / (cluster.to - cluster.from))) } : undefined,
      })
    }
  />
);

export const DotUser: React.FC<DotBase & { r: number }> = ({ r, ...b }) => (
  <DotCanvas {...b} w={r * 1.8} h={r * 1.9} seed={b.seed ?? `user${b.x}${b.y}`} make={(t) => userShape(r, t, { phase: b.x * 0.01 })} />
);

export const DotPhone: React.FC<DotBase & { w?: number; h?: number; notify?: number }> = ({ w = 150, h = 290, notify, ...b }) => (
  <DotCanvas {...b} w={w + 10} h={h + 10} seed={b.seed ?? `phone${b.x}${b.y}`} make={(t) => phoneShape(w, h, t, { notify })} />
);

export const DotSignal: React.FC<DotBase & { r: number; arcs?: number }> = ({ r, arcs, ...b }) => (
  <DotCanvas {...b} w={r * 1.8} h={r * 1.6} seed={b.seed ?? `sig${b.x}${b.y}`} make={(t) => signalShape(r, t, { arcs })} />
);

export const DotRings: React.FC<DotBase & { r: number; count?: number }> = ({ r, count, ...b }) => (
  <DotCanvas {...b} w={r * 2 + 10} h={r * 2 + 10} seed={b.seed ?? `rings${b.x}${b.y}`} make={(t) => ringsShape(r, t, { count })} />
);

export const DotCloud: React.FC<DotBase & { w: number }> = ({ w, ...b }) => (
  <DotCanvas {...b} w={w * 1.05} h={w * 0.75} seed={b.seed ?? `cloud${b.x}${b.y}`} make={(t) => cloudShape(w, t)} />
);

// A link between two points in frame coordinates. It draws itself in over `draw` frames, then
// carries `packets` blue packets. `beam` makes it a solid blue line, like a live connection.
export const DotLink: React.FC<{ from: P; to: P; at?: number; out?: number; draw?: number; bend?: number; packets?: number; speed?: number; beam?: boolean; back?: boolean }> = ({
  from,
  to,
  at = 0,
  out,
  draw = 18,
  bend = 0,
  packets,
  speed,
  beam,
  back,
}) => {
  const cx = (from.x + to.x) / 2;
  const cy = (from.y + to.y) / 2;
  const w = Math.abs(to.x - from.x) + Math.abs(bend) * 2 + 20;
  const h = Math.abs(to.y - from.y) + Math.abs(bend) * 2 + 20;
  const a = { x: from.x - cx, y: from.y - cy };
  const b = { x: to.x - cx, y: to.y - cy };
  return (
    <DotCanvas
      x={cx}
      y={cy}
      w={w}
      h={h}
      at={at}
      out={out}
      spread={30}
      seed={`link${from.x}${to.x}`}
      make={(t, f) => linkShape(a, b, t, { bend, packets, speed, beam, back, progress: Math.max(0, Math.min(1, (f - at) / draw)) })}
    />
  );
};
