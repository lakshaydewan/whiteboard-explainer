import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { colors, fonts } from "../theme";
import { Cuer, prog, useScene } from "../ui/anim";
import { Sfx } from "../ui/Board";
import { Sticky, WriteOn, fitSize } from "../ui/Marker";
import { Pulse, clamp01, easeInOut } from "../ui/Orbs";
import { Canvas, DrawPath, Mark } from "../ui/Sketch";
import { Icon } from "../ui/Icons";

// Scenes drawn as a shape rather than boxes: a ring of servers and keys, and a bar chart.

type Cues = Record<string, string | undefined>;
const useCuer = (count: number) => {
  const { scene, fps, lead } = useScene();
  // A fresh Cuer every render: it keeps a cursor and a counter, and reusing one across frames made
  // uncued elements drift later on every frame rendered in the same batch.
  return new Cuer(scene, fps, lead, count);
};
const cuesOf = (s: Record<string, unknown>) => (s.cues ?? {}) as Cues;
const hand = (size: number, color: string = colors.ink, weight = 700): React.CSSProperties => ({
  fontFamily: fonts.hand,
  fontWeight: weight,
  fontSize: size,
  lineHeight: 1.1,
  color,
});

// ---------------------------------------------------------------------------
// ring: servers and keys placed on one circle. Each key belongs to the next server clockwise, shown
// by a blue arc from the key to its server. Steps add or remove a server on their cue, and the arcs
// of the keys that change owner swing to the new server. Use it for consistent hashing, hash rings,
// round robin, anything "on a circle".
// ---------------------------------------------------------------------------
type RingNode = { label: string; at: number; icon?: string; cue?: string };
type RingStep = { add?: RingNode; remove?: number; say?: string; cue?: string };
type RingScene = { servers: RingNode[]; keys: RingNode[]; steps?: RingStep[]; note?: string };

const CX = 540;
const CY = 290;
const R = 215;
// Label centre for something on the ring: pushed out along its angle, and further sideways for the
// left and right sides so a label never sits on top of its own circle.
const labelAt = (deg: number, out: number) => {
  const p = pt(deg, R + out);
  return { x: p.x + Math.sin((deg * Math.PI) / 180) * 70, y: p.y };
};
const pt = (deg: number, r = R) => ({ x: CX + r * Math.sin((deg * Math.PI) / 180), y: CY - r * Math.cos((deg * Math.PI) / 180) });
const norm360 = (d: number) => ((d % 360) + 360) % 360;
// Clockwise arc from angle a to angle b at radius r.
const arcD = (a: number, b: number, r: number) => {
  const span = norm360(b - a) || 360;
  const p = pt(a, r);
  const q = pt(a + span, r);
  return `M${p.x} ${p.y} A${r} ${r} 0 ${span > 180 ? 1 : 0} 1 ${q.x} ${q.y}`;
};

export const Ring: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const s = scene as unknown as RingScene;
  const cues = cuesOf(scene);
  const servers = s.servers ?? [];
  const keys = s.keys ?? [];
  const steps = s.steps ?? [];
  const c = useCuer(1 + servers.length + keys.length + steps.length + 1);
  const tRing = c.at(cues.ring);
  const tSv = servers.map((x) => c.at(x.cue));
  const tK = keys.map((x) => c.at(x.cue));
  const tS = steps.map((x) => c.at(x.cue));
  const tNote = cues.note ? c.at(cues.note) : Math.max(c.at(undefined), (tS[tS.length - 1] ?? Math.max(...tK, 0)) + 24);

  // All servers that ever appear: the starting ones, then one per "add" step.
  const all = [...servers.map((x, i) => ({ ...x, from: tSv[i], gone: 1e7 }))];
  steps.forEach((st, k) => {
    if (st.add) all.push({ ...st.add, from: tS[k], gone: 1e7 });
    if (st.remove !== undefined && all[st.remove]) all[st.remove].gone = tS[k];
  });
  const alive = (f: number) => all.map((sv, i) => (f >= sv.from && f < sv.gone ? i : -1)).filter((i) => i >= 0);
  const owner = (deg: number, f: number) => {
    const live = alive(f);
    if (!live.length) return -1;
    let best = live[0];
    let bestD = 999;
    for (const i of live) {
      const d = norm360(all[i].at - deg);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };
  // Change times: when a key's owner changes, its arc swings over 16 frames.
  const changes = [0, ...tS].filter((t) => t > 0);
  const cur = tS.reduce((a, t, k) => (frame >= t ? k : a), -1);
  const step = cur >= 0 ? steps[cur] : undefined;

  return (
    <>
      <Canvas>
        <DrawPath d={`${arcD(0, 359.9, R)}`} at={tRing} dur={16} width={6} color={colors.ink} />
        {keys.map((k, i) => {
          if (frame < tK[i]) return null;
          const tLast = changes.filter((t) => t <= frame).pop() ?? 0;
          const now = owner(k.at, frame);
          const before = owner(k.at, tLast - 1);
          const moved = tLast > 0 && before >= 0 && now >= 0 && before !== now;
          const p = moved ? easeInOut(clamp01((frame - tLast) / 16)) : 1;
          if (now < 0) return null;
          const end = moved ? k.at + norm360(all[before].at - k.at) + (norm360(all[now].at - k.at) - norm360(all[before].at - k.at)) * p : k.at + norm360(all[now].at - k.at);
          const span = Math.max(4, end - k.at - 6);
          const grow = prog(frame, Math.max(tK[i], all[now].from) + 4, 10);
          const col = moved && frame < tLast + 40 ? colors.red : colors.blue;
          return (
            <g key={i}>
              <path d={arcD(k.at, k.at + span * grow, R - 34)} fill="none" stroke={col} strokeWidth={6} strokeLinecap="round" opacity={0.85} />
              {grow > 0.95 ? (() => {
                const a = pt(k.at + span, R - 34);
                const b = pt(k.at + span - 5, R - 52);
                const d = pt(k.at + span - 5, R - 16);
                return <path d={`M${b.x} ${b.y} L${a.x} ${a.y} L${d.x} ${d.y}`} fill="none" stroke={col} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />;
              })() : null}
              <circle cx={pt(k.at).x} cy={pt(k.at).y} r={15} fill={colors.blue} stroke={colors.ink} strokeWidth={3} opacity={prog(frame, tK[i], 6)} />
              {moved ? <Pulse x={pt(k.at).x} y={pt(k.at).y} r={30} p={(frame - tLast) / 18} color={colors.red} /> : null}
            </g>
          );
        })}
        {all.map((sv, i) =>
          frame >= sv.from && frame < sv.gone + 40 ? (
            <g key={i}>
              <circle cx={pt(sv.at).x} cy={pt(sv.at).y} r={50} fill={colors.board} stroke={i >= servers.length ? colors.blue : colors.ink} strokeWidth={5} opacity={prog(frame, sv.from, 8)} />
              {frame >= sv.gone ? <Mark kind="cross" x={pt(sv.at).x - 34} y={pt(sv.at).y - 34} size={68} at={sv.gone} color={colors.red} /> : null}
            </g>
          ) : null,
        )}
      </Canvas>
      {all.map((sv, i) =>
        frame >= sv.from && frame < sv.gone + 40 ? (
          <React.Fragment key={i}>
            <Icon name={sv.icon ?? "server"} x={pt(sv.at).x - 34} y={pt(sv.at).y - 34} size={68} at={sv.from} tone={frame >= sv.gone ? "red" : i >= servers.length ? "blue" : "ink"} />
            <div style={{ position: "absolute", left: labelAt(sv.at, 78).x - 110, top: labelAt(sv.at, 78).y - 26, width: 220, textAlign: "center", opacity: prog(frame, sv.from + 4, 8) }}>
              <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: fitSize(sv.label, 220, 44, 28, 0.6), color: frame >= sv.gone ? colors.red : i >= servers.length ? colors.blue : colors.ink }}>{sv.label}</div>
            </div>
          </React.Fragment>
        ) : null,
      )}
      {keys.map((k, i) => (
        <div key={i} style={{ position: "absolute", left: labelAt(k.at, 30).x - 90, top: labelAt(k.at, 30).y - 20, width: 180, textAlign: "center", opacity: prog(frame, tK[i] + 2, 6) }}>
          <div style={hand(fitSize(k.label, 180, 36, 26, 0.5), colors.blue)}>{k.label}</div>
        </div>
      ))}
      {steps.map((st, i) =>
        st.say && i === cur ? (
          <div key={i} style={{ position: "absolute", left: 90, width: 900, top: CY + R + 125, textAlign: "center" }}>
            <WriteOn at={tS[i] + 4} style={hand(fitSize(st.say, 900, 52, 38, 0.5), st.remove !== undefined ? colors.red : colors.ink)}>
              {st.say}
            </WriteOn>
          </div>
        ) : null,
      )}
      {s.note ? (
        <>
          <Sticky at={tNote} x={240} y={step?.say ? 715 : 660} w={600} rotate={-2} size={fitSize(s.note, 1250, 44, 34, 0.5)}>
            {s.note}
          </Sticky>
          <Sfx at={tNote} kind="pop" />
        </>
      ) : null}
      <Sfx at={tRing} kind="whoosh" volume={0.15} />
      {tSv.map((t, i) => (
        <Sfx key={`s${i}`} at={t} kind="tick" volume={0.18} />
      ))}
      {tS.map((t, i) => (
        <Sfx key={`t${i}`} at={t} kind="pop" volume={0.25} />
      ))}
    </>
  );
};

// ---------------------------------------------------------------------------
// bars: a few labelled bars that grow on their cues, with their values counting up. One can be
// picked (blue with a tick). Use it for probabilities, shares, sizes and "which is biggest".
// ---------------------------------------------------------------------------
type Bar = { label: string; value: number; icon?: string; cue?: string; tone?: "accent" | "bad" };
type BarsScene = { label?: string; bars: Bar[]; unit?: string; pick?: number; note?: string };

export const Bars: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const s = scene as unknown as BarsScene;
  const cues = cuesOf(scene);
  const bars = s.bars ?? [];
  const n = Math.max(1, bars.length);
  const c = useCuer(1 + n + 2);
  const tL = c.at(cues.label);
  const tB = bars.map((b) => c.at(b.cue));
  const tP = s.pick !== undefined ? (cues.pick ? c.at(cues.pick) : Math.max(...tB) + 20) : -1;
  const tNote = cues.note ? c.at(cues.note) : Math.max(c.at(undefined), Math.max(...tB, tP) + 24);
  const max = Math.max(...bars.map((b) => b.value), 1);
  const decimals = Math.max(...bars.map((b) => (String(b.value).split(".")[1] ?? "").length));
  const iconic = bars.some((b) => b.icon);
  const top = s.label ? 110 : 30;
  const room = (s.note ? 560 : 700) - top;
  const rowH = Math.min(150, room / n);
  const barH = Math.min(84, rowH - 34);
  const LX = 90;
  const LW = iconic ? 300 : 260;
  const BX = LX + LW + 20;
  const BW = 990 - BX - 150;

  return (
    <>
      {s.label ? (
        <div style={{ position: "absolute", left: 90, width: 900, top: 20, textAlign: "center" }}>
          <WriteOn at={tL} style={hand(fitSize(s.label, 900, 56, 40, 0.5), colors.ink)}>
            {s.label}
          </WriteOn>
        </div>
      ) : null}
      {bars.map((b, i) => {
        const y = top + i * rowH + (rowH - barH) / 2;
        const p = interpolate(frame, [tB[i], tB[i] + 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 2.4) });
        const picked = s.pick === i && frame >= tP;
        const col = picked || b.tone === "accent" ? colors.blue : b.tone === "bad" ? colors.red : colors.ink;
        const v = b.value * p;
        const txt = `${decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString("en-US")}${s.unit ?? ""}`;
        return (
          <React.Fragment key={i}>
            {b.icon ? <Icon name={b.icon} x={LX} y={y + barH / 2 - 36} size={72} at={tB[i]} tone={picked ? "blue" : "ink"} /> : null}
            <div style={{ position: "absolute", left: iconic ? LX + 86 : LX, width: iconic ? LW - 86 : LW, top: y, height: barH, display: "flex", alignItems: "center", justifyContent: "flex-end", opacity: prog(frame, tB[i], 8) }}>
              <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fitSize(b.label, iconic ? LW - 96 : LW - 10, 44, 26, 0.58), color: col, textAlign: "right" }}>{b.label}</div>
            </div>
            <div style={{ position: "absolute", left: BX + (BW * b.value * p) / max + 16, top: y, height: barH, display: "flex", alignItems: "center", opacity: prog(frame, tB[i], 6) }}>
              <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: Math.min(52, barH * 0.7), color: col }}>{txt}</div>
            </div>
            <Sfx at={tB[i]} kind="tick" volume={0.18} />
          </React.Fragment>
        );
      })}
      <Canvas>
        {bars.map((b, i) => {
          const y = top + i * rowH + (rowH - barH) / 2;
          const p = interpolate(frame, [tB[i], tB[i] + 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 2.4) });
          const picked = s.pick === i && frame >= tP;
          const fill = picked || b.tone === "accent" ? colors.blue : b.tone === "bad" ? colors.red : colors.dim;
          const w = Math.max(0, (BW * b.value * p) / max);
          return (
            <g key={i}>
              {w > 0 ? <rect x={BX} y={y} width={w} height={barH} rx={10} fill={fill} opacity={picked || b.tone ? 0.92 : 0.45} stroke={colors.ink} strokeWidth={3} /> : null}
              {picked ? <Pulse x={BX + w / 2} y={y + barH / 2} r={Math.max(60, w / 2)} p={(frame - tP) / 20} /> : null}
            </g>
          );
        })}
        <DrawPath d={`M${BX} ${top - 10} L${BX} ${top + n * rowH + 6}`} at={tB[0] - 6} dur={10} width={5} color={colors.ink} />
      </Canvas>
      {s.pick !== undefined && tP >= 0 ? <Sfx at={tP} kind="pop" volume={0.3} /> : null}
      {s.note ? (
        <>
          <Sticky at={tNote} x={240} y={620} w={600} rotate={-2} size={fitSize(s.note, 1250, 44, 34, 0.5)}>
            {s.note}
          </Sticky>
          <Sfx at={tNote} kind="pop" />
        </>
      ) : null}
    </>
  );
};
