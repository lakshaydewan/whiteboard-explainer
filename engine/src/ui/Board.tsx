import React from "react";
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { colors, fonts, layout } from "../theme";
import { prog, useScene } from "./anim";
import { WriteOn, fitSize, keepUnits } from "./Marker";

// Dot-grid whiteboard background.
export const BoardBg: React.FC = () => (
  <AbsoluteFill style={{ background: colors.board }}>
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs>
        <pattern id="wb-dots" width="36" height="36" patternUnits="userSpaceOnUse">
          <circle cx="18" cy="18" r="2" fill={colors.grid} />
        </pattern>
      </defs>
      <rect width="1080" height="1920" fill="url(#wb-dots)" />
    </svg>
  </AbsoluteFill>
);

// One scene on the board: header, title and a stage area for the diagram.
// The whole board drifts in by 2% over the scene so nothing is ever fully still.
export const SceneFrame: React.FC<{ handle: string; children: React.ReactNode }> = ({ handle, children }) => {
  const frame = useCurrentFrame();
  const { scene, index, total } = useScene();
  const drift = 1 + 0.02 * Math.min(1, frame / Math.max(scene.durationInFrames, 1));
  const title = keepUnits(scene.title);
  const size = fitSize(title, 900, 92, 64, 0.5, title.length > 20 ? 2 : 1);
  return (
    <AbsoluteFill>
      <BoardBg />
      <AbsoluteFill style={{ transform: `scale(${drift})`, transformOrigin: "50% 45%" }}>
        <div
          style={{
            position: "absolute",
            top: layout.headerY,
            left: layout.side,
            right: layout.side,
            display: "flex",
            justifyContent: "space-between",
            fontFamily: fonts.hand,
            fontSize: 30,
            color: colors.dim,
          }}
        >
          <span>{handle}</span>
          <span>
            {index + 1} / {total}
          </span>
        </div>
        <div style={{ position: "absolute", top: layout.titleY, left: layout.side, right: layout.side }}>
          <WriteOn
            at={2}
            dur={16}
            style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: size, lineHeight: 0.98, letterSpacing: -2.5, color: colors.ink, textWrap: "balance" }}
          >
            {title}
          </WriteOn>
        </div>
        <div style={{ position: "absolute", top: layout.stageY, left: 0, width: 1080, height: layout.stageH }}>{children}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Short sound effect at a frame. Kinds live in public/sfx.
export const Sfx: React.FC<{ at: number; kind: "pop" | "tick" | "whoosh"; volume?: number }> = ({ at, kind, volume }) => {
  const v = volume ?? { pop: 0.35, tick: 0.25, whoosh: 0.3 }[kind];
  return (
    <Sequence from={Math.max(0, at)} durationInFrames={20} layout="none">
      <Audio src={staticFile(`sfx/${kind}.wav`)} volume={v} />
    </Sequence>
  );
};

// Fades a block in (for elements that should not write on).
export const FadeIn: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, children, style }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, 10);
  return <div style={{ ...style, opacity: p, transform: `translateY(${(1 - p) * 14}px)` }}>{children}</div>;
};
