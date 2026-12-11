import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, fonts } from "./theme";
import type { Timeline } from "./types";
import { BoardBg } from "./ui/Board";
import { keepUnits } from "./ui/Marker";
import { isNumeric } from "./scenes/basic";
import { DotText, dotTextWidth } from "./ui/DotText";

// Reel cover: a big dotted orb, the title, and the hook's number in the dot-matrix face.
// Everything sits inside the middle 1080x1440 so the 3:4 profile-grid crop keeps it.
const GOLD = Math.PI * (3 - Math.sqrt(5));
const OrbArt: React.FC<{ cx: number; cy: number; R: number }> = ({ cx, cy, R }) => {
  const n = 520;
  const dots: React.ReactNode[] = [];
  const ct = Math.cos(0.38);
  const st = Math.sin(0.38);
  for (let i = 0; i < n; i++) {
    const y0 = 1 - ((i + 0.5) / n) * 2;
    const rad = Math.sqrt(1 - y0 * y0);
    const x0 = Math.cos(GOLD * i + 0.6) * rad;
    const z0 = Math.sin(GOLD * i + 0.6) * rad;
    const y2 = y0 * ct - z0 * st;
    const depth = (y0 * st + z0 * ct + 1) / 2;
    dots.push(<circle key={i} cx={cx + x0 * R} cy={cy + y2 * R} r={1.4 + 2.4 * depth} fill={depth > 0.55 ? "#7DB8FF" : colors.blue} opacity={0.15 + 0.85 * depth} />);
  }
  const ring: React.ReactNode[] = [];
  for (let i = 0; i < 260; i++) {
    const a = (i * 2.399) % (Math.PI * 2);
    const rr = R + 30 + ((i * 37) % 160);
    const ex = Math.cos(a) * rr;
    const ey = Math.sin(a) * rr * 0.42;
    ring.push(<circle key={`r${i}`} cx={cx + ex * 0.95 + ey * 0.31} cy={cy - ex * 0.31 + ey * 0.95} r={1.3} fill="#ECECF0" opacity={0.08 + ((i * 13) % 20) / 100} />);
  }
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 0 6px rgba(47,143,255,0.45))" }}>
      {ring}
      {dots}
    </svg>
  );
};

export const Cover: React.FC<Timeline> = (t) => {
  const first = t.scenes.find((s) => s.type !== "clip") ?? t.scenes[0] ?? {};
  const big = String((first.big ?? first.value ?? "") as string);
  const num = big && isNumeric(big);
  // The title in the dotted LED face, broken into two balanced lines when it is long.
  const title = keepUnits(t.title);
  const words = title.split(" ");
  let lines = title;
  if (title.length > 14 && words.length > 1) {
    let best = 1e9;
    for (let k = 1; k < words.length; k++) {
      const a = words.slice(0, k).join(" ");
      const b = words.slice(k).join(" ");
      const d = Math.abs(dotTextWidth(a, 100) - dotTextWidth(b, 100));
      if (d < best) { best = d; lines = `${a}\n${b}`; }
    }
  }
  const size = Math.round(Math.max(70, Math.min(150, 900 / Math.max(0.01, dotTextWidth(lines, 100) / 100))));
  const bf = num ? Math.round(Math.max(110, Math.min(220, 760 / Math.max(0.01, dotTextWidth(big, 100) / 100)))) : 0;
  return (
    <AbsoluteFill>
      <BoardBg />
      <OrbArt cx={540} cy={num ? 1120 : 1040} R={190} />
      <AbsoluteFill style={{ padding: "290px 90px 0", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <div style={{ display: "flex", gap: 18, alignItems: "center", fontFamily: fonts.mono, fontSize: 30, color: colors.dim }}>
          <span>{t.handle}</span>
          {t.topic ? <span style={{ color: colors.blueText, border: `1.5px solid ${colors.blue}`, borderRadius: 999, padding: "6px 22px" }}>{t.topic}</span> : null}
        </div>
        <DotText text={lines} size={size} at={-60} shimmer={false} style={{ marginTop: 30 }} />
        {num ? <DotText text={big} size={bf} at={-60} tone="blue" shimmer={false} style={{ marginTop: 24 }} /> : null}
      </AbsoluteFill>
      {t.coverNote ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            width: "max-content",
            maxWidth: 900,
            top: 1390,
            textAlign: "center",
            textWrap: "balance",
            background: colors.card,
            border: `1.5px solid ${colors.grid}`,
            borderRadius: 30,
            padding: "28px 34px",
            fontFamily: fonts.display,
            fontWeight: 500,
            fontSize: 40,
            lineHeight: 1.25,
            color: colors.ink,
          }}
        >
          {t.coverNote}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
