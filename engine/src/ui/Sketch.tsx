import React, { useId } from "react";
import { useCurrentFrame } from "remotion";
import { colors } from "../theme";
import { prog } from "./anim";

type Stroke = { color?: string; width?: number; at: number; dur?: number; seed?: number; dash?: boolean; solid?: boolean };

// Dot size and spacing for a stroke of the old marker width, so callers keep their widths.
export const dotOf = (width: number) => {
  const d = Math.max(2.4, Math.min(4.4, width * 0.62));
  return { d, gap: d * 2.5 + 2 };
};

// A path drawn as a line of glowing dots that reveals itself from frame `at`.
// The dots come from a round-capped dash of zero length; a solid stroke in a mask draws on
// along the path, so the dots appear in order like the reference reels' dotted links.
export const DrawPath: React.FC<Stroke & { d: string; fill?: string }> = ({
  d,
  color = colors.ink,
  width = 5,
  at,
  dur = 14,
  fill = "none",
  dash,
  solid,
}) => {
  const frame = useCurrentFrame();
  const id = useId().replace(/:/g, "");
  const p = prog(frame, at, dur);
  if (p <= 0) return null;
  if (solid) {
    return (
      <path
        d={d}
        fill={fill}
        stroke={color}
        strokeWidth={Math.min(width, 3.2)}
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={1 - p}
      />
    );
  }
  const { d: dot, gap } = dotOf(width);
  return (
    <g>
      {p < 1 ? (
        <defs>
          <mask id={`m${id}`} maskUnits="userSpaceOnUse" x={-2000} y={-2000} width={6000} height={6000}>
            <path d={d} fill="none" stroke="#fff" strokeWidth={dot + 14} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
          </mask>
        </defs>
      ) : null}
      {fill !== "none" ? <path d={d} fill={fill} stroke="none" opacity={p} /> : null}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={dot}
        strokeLinecap="round"
        strokeDasharray={`0 ${dash ? gap * 1.8 : gap}`}
        opacity={dash ? 0.55 : 1}
        mask={p < 1 ? `url(#m${id})` : undefined}
      />
    </g>
  );
};

// Rounded rectangle, the dotted outline used for every box, card and server row.
export const sketchRectD = (x: number, y: number, w: number, h: number, _seed = 1, _k = 5) => {
  const r = Math.max(4, Math.min(26, h / 3, w / 3));
  return [
    `M${x + r} ${y}`,
    `H${x + w - r}`,
    `A${r} ${r} 0 0 1 ${x + w} ${y + r}`,
    `V${y + h - r}`,
    `A${r} ${r} 0 0 1 ${x + w - r} ${y + h}`,
    `H${x + r}`,
    `A${r} ${r} 0 0 1 ${x} ${y + h - r}`,
    `V${y + r}`,
    `A${r} ${r} 0 0 1 ${x + r} ${y}`,
    "Z",
  ].join(" ");
};

export const SketchRect: React.FC<Stroke & { x: number; y: number; w: number; h: number }> = ({
  x,
  y,
  w,
  h,
  seed = 1,
  ...s
}) => <DrawPath d={sketchRectD(x, y, w, h, seed)} {...s} />;

// Ellipse, used for circling something.
export const sketchEllipseD = (cx: number, cy: number, rx: number, ry: number, _seed = 1) =>
  `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;

export const SketchEllipse: React.FC<Stroke & { cx: number; cy: number; rx: number; ry: number }> = ({
  cx,
  cy,
  rx,
  ry,
  seed = 1,
  ...s
}) => <DrawPath d={sketchEllipseD(cx, cy, rx, ry, seed)} {...s} />;

// Control point of SketchArrow's curve, so orbs can travel along the same path.
export const arrowCtrl = (x1: number, y1: number, x2: number, y2: number, bend = 0.15, _seed = 1) => ({
  mx: (x1 + x2) / 2 - (y2 - y1) * bend,
  my: (y1 + y2) / 2 + (x2 - x1) * bend,
});

// Curved dotted link from (x1,y1) to (x2,y2) with a small solid head. `bend` pushes the curve sideways.
export const SketchArrow: React.FC<
  Stroke & { x1: number; y1: number; x2: number; y2: number; bend?: number; head?: number }
> = ({ x1, y1, x2, y2, bend = 0.15, head = 22, at, dur = 12, color = colors.ink, width = 5, seed = 1, dash }) => {
  const frame = useCurrentFrame();
  const { mx, my } = arrowCtrl(x1, y1, x2, y2, bend, seed);
  const ang = Math.atan2(y2 - my, x2 - mx);
  const h = head * 0.7;
  const a1 = ang + Math.PI * 0.8;
  const a2 = ang - Math.PI * 0.8;
  const headD = `M${x2 + Math.cos(a1) * h} ${y2 + Math.sin(a1) * h} L${x2} ${y2} L${x2 + Math.cos(a2) * h} ${y2 + Math.sin(a2) * h}`;
  const headOn = prog(frame, at + dur - 2, 5) > 0;
  return (
    <>
      <DrawPath d={`M${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} at={at} dur={dur} color={color} width={width} dash={dash} />
      {headOn ? <DrawPath d={headD} at={at + dur - 2} dur={5} color={color} width={3} solid /> : null}
    </>
  );
};

// Tick, failure badge or dot. A cross is a white round badge with a dark x, as in the references.
export const Mark: React.FC<{ kind: "tick" | "cross" | "dot"; x: number; y: number; size?: number; at: number; color?: string }> = ({
  kind,
  x,
  y,
  size = 40,
  at,
  color,
}) => {
  const frame = useCurrentFrame();
  const s = size;
  if (kind === "tick")
    return <DrawPath d={`M${x} ${y + s * 0.5} L${x + s * 0.38} ${y + s * 0.9} L${x + s} ${y}`} at={at} dur={8} width={4} solid color={color ?? colors.blue} />;
  if (kind === "cross") {
    const p = prog(frame, at, 8);
    if (p <= 0) return null;
    const cx = x + s / 2;
    const cy = y + s / 2;
    const r = s * 0.62 * (0.5 + 0.5 * p);
    const k = r * 0.38;
    return (
      <g opacity={Math.min(1, p * 1.6)}>
        <circle cx={cx} cy={cy} r={r * 1.5} fill="#FFFFFF" opacity={0.08} />
        <circle cx={cx} cy={cy} r={r} fill="#F2F2F4" />
        <path d={`M${cx - k} ${cy - k} L${cx + k} ${cy + k} M${cx + k} ${cy - k} L${cx - k} ${cy + k}`} stroke="#0A0A0A" strokeWidth={Math.max(3, r * 0.16)} strokeLinecap="round" />
      </g>
    );
  }
  const p = prog(frame, at, 6);
  return p > 0 ? <circle cx={x + s / 2} cy={y + s / 2} r={s * 0.16} fill={color ?? colors.ink} opacity={p} /> : null;
};

// Full-frame SVG layer for drawing on, with a soft glow on everything drawn in it.
export const Canvas: React.FC<{ children: React.ReactNode; h?: number }> = ({ children, h = 1920 }) => (
  <svg
    width={1080}
    height={h}
    style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: "drop-shadow(0 0 4px rgba(236,236,240,0.28))" }}
  >
    {children}
  </svg>
);
