import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { colors, fonts, layout } from "../theme";
import type { CaptionPage } from "../types";

// Burned-in captions: 2 to 4 words at a time, with the spoken word highlighted.
export const Captions: React.FC<{ pages: CaptionPage[] }> = ({ pages }) => {
  const frame = useCurrentFrame();
  const page = pages.find((p) => frame >= p.s && frame < p.e);
  if (!page) return null;
  const pop = interpolate(frame, [page.s, page.s + 4], [0.94, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: layout.captionY,
          left: 70,
          right: 70,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "4px 6px",
          transform: `scale(${pop})`,
        }}
      >
        {page.words.map((w, i) => {
          const next = page.words[i + 1];
          const active = frame >= w.s && frame < (next ? next.s : page.e);
          return (
            <span
              key={i}
              style={{
                fontFamily: fonts.display,
                fontWeight: 800,
                fontSize: 62,
                lineHeight: 1.25,
                letterSpacing: -1,
                color: colors.ink,
                padding: "0 9px",
                borderRadius: 10,
                background: active ? colors.highlight : "transparent",
                transform: active ? "rotate(-1.5deg) scale(1.06)" : "none",
              }}
            >
              {w.t}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
