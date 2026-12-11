import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { colors, fonts } from "../theme";
import { DotText } from "../ui/DotText";

// A 10 s sheet of DotText at different sizes, tones and kinds of text, for checking the look.
// Render: npx remotion render DotTextDemo out/dot-text-demo.mp4

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ fontFamily: fonts.mono, fontSize: 22, color: colors.faint, letterSpacing: 1, marginBottom: 18 }}>{children}</div>
);

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
    <Label>{label}</Label>
    {children}
  </div>
);

export const DotTextDemo: React.FC = () => {
  const f = useCurrentFrame();
  // A counter that climbs from 0 to 5,00,000 between seconds 2 and 6.
  const n = Math.round(interpolate(f, [60, 180], [0, 500000], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const counter = n.toLocaleString("en-IN");
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #121216 0%, ${colors.board} 70%)` }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 70 }}>
        <Row label="size 240 · hook">
          <DotText text="43 LPA" size={240} at={0} />
        </Row>
        <Row label="size 170 · stat, counting">
          <DotText text={counter} size={170} at={0} />
        </Row>
        <Row label="size 130 · blue tone">
          <DotText text="429" size={130} at={10} tone="blue" />
        </Row>
        <Row label="size 100 · two lines">
          <DotText text={"1 iPhone,\n500 buyers"} size={100} at={20} />
        </Row>
        <div style={{ display: "flex", gap: 90, alignItems: "flex-end" }}>
          <Row label="size 72">
            <DotText text="99.9%" size={72} at={30} />
          </Row>
          <Row label="size 72 · dim">
            <DotText text="12 ms" size={72} at={30} tone="dim" />
          </Row>
        </div>
      </div>
    </AbsoluteFill>
  );
};
