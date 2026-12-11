import React from "react";
import { AbsoluteFill, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { colors, fonts } from "../theme";
import { Cuer, ease, useScene } from "../ui/anim";
import { Sfx } from "../ui/Board";

// A real video clip, full screen: a hook taken from another reel, or a callback to it later.
// tools/voice.py has already cut it (play, rewind, freeze, crop) into public/<clipFile>, with
// its own sound, padded to the scene length. This scene plays it and draws on top: stamps,
// heart marks, a slow push-in, and a zoom into the next scene at the end.

type Timed = { cue?: string; at?: number };
type Pop = Timed & { until?: number; text: string; tone?: "red" | "yellow" | "blue" | "white"; x?: number; y?: number; rot?: number; size?: number };
type Mark = Timed & { icon?: "heart"; points: [number, number][]; size?: number };
type SfxItem = Timed & { kind: "pop" | "tick" | "whoosh" | "scratch" | "rewind" | "stamp"; volume?: number };

const TONES = {
  red: { fg: "#0A0A0A", bg: "#F2F2F4", border: "#F2F2F4" },
  yellow: { fg: "#FFFFFF", bg: colors.highlight, border: colors.blueText },
  blue: { fg: "#FFFFFF", bg: colors.blue, border: colors.blue },
  white: { fg: "#0A0A0A", bg: "#FFFFFF", border: "#FFFFFF" },
};

const Heart: React.FC<{ x: number; y: number; size: number; p: number }> = ({ x, y, size, p }) => (
  <svg
    viewBox="0 0 100 100"
    width={size}
    height={size}
    style={{ position: "absolute", left: x - size / 2, top: y - size / 2, transform: `scale(${p < 1 ? 0.2 + 1.1 * p : 1})`, opacity: Math.min(1, p * 2) }}
  >
    <path d="M50 86 Q12 60 12 36 Q12 16 32 16 Q44 16 50 30 Q56 16 68 16 Q88 16 88 36 Q88 60 50 86 Z" fill="#FF375F" stroke="#fff" strokeWidth={6} />
  </svg>
);

export const Clip: React.FC = () => {
  const { scene, fps, lead } = useScene();
  const frame = useCurrentFrame();
  const s = scene as unknown as {
    clipFile: string;
    durationInFrames: number;
    pops?: Pop[];
    marks?: Mark[];
    sfx?: SfxItem[];
    zoom?: [number, number];
    origin?: [number, number];
    exit?: "zoom" | "none";
    clipVolume?: number;
    duck?: number;
    grey?: Timed;
  };
  const cuer = new Cuer(scene, fps, lead, 4);
  const when = (t: Timed) => (t.at !== undefined ? Math.round(t.at * fps) : cuer.at(t.cue ?? null, true));

  const dur = s.durationInFrames;
  const [z0, z1] = s.zoom ?? [1, 1.08];
  const origin = s.origin ?? [540, 860];
  const push = interpolate(frame, [0, dur], [z0, z1], { extrapolateRight: "clamp" });
  const exitP = s.exit === "none" ? 0 : interpolate(frame, [dur - 14, dur - 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const scale = push * (1 + 2.2 * exitP);
  const greyAt = s.grey ? when(s.grey) : null;
  const grey = greyAt === null ? 0 : interpolate(frame, [greyAt, greyAt + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const vol = s.clipVolume ?? 1;
  const duck = s.duck ?? 0.15;

  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: `${origin[0]}px ${origin[1]}px`, filter: `grayscale(${grey}) brightness(${1 - 0.25 * grey})` }}>
        <OffthreadVideo src={staticFile(s.clipFile)} muted style={{ width: 1080, height: 1920 }} />
        {(s.marks ?? []).map((m, i) => {
          const t0 = when(m);
          return m.points.map(([x, y], j) => {
            const p = interpolate(frame, [t0 + j * 2, t0 + j * 2 + 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
            return p > 0 ? <Heart key={`${i}-${j}`} x={x} y={y} size={m.size ?? 120} p={p} /> : null;
          });
        })}
      </AbsoluteFill>
      <Audio src={staticFile(s.clipFile)} volume={(f) => (f < lead ? vol : duck * vol) * (1 - exitP)} />
      {(s.pops ?? []).map((p, i) => {
        const t0 = when(p);
        if (frame < t0 || (p.until !== undefined && frame >= Math.round(p.until * fps))) return null;
        const k = interpolate(frame, [t0, t0 + 5], [2.4, 1], { extrapolateRight: "clamp", easing: ease });
        const tone = TONES[p.tone ?? "red"];
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: (p.x ?? 540) - 500,
              width: 1000,
              top: p.y ?? 420,
              display: "flex",
              justifyContent: "center",
              transform: `rotate(${p.rot ?? -5}deg) scale(${k})`,
              opacity: Math.min(1, (frame - t0 + 1) / 3) * (1 - exitP),
            }}
          >
            <span
              style={{
                fontFamily: fonts.display,
                fontWeight: 600,
                fontSize: p.size ?? 110,
                lineHeight: 1,
                letterSpacing: -2,
                color: tone.fg,
                background: tone.bg,
                border: `3px solid ${tone.border}`,
                borderRadius: 18,
                padding: "10px 30px 16px",
                boxShadow: "0 0 50px rgba(0,0,0,0.5)",
                whiteSpace: "nowrap",
              }}
            >
              {p.text}
            </span>
          </div>
        );
      })}
      {(s.pops ?? []).map((p, i) => <Sfx key={`ps${i}`} at={when(p) - 1} kind="stamp" volume={0.5} />)}
      {(s.marks ?? []).map((m, i) => <Sfx key={`ms${i}`} at={when(m)} kind="pop" volume={0.4} />)}
      {(s.sfx ?? []).map((x, i) => <Sfx key={`sx${i}`} at={when(x)} kind={x.kind} volume={x.volume} />)}
      <AbsoluteFill style={{ background: colors.board, opacity: exitP }} />
    </AbsoluteFill>
  );
};
