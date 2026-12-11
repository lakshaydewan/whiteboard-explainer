import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import type { TransitionPresentation, TransitionPresentationComponentProps } from "@remotion/transitions";
import { fonts, layout } from "../theme";
import type { Scene } from "../types";
import { prog, useScene } from "./anim";
import { fitSize, keepUnits } from "./Marker";

// Dark background, for stills that do not use the reel's backdrop (cover, icon sheet).
export const BoardBg: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 60% at 50% 45%, #141416 0%, #0B0B0C 55%, #050505 100%)` }} />
);

// One scene: its diagram sits in the stage band. The title, step label, handle and the
// background live outside the scenes (see Reel.tsx), so they never cut with a scene.
// A stage scene draws across the whole frame. The diagram drifts in by 1.5% over the scene.
export const SceneFrame: React.FC<{ handle: string; children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  if (scene.type === "stage") return <AbsoluteFill>{children}</AbsoluteFill>;
  const drift = 1 + 0.015 * Math.min(1, frame / Math.max(scene.durationInFrames, 1));
  return (
    <AbsoluteFill style={{ transform: `scale(${drift})`, transformOrigin: "50% 48%" }}>
      <div style={{ position: "absolute", top: layout.stageY, left: 0, width: 1080, height: layout.stageH }}>{children}</div>
    </AbsoluteFill>
  );
};

// ---------- backdrop: vignette, drifting dust, and a swirl of particles at every dissolve ----------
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
const DUST = (() => {
  const r = rng(5);
  return Array.from({ length: 260 }, () => ({ x: r() * 1300 - 110, y: r() * 2300 - 190, s: 0.7 + r() * 1.1, a: 0.04 + r() * 0.15, ph: r() * 6 }));
})();
const SWIRL = (() => {
  const r = rng(11);
  return Array.from({ length: 320 }, () => ({ a: r() * Math.PI * 2, r: 60 + r() * 380, s: 0.8 + r() * 1.3, k: r(), d: r() }));
})();

// A glowing dot drawn once and stamped, so hundreds of dots per frame stay cheap.
const spriteOf = (rgb: string) => {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.17, `rgba(${rgb},1)`);
  grad.addColorStop(0.23, `rgba(${rgb},0.32)`);
  grad.addColorStop(0.45, `rgba(${rgb},0.08)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
};
let SPR: { w: HTMLCanvasElement; b: HTMLCanvasElement } | null = null;

export const Backdrop: React.FC<{ dissolves: number[]; fps: number }> = ({ dissolves, fps }) => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d")!;
    const t = frame / fps;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    const bg = ctx.createRadialGradient(540, 880, 0, 540, 880, 1250);
    bg.addColorStop(0, "#141416");
    bg.addColorStop(0.55, "#0B0B0C");
    bg.addColorStop(1, "#050505");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.globalCompositeOperation = "lighter";
    if (!SPR) SPR = { w: spriteOf("236,236,240"), b: spriteOf("64,156,255") };
    const spr = SPR;
    const dot = (x: number, y: number, s: number, a: number, blue = false) => {
      const size = s * 10;
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(blue ? spr.b : spr.w, x - size / 2, y - size / 2, size, size);
    };
    const dx = Math.sin(t * 0.13) * 6;
    const dy = Math.cos(t * 0.1) * 5;
    for (const d of DUST) {
      const y = ((((d.y - t * 9) % 2300) + 2300) % 2300) - 190 + dy;
      dot(d.x + Math.sin(t * 0.3 + d.ph) * 14 + dx, y, d.s, d.a * (0.7 + 0.3 * Math.sin(t * 1.1 + d.ph)));
    }
    // At each dissolve, dust swirls up out of the outgoing scene and settles into the next one.
    for (const b of dissolves) {
      const u = (frame - (b - 14)) / 34;
      if (u <= 0 || u >= 1) continue;
      for (const p of SWIRL) {
        const w = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - p.d * 0.25) / 0.75)));
        if (w <= 0) continue;
        const ang = p.a + u * (1.2 + p.k);
        const rr = p.r * (0.75 + 0.5 * Math.sin(u * Math.PI));
        dot(540 + Math.cos(ang) * rr, 900 + Math.sin(ang) * rr * 0.9 - u * 30, p.s, 0.5 * w, p.k > 0.82);
      }
    }
  }, [frame, fps, dissolves]);
  return <canvas ref={ref} width={1080} height={1920} style={{ position: "absolute", inset: 0 }} />;
};

// ---------- titles: step label and title, blur-fading between scenes ----------
const blurIn = (v: number, dy = 12): React.CSSProperties => ({
  opacity: v,
  filter: v < 1 ? `blur(${(1 - v) * 12}px)` : undefined,
  transform: `translateY(${(1 - v) * dy}px)`,
});
const easeOut = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

export const Titles: React.FC<{ scenes: Scene[]; starts: number[]; transition: number }> = ({ scenes, starts, transition }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {scenes.map((s, i) => {
        if (s.type === "clip" || !s.title) return null;
        const a = starts[i];
        const b = a + s.durationInFrames;
        if (frame < a || frame > b) return null;
        const vin = i === 0 ? 1 : easeOut((frame - a - 2) / 14);
        const vout = i === scenes.length - 1 ? 1 : 1 - easeOut((frame - (b - transition - 2)) / 12);
        const v = Math.max(0, Math.min(vin, vout));
        if (v <= 0) return null;
        const title = keepUnits(s.title);
        const size = fitSize(title, 860, 58, 44, 0.5, title.length > 28 ? 2 : 1);
        // Just the title: no step number or label above it, so the top of the frame stays calm.
        return (
          <div key={s.id} style={{ position: "absolute", top: layout.titleY, left: 110, right: 110, textAlign: "center", ...blurIn(v) }}>
            <div style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: size, color: "#FFFFFF", letterSpacing: -0.8, lineHeight: 1.14, textWrap: "balance" }}>
              {title}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// The channel handle, small and faint, hidden while a borrowed clip plays.
export const HandleMark: React.FC<{ handle: string; scenes: Scene[]; starts: number[] }> = ({ handle, scenes, starts }) => {
  const frame = useCurrentFrame();
  const i = starts.findIndex((s, k) => frame >= s && frame < s + scenes[k].durationInFrames && (k === starts.length - 1 || frame < starts[k + 1]));
  if (i >= 0 && scenes[i].type === "clip") return null;
  return (
    <div style={{ position: "absolute", top: layout.handleY, left: 0, right: 0, textAlign: "center", fontFamily: fonts.mono, fontSize: 22, color: "#3E3E42" }}>{handle}</div>
  );
};

// ---------- transitions ----------
type DissolveProps = { hard: boolean };
const DissolvePresentation: React.FC<TransitionPresentationComponentProps<DissolveProps>> = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}) => {
  const p = presentationProgress;
  const entering = presentationDirection === "entering";
  let style: React.CSSProperties;
  if (passedProps.hard) {
    // Stage to stage: the next scene starts exactly where this one ends, so just hand over.
    // The exiting scene is wrapped for its whole length with progress 0, so hide it only once the overlap starts.
    style = { opacity: entering || p <= 0 ? 1 : 0 };
  } else if (entering) {
    style = { opacity: easeOut(p * 1.2), filter: p < 1 ? `blur(${(1 - p) * 14}px)` : undefined, transform: `scale(${0.985 + 0.015 * p})` };
  } else {
    style = { opacity: 1 - easeOut(p * 1.1), filter: `blur(${p * 16}px)`, transform: `scale(${1 + 0.03 * p})` };
  }
  return <AbsoluteFill style={style}>{children}</AbsoluteFill>;
};
export const dissolve = (hard = false): TransitionPresentation<DissolveProps> => ({ component: DissolvePresentation, props: { hard } });

// Short sound effect at a frame. Kinds live in public/sfx.
export const Sfx: React.FC<{ at: number; kind: "pop" | "tick" | "whoosh" | "scratch" | "rewind" | "stamp"; volume?: number }> = ({ at, kind, volume }) => {
  const v = volume ?? { pop: 0.3, tick: 0.2, whoosh: 0.16, scratch: 0.6, rewind: 0.45, stamp: 0.5 }[kind];
  return (
    <Sequence from={Math.max(0, at)} durationInFrames={20} layout="none">
      <Audio src={staticFile(`sfx/${kind}.wav`)} volume={v} />
    </Sequence>
  );
};

// Fades a block in out of a blur (for elements that should not draw on).
export const FadeIn: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, children, style }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, 12);
  return <div style={{ ...style, opacity: p, filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined, transform: `translateY(${(1 - p) * 12}px)` }}>{children}</div>;
};
