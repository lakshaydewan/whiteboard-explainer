import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { colors, fonts, layout } from "../theme";
import type { CaptionPage } from "../types";

// Burned-in captions: 2 to 4 words at a time in white, the spoken word in blue.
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
                fontWeight: 600,
                fontSize: 58,
                lineHeight: 1.25,
                letterSpacing: -0.8,
                color: active ? colors.blueText : "#FFFFFF",
                padding: "0 8px",
                borderRadius: 12,
                background: page.dark ? "rgba(10,10,10,0.72)" : "transparent",
                textShadow: "0 2px 18px rgba(0,0,0,0.85)",
                transform: active ? "scale(1.05)" : "none",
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
