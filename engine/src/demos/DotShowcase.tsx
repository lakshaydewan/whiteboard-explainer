import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { colors, fonts } from "../theme";
import { DotCloud, DotCube, DotCylinder, DotGrid, DotLink, DotPhone, DotPipe, DotRack, DotRings, DotSignal, DotSphere, DotUser } from "../ui/dots";

// A 30 s tour of the dot components in ui/dots. Render:
// npx remotion render DotShowcase out/dot-showcase.mp4

const fade = (f: number, a: number, b: number) =>
  interpolate(f, [a, a + 14, b - 14, b], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const Title: React.FC<{ from: number; to: number; text: string; sub: string }> = ({ from, to, text, sub }) => {
  const f = useCurrentFrame();
  const o = fade(f, from, to);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", top: 300, left: 0, right: 0, textAlign: "center", opacity: o, filter: `blur(${(1 - o) * 8}px)` }}>
      <div style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 58, color: colors.ink, letterSpacing: -0.8 }}>{text}</div>
      <div style={{ fontFamily: fonts.mono, fontSize: 24, color: colors.dim, marginTop: 18 }}>{sub}</div>
    </div>
  );
};

const Label: React.FC<{ x: number; y: number; from: number; to: number; children: React.ReactNode }> = ({ x, y, from, to, children }) => {
  const f = useCurrentFrame();
  const o = fade(f, from + 16, to);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x - 200, width: 400, top: y, textAlign: "center", fontFamily: fonts.mono, fontSize: 22, color: colors.dim, opacity: o }}>
      {children}
    </div>
  );
};

// Section boundaries in frames (30 fps).
const S = [0, 130, 260, 400, 530, 660, 780, 900];
const OUT = (i: number) => S[i + 1] - 26;

export const DotShowcase: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, #131317 0%, ${colors.board} 72%)` }}>
      {/* 1. spheres */}
      <Title from={S[0]} to={S[1]} text="Dot spheres" sub="DotSphere · rings · fib" />
      <DotSphere x={540} y={860} r={210} style="rings" at={0} out={OUT(0)} />
      <DotSphere x={250} y={1300} r={72} at={10} out={OUT(0)} />
      <DotSphere x={830} y={1290} r={92} at={16} out={OUT(0)} tone="blue" />
      <Label x={540} y={1100} from={0} to={S[1]}>rings</Label>
      <Label x={250} y={1400} from={10} to={S[1]}>fib</Label>
      <Label x={830} y={1410} from={16} to={S[1]}>fib · blue</Label>

      {/* 2. server rack talking to a sphere */}
      <Title from={S[1]} to={S[2]} text="Server racks" sub="DotRack · DotLink" />
      <DotRack x={320} y={920} w={330} units={4} at={S[1] + 2} out={OUT(1)} active={f > S[1] + 40 ? [0] : []} />
      <DotLink from={{ x: 462, y: 810 }} to={{ x: 742, y: 800 }} bend={-34} beam at={S[1] + 40} draw={24} out={OUT(1)} />
      <DotSphere x={820} y={790} r={80} at={S[1] + 8} out={OUT(1)} />
      <DotSphere x={720} y={1030} r={34} at={S[1] + 14} out={OUT(1)} />
      <DotSphere x={905} y={995} r={42} at={S[1] + 18} out={OUT(1)} />
      <Label x={320} y={1100} from={S[1]} to={S[2]}>DotRack</Label>
      <Label x={830} y={1110} from={S[1]} to={S[2]}>DotLink · beam</Label>

      {/* 3. cache and database */}
      <Title from={S[2]} to={S[3]} text="Cache and database" sub="DotCube · DotRings · DotCylinder" />
      <DotCube x={225} y={900} size={170} at={S[2] + 2} out={OUT(2)} />
      <DotRings x={540} y={900} r={52} at={S[2] + 8} out={OUT(2)} />
      <DotCylinder x={855} y={900} r={115} h={190} at={S[2] + 12} out={OUT(2)} writes={[S[2] + 60, S[2] + 95]} />
      <DotLink from={{ x: 345, y: 900 }} to={{ x: 478, y: 900 }} at={S[2] + 26} packets={2} speed={0.9} out={OUT(2)} />
      <DotLink from={{ x: 602, y: 900 }} to={{ x: 728, y: 900 }} at={S[2] + 30} packets={2} speed={0.9} out={OUT(2)} />
      <Label x={225} y={1080} from={S[2]} to={S[3]}>DotCube</Label>
      <Label x={540} y={1080} from={S[2]} to={S[3]}>DotRings</Label>
      <Label x={855} y={1080} from={S[2]} to={S[3]}>DotCylinder</Label>

      {/* 4. queues */}
      <Title from={S[3]} to={S[4]} text="Queues and streams" sub="DotPhone · DotPipe" />
      <DotPhone x={160} y={900} w={150} h={290} at={S[3] + 2} out={OUT(3)} notify={f > S[3] + 30 ? 1 : 0} />
      <DotPipe x={575} y={830} w={470} h={74} count={6} accent={3} at={S[3] + 8} out={OUT(3)} />
      <DotPipe x={575} y={975} w={470} h={74} count={5} speed={85} at={S[3] + 12} out={OUT(3)} />
      <DotRack x={940} y={900} w={170} units={3} at={S[3] + 16} out={OUT(3)} active={f > S[3] + 60 ? [1] : []} />
      <Label x={160} y={1075} from={S[3]} to={S[4]}>DotPhone</Label>
      <Label x={575} y={1075} from={S[3]} to={S[4]}>DotPipe</Label>

      {/* 5. people and signals */}
      <Title from={S[4]} to={S[5]} text="People and signals" sub="DotUser · DotSignal · DotCloud" />
      <DotUser x={250} y={820} r={82} at={S[4] + 2} out={OUT(4)} />
      <DotUser x={540} y={820} r={82} at={S[4] + 6} out={OUT(4)} tone="blue" />
      <DotUser x={830} y={820} r={82} at={S[4] + 10} out={OUT(4)} />
      <DotSignal x={290} y={1230} r={150} at={S[4] + 14} out={OUT(4)} />
      <DotCloud x={775} y={1220} w={330} at={S[4] + 18} out={OUT(4)} />
      <Label x={540} y={930} from={S[4]} to={S[5]}>DotUser</Label>
      <Label x={290} y={1330} from={S[4]} to={S[5]}>DotSignal</Label>
      <Label x={775} y={1330} from={S[4]} to={S[5]}>DotCloud</Label>

      {/* 6. grid */}
      <Title from={S[5]} to={S[6]} text="Dot grids" sub="DotGrid · 1 dot = 1 lakh users" />
      <DotGrid x={540} y={960} cols={15} rows={15} gap={44} at={S[5]} out={OUT(5)} reveal={[S[5], S[5] + 36]} cluster={{ cx: 10, cy: 4, r: 4.5, from: S[5] + 40, to: S[5] + 85 }} />

      {/* 7. together */}
      <Title from={S[6]} to={S[7] + 30} text="All together" sub="phone → balancer → servers → database" />
      <DotPhone x={120} y={960} w={118} h={228} at={S[6] + 2} />
      <DotRings x={340} y={960} r={44} at={S[6] + 6} />
      <DotRack x={600} y={770} w={190} units={2} at={S[6] + 10} />
      <DotRack x={600} y={960} w={190} units={2} at={S[6] + 12} active={f > S[6] + 50 ? [0, 1] : []} />
      <DotRack x={600} y={1150} w={190} units={2} at={S[6] + 14} />
      <DotCylinder x={905} y={960} r={88} h={150} at={S[6] + 16} writes={[S[6] + 60, S[6] + 90]} />
      <DotLink from={{ x: 182, y: 960 }} to={{ x: 292, y: 960 }} at={S[6] + 24} packets={2} speed={0.9} />
      <DotLink from={{ x: 386, y: 950 }} to={{ x: 500, y: 790 }} bend={-20} at={S[6] + 28} packets={1} speed={0.7} />
      <DotLink from={{ x: 388, y: 960 }} to={{ x: 500, y: 960 }} at={S[6] + 28} packets={2} speed={0.9} />
      <DotLink from={{ x: 386, y: 970 }} to={{ x: 500, y: 1130 }} bend={20} at={S[6] + 28} packets={1} speed={0.7} />
      <DotLink from={{ x: 700, y: 960 }} to={{ x: 812, y: 960 }} at={S[6] + 32} packets={2} speed={0.9} />
    </AbsoluteFill>
  );
};
