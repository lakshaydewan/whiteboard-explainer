import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, fonts } from "./theme";
import type { Timeline } from "./types";
import { BoardBg } from "./ui/Board";
import { Icon } from "./ui/Icons";
import { fitSize, fitWord, keepUnits, textWidth } from "./ui/Marker";
import { sketchEllipseD } from "./ui/Sketch";

// Reel cover: the title, the hook's big word circled in red, the hook's icon and a sticky note.
// Everything sits inside the middle 1080x1440 so the 3:4 profile-grid crop keeps it.
export const Cover: React.FC<Timeline> = (t) => {
  const first = t.scenes[0] ?? {};
  const big = String((first.big ?? first.value ?? first.term ?? "") as string);
  const size = fitSize(t.title, 900, 140, 92, 0.52, t.title.length > 16 ? 3 : 2);
  const bf = big ? fitWord(big, 640, 230, 110) : 0;
  const bw = Math.min(660, textWidth(big, bf));
  // The sticky sits under the circled word, never on top of it.
  const noteTop = big ? 40 + bf * 1.02 + 70 : 20;
  // The hook's picture (or the first one in the reel) sits left of the sticky, so the grid shows a drawing too.
  const icon = [first, ...t.scenes].map((s) => s.icon).find((v): v is string => typeof v === "string" && v.length > 0);
  return (
    <AbsoluteFill>
      <BoardBg />
      <AbsoluteFill style={{ padding: "300px 90px 0", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 40, color: colors.dim }}>{t.handle}</div>
          {t.topic ? (
            <div style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 40, color: colors.blue, border: `4px solid ${colors.blue}`, borderRadius: 14, padding: "4px 22px", transform: "rotate(-2deg)" }}>{t.topic}</div>
          ) : null}
        </div>
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: size, lineHeight: 0.95, letterSpacing: -4, color: colors.ink, marginTop: 18, textWrap: "balance" }}>
          {keepUnits(t.title)}
        </div>
        <svg width={700} height={40} style={{ marginTop: 26, overflow: "visible" }}>
          <path d="M4 22 Q 300 6 660 26" fill="none" stroke={colors.red} strokeWidth={9} strokeLinecap="round" />
        </svg>
        <div style={{ position: "relative", height: 560, marginTop: 50 }}>
          {big ? (
            <>
              <div style={{ position: "absolute", left: 40, top: 40, fontFamily: fonts.display, fontWeight: 800, fontSize: bf, lineHeight: 1, letterSpacing: -bf * 0.035, color: colors.blue, whiteSpace: "nowrap" }}>
                {big}
              </div>
              <svg width={900} height={420} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
                <path d={sketchEllipseD(40 + bw / 2, 40 + bf * 0.52, bw * 0.6 + 26, bf * 0.5 + 40, 4)} fill="none" stroke={colors.red} strokeWidth={7} strokeLinecap="round" />
              </svg>
            </>
          ) : null}
          {icon ? <Icon name={icon} x={10} y={noteTop - 20} size={330} at={0} still tone={first.iconTone === "bad" && first.icon === icon ? "red" : "ink"} crossAt={first.iconTone === "bad" && first.icon === icon ? 0 : undefined} /> : null}
          {t.coverNote ? (
            <div
              style={{
                position: "absolute",
                right: 0,
                top: noteTop,
                width: 460,
                background: colors.sticky,
                padding: "34px 38px",
                transform: "rotate(4deg)",
                boxShadow: "0 18px 30px rgba(24,32,44,0.16)",
                fontFamily: fonts.hand,
                fontWeight: 700,
                fontSize: 44,
                lineHeight: 1.2,
                color: colors.ink,
              }}
            >
              {t.coverNote}
            </div>
          ) : null}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
