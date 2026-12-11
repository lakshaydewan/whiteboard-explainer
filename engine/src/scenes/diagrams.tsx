import React from "react";
import { useCurrentFrame } from "remotion";
import { colors, fonts } from "../theme";
import { Cuer, useScene } from "../ui/anim";
import { FadeIn, Sfx } from "../ui/Board";
import { Highlight, WriteOn, fitSize } from "../ui/Marker";
import { Canvas, DrawPath, Mark, SketchArrow, SketchRect, arrowCtrl } from "../ui/Sketch";
import { Orb, easeInOut, qpt, spawnTimes } from "../ui/Orbs";
import { handBorder } from "./basic";
import { Icon } from "../ui/Icons";

type Cues = Record<string, string | undefined>;
const useCuer = (count: number) => {
  const { scene, fps, lead } = useScene();
  // A fresh Cuer every render: it keeps a cursor and a counter, and reusing one across frames made
  // uncued elements drift later on every frame rendered in the same batch.
  return new Cuer(scene, fps, lead, count);
};
const cuesOf = (s: Record<string, unknown>) => (s.cues ?? {}) as Cues;

type Node = { label: string; sub?: string; cue?: string; accent?: boolean; icon?: string; tone?: "bad" };

// flow: 2 to 5 boxes joined by arrows, top to bottom. Use for request paths and pipelines.
export const Flow: React.FC = () => {
  const { scene } = useScene();
  const frame = useCurrentFrame();
  const s = scene as unknown as { nodes: Node[]; links?: string[]; traffic?: boolean };
  const nodes = s.nodes;
  const n = nodes.length;
  const c = useCuer(n);
  const ts = nodes.map((nd) => c.at(nd.cue));
  const hasSub = nodes.some((nd) => nd.sub);
  const iconic = nodes.some((nd) => nd.icon);
  const slot0 = 810 / n;
  // With icons, each box shows its picture on the left and the label beside it.
  const h = iconic ? Math.min(hasSub ? 140 : 128, slot0 - 34) : hasSub ? 128 : 104;
  const IS = h - 22;
  const w = 540;
  const slot = 810 / n;
  const zig = n >= 4;
  const pos = nodes.map((_, i) => ({ x: zig ? (i % 2 ? 450 : 90) : 270, y: 10 + i * slot + (slot - h) / 2 }));
  return (
    <>
      <Canvas>
        {nodes.map((nd, i) => (
          <SketchRect key={i} x={pos[i].x} y={pos[i].y} w={w} h={h} at={ts[i]} dur={12} seed={i * 13 + 3} color={nd.tone === "bad" ? colors.red : nd.accent ? colors.blue : colors.ink} width={nd.accent ? 6 : 5} />
        ))}
        {nodes.slice(1).map((_, i) => {
          const a = pos[i];
          const b = pos[i + 1];
          return (
            <SketchArrow key={i} x1={a.x + w / 2} y1={a.y + h + 12} x2={b.x + w / 2} y2={b.y - 14} bend={zig ? (i % 2 ? 0.18 : -0.18) : 0.04} at={ts[i + 1] - 8} dur={10} seed={i + 5} />
          );
        })}
        {s.traffic !== false
          ? (() => {
              // Orbs travel the path from the first box down, one arrow at a time, once each arrow is drawn.
              const legs = nodes.slice(1).map((_, i) => {
                const a = pos[i];
                const b = pos[i + 1];
                const x1 = a.x + w / 2;
                const y1 = a.y + h + 12;
                const x2 = b.x + w / 2;
                const y2 = b.y - 14;
                const { mx, my } = arrowCtrl(x1, y1, x2, y2, zig ? (i % 2 ? 0.18 : -0.18) : 0.04, i + 5);
                return { x1, y1, x2, y2, mx, my, on: ts[i + 1] + 4 };
              });
              const LEG = 16;
              return spawnTimes(ts[1] + 4, scene.durationInFrames, 30).map(({ t: s0 }, k) => {
                const i = Math.floor((frame - s0) / LEG);
                if (frame < s0 || i >= legs.length || frame < legs[i].on) return null;
                const L = legs[i];
                const q = qpt(L.x1, L.y1, L.mx, L.my, L.x2, L.y2, easeInOut((frame - s0 - i * LEG) / LEG));
                return <Orb key={k} x={q.x} y={q.y} r={14} tone="blue" />;
              });
            })()
          : null}
      </Canvas>
      {nodes.map((nd, i) =>
        nd.icon ? <Icon key={`i${i}`} name={nd.icon} x={pos[i].x + 16} y={pos[i].y + 11} size={IS} at={ts[i] + 2} tone={nd.tone === "bad" ? "red" : nd.accent ? "blue" : "ink"} crossAt={nd.tone === "bad" ? ts[i] + 14 : undefined} /> : null,
      )}
      {nodes.map((nd, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: pos[i].x + (iconic ? IS + 30 : 0),
            top: pos[i].y,
            width: w - (iconic ? IS + 42 : 0),
            height: h,
            display: "flex",
            flexDirection: "column",
            alignItems: iconic ? "flex-start" : "center",
            justifyContent: "center",
          }}
        >
          <WriteOn at={ts[i] + 6} style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fitSize(nd.label, iconic ? w - IS - 60 : 480, 48, 32, 0.55), color: nd.tone === "bad" ? colors.red : nd.accent ? colors.blue : colors.ink, letterSpacing: -0.8 }}>
            {nd.label}
          </WriteOn>
          {nd.sub ? (
            <WriteOn at={ts[i] + 10} style={{ fontFamily: fonts.hand, fontWeight: 400, fontSize: iconic ? 30 : 32, lineHeight: 1.05, color: colors.dim, marginTop: 2 }}>
              {nd.sub}
            </WriteOn>
          ) : null}
        </div>
      ))}
      {(s.links ?? []).slice(0, n - 1).map((label, i) => {
        if (!label) return null;
        const a = pos[i];
        const b = pos[i + 1];
        const midY = (a.y + h + b.y) / 2 - 20;
        // Zig-zag arrows cross the middle, so their labels sit in the free corner beside the arrow:
        // left when the arrow heads right, right when it heads left.
        const left = zig ? (i % 2 ? 765 : 90) : 575;
        const width = zig ? 235 : 420;
        return (
          <div key={i} style={{ position: "absolute", left, top: midY, width }}>
            <WriteOn at={ts[i + 1] - 2} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: zig ? 30 : 34, lineHeight: 1.05, color: colors.blue, textAlign: zig && i % 2 === 0 ? "right" : "left" }}>
              {label}
            </WriteOn>
          </div>
        );
      })}
      {ts.map((t, i) => (
        <Sfx key={i} at={t} kind="tick" volume={0.18} />
      ))}
    </>
  );
};

type Group = { label: string; items: (string | { text: string; icon?: string })[]; cue?: string; accent?: boolean; icon?: string };

// cluster: an outer boundary holding 1 to 3 groups, each with up to 6 small items.
// Use for "X contains Y contains Z": cluster > nodes > pods, region > zones > servers.
export const Cluster: React.FC = () => {
  const { scene } = useScene();
  const s = scene as unknown as { label: string; groups: Group[] };
  const cues = cuesOf(scene);
  const g = s.groups;
  const c = useCuer(1 + g.length);
  const tOuter = c.at(cues.label);
  const tg = g.map((x) => c.at(x.cue));
  const top = 70;
  const gap = 28;
  const gh = (800 - top - 30 - (g.length - 1) * gap) / g.length;
  return (
    <>
      <Canvas>
        <SketchRect x={50} y={36} w={980} h={780} at={tOuter} dur={16} seed={2} color={colors.blue} width={5} />
        {g.map((x, i) => (
          <SketchRect key={i} x={95} y={top + 30 + i * (gh + gap)} w={890} h={gh} at={tg[i]} dur={12} seed={i * 9 + 4} color={x.accent ? colors.blue : colors.ink} width={4} />
        ))}
      </Canvas>
      <div style={{ position: "absolute", left: 80, top: 0, background: colors.board, padding: "0 14px" }}>
        <WriteOn at={tOuter + 6} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 44, color: colors.blue }}>
          {s.label}
        </WriteOn>
      </div>
      {g.map((x, i) => {
        const y = top + 30 + i * (gh + gap);
        const items = x.items.map((t) => (typeof t === "string" ? { text: t } : t));
        const chip = items.length > 4 || items.some((t) => t.text.length > 9) ? 32 : 36;
        // The group's icon grows with the box (190 px with two groups, about 95 with four) and the text centres beside it.
        const GI = Math.min(190, Math.round(gh * 0.62));
        return (
          <div key={i} style={{ position: "absolute", left: 125, top: y + 12, width: 830, height: gh - 24, display: "flex", alignItems: "center", gap: 30 }}>
            {x.icon ? (
              <div style={{ width: GI, height: GI, position: "relative", flex: "none" }}>
                <Icon name={x.icon} x={0} y={0} size={GI} at={tg[i] + 2} tone={x.accent ? "blue" : "ink"} />
              </div>
            ) : null}
            <div style={{ flex: 1, minWidth: 0 }}>
              <WriteOn at={tg[i] + 6} style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 40, color: x.accent ? colors.blue : colors.ink, letterSpacing: -0.6 }}>
                {x.label}
              </WriteOn>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 14 }}>
                {items.map((t, k) => (
                  <FadeIn key={k} at={tg[i] + 12 + k * 4}>
                    <div style={{ ...handBorder(colors.ink, 3), padding: t.icon ? "6px 18px 6px 12px" : "6px 20px", display: "flex", alignItems: "center", gap: 8, fontFamily: fonts.hand, fontWeight: 700, fontSize: chip, color: colors.ink, background: colors.card, position: "relative" }}>
                      {t.icon ? (
                        <div style={{ width: 50, height: 50, position: "relative", flex: "none" }}>
                          <Icon name={t.icon} x={0} y={0} size={50} at={tg[i] + 12 + k * 4} />
                        </div>
                      ) : null}
                      {t.text}
                    </div>
                  </FadeIn>
                ))}
              </div>
            </div>
            <Sfx at={tg[i]} kind="tick" volume={0.2} />
          </div>
        );
      })}
    </>
  );
};

// cycle: 3 or 4 steps around a loop with arrows, plus an optional word in the middle.
// Use for control loops, retries, lifecycles.
export const Cycle: React.FC = () => {
  const { scene } = useScene();
  const frame = useCurrentFrame();
  const s = scene as unknown as { nodes: Node[]; center?: string };
  const cues = cuesOf(scene);
  const nodes = s.nodes;
  const n = nodes.length;
  const c = useCuer(n + 1);
  const ts = nodes.map((nd) => c.at(nd.cue));
  const tC = c.at(cues.center, true);
  const cx = 540;
  // A triangle of three sits lower than a square of four, so both fill the board top to bottom.
  const cy = n === 3 ? 480 : 410;
  // Nodes are big enough to read at phone size: icon 100 px, label up to 48 px.
  const R = 300;
  const bw = 330;
  const bh = 140;
  const cw = n === 4 ? 230 : 320;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const P = nodes.map((_, i) => ({ x: cx + Math.cos(ang(i)) * R, y: cy + Math.sin(ang(i)) * (n === 4 ? R * 1.05 : R) }));
  const edge = (i: number, j: number) => {
    const a = P[i];
    const b = P[j];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L = Math.hypot(dx, dy);
    const ux = dx / L;
    const uy = dy / L;
    const off = (u: number, v: number) => Math.min(Math.abs(bw / 2 / (u || 1e-6)), Math.abs(bh / 2 / (v || 1e-6))) + 26;
    const o = off(ux, uy);
    return { x1: a.x + ux * o, y1: a.y + uy * o, x2: b.x - ux * o, y2: b.y - uy * o };
  };
  return (
    <>
      <Canvas>
        {nodes.map((_, i) => {
          const e = edge(i, (i + 1) % n);
          return <SketchArrow key={i} {...e} bend={-0.22} at={ts[(i + 1) % n] - 6 + (i === n - 1 ? 14 : 0)} dur={10} seed={i + 21} color={colors.ink} />;
        })}
        {(() => {
          // Once the loop is closed, an orb keeps going round it.
          const tAll = Math.max(...ts) + 24;
          if (frame < tAll) return null;
          const LEG = 20;
          const k = Math.floor((frame - tAll) / LEG);
          const i = k % n;
          const e = edge(i, (i + 1) % n);
          const { mx, my } = arrowCtrl(e.x1, e.y1, e.x2, e.y2, -0.22, i + 21);
          const q = qpt(e.x1, e.y1, mx, my, e.x2, e.y2, easeInOut((frame - tAll - k * LEG) / LEG));
          return <Orb x={q.x} y={q.y} r={18} tone="blue" />;
        })()}
      </Canvas>
      {nodes.map((nd, i) => (
        <div key={i} style={{ position: "absolute", left: P[i].x - bw / 2, top: P[i].y - bh / 2, width: bw, height: bh }}>
          <FadeIn at={ts[i]} style={{ width: "100%", height: "100%" }}>
            <div style={{ ...handBorder(nd.accent ? colors.blue : colors.ink, 4), width: "100%", height: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, background: colors.board, position: "relative" }}>
              {nd.icon ? (
                <div style={{ width: 100, height: 100, position: "relative", flex: "none" }}>
                  <Icon name={nd.icon} x={0} y={0} size={100} at={ts[i] + 2} tone={nd.accent ? "blue" : "ink"} />
                </div>
              ) : null}
              <div style={{ display: "flex", flexDirection: "column", alignItems: nd.icon ? "flex-start" : "center" }}>
                <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fitSize(nd.label, nd.icon ? 190 : 290, 46, 30, 0.6, nd.sub ? 1 : 2), lineHeight: 1.0, maxWidth: nd.icon ? 190 : 290, color: nd.accent ? colors.blue : colors.ink, letterSpacing: -0.6 }}>{nd.label}</div>
                {nd.sub ? <div style={{ fontFamily: fonts.hand, fontSize: 32, lineHeight: 1, color: colors.dim }}>{nd.sub}</div> : null}
              </div>
            </div>
          </FadeIn>
          <Sfx at={ts[i]} kind="tick" volume={0.2} />
        </div>
      ))}
      {s.center ? (
        <div style={{ position: "absolute", left: cx - cw / 2, width: cw, top: cy - 50, height: 100, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
          <WriteOn at={tC} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: fitSize(s.center, cw * 2, 46, 32, 0.5), lineHeight: 1.05, color: colors.blue }}>
            {s.center}
          </WriteOn>
        </div>
      ) : null}
    </>
  );
};

type Side = { title: string; points: string[]; tone?: "good" | "bad" | "neutral"; icon?: string };

// compare: two columns side by side, each with up to 4 points, and an optional verdict line.
export const Compare: React.FC = () => {
  const { scene } = useScene();
  const s = scene as unknown as { left: Side; right: Side; verdict?: string };
  const cues = cuesOf(scene);
  const c = useCuer(3);
  const tL = c.at(cues.left);
  const tR = c.at(cues.right);
  const tV = c.at(cues.verdict);
  const iconic = !!(s.left.icon || s.right.icon);
  const col = (side: Side, x: number, t: number, seed: number) => {
    const tone = side.tone ?? "neutral";
    const accent = tone === "good" ? colors.blue : tone === "bad" ? colors.red : colors.ink;
    const size = side.points.some((p) => p.length > 18) ? 36 : 40;
    // With icons, a picture of each side sits above its title and everything moves down.
    const oy = iconic ? 200 : 0;
    const step = iconic ? 100 : 112;
    return (
      <>
        {side.icon ? <Icon name={side.icon} x={x + 105} y={-10} size={195} at={t} tone={tone === "good" ? "blue" : tone === "bad" ? "red" : "ink"} /> : null}
        <div style={{ position: "absolute", left: x, top: 10 + oy, width: 430 }}>
          <WriteOn at={t} style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: fitSize(side.title, 430, 60, 40, 0.55), letterSpacing: -1.5, color: accent }}>
            {side.title}
          </WriteOn>
        </div>
        <Canvas>
          <DrawPath d={`M${x} ${96 + oy} Q ${x + 200} ${88 + oy} ${x + 380} ${98 + oy}`} at={t + 8} dur={8} color={accent} width={6} />
          {side.points.map((_, i) => (
            <Mark key={i} kind={tone === "good" ? "tick" : tone === "bad" ? "cross" : "dot"} x={x} y={150 + oy + i * step} size={tone === "good" ? 40 : 30} at={t + 14 + i * 7} />
          ))}
        </Canvas>
        {side.points.map((p, i) => (
          <div key={i} style={{ position: "absolute", left: x + 58, top: 136 + oy + i * step, width: 380 }}>
            <WriteOn at={t + 16 + i * 7} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: size, lineHeight: 1.1, color: colors.ink }}>
              {p}
            </WriteOn>
          </div>
        ))}
        <Sfx at={t} kind="tick" volume={0.2} />
        {void seed}
      </>
    );
  };
  return (
    <>
      <Canvas>
        <DrawPath d="M540 20 Q 534 300 542 600" at={tL} dur={14} width={4} color={colors.grid} />
      </Canvas>
      {col(s.left, 70, tL, 1)}
      {col(s.right, 560, tR, 2)}
      {s.verdict ? (
        <div style={{ position: "absolute", left: 90, width: 900, top: iconic ? 712 : 650, textAlign: "center" }}>
          <FadeIn at={tV} style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fitSize(s.verdict, 1700, 50, 38, 0.5), lineHeight: 1.3, color: colors.ink, textWrap: "balance" }}>
            <Highlight at={tV + 4}>{s.verdict}</Highlight>
          </FadeIn>
        </div>
      ) : null}
    </>
  );
};

// code: a short code or config snippet on a white card, with key lines highlighted when they are mentioned.
export const Code: React.FC = () => {
  const { scene } = useScene();
  const s = scene as unknown as { file?: string; lines: string[]; highlight?: number[]; note?: string };
  const cues = cuesOf(scene);
  const c = useCuer(3);
  const tCard = c.at(cues.card);
  const tHi = c.at(cues.highlight);
  const tNote = c.at(cues.note);
  const lines = s.lines;
  const longest = Math.max(...lines.map((l) => l.length), 10);
  const size = Math.min(34, Math.floor(840 / (longest * 0.6)));
  const lh = Math.round(size * 1.5);
  const cardH = 90 + lines.length * lh + 30;
  const hi = new Set(s.highlight ?? []);
  return (
    <>
      <div style={{ position: "absolute", left: 70, top: 10, width: 940, height: cardH }}>
        <FadeIn at={tCard} style={{ ...handBorder(colors.ink, 4), width: "100%", height: "100%", boxSizing: "border-box", background: colors.card, padding: "24px 40px" }}>
          {s.file ? <div style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 32, color: colors.dim, marginBottom: 12 }}>{s.file}</div> : null}
          {lines.map((l, i) => (
            <div key={i} style={{ height: lh, display: "flex", alignItems: "center" }}>
              <WriteOn at={tCard + 4 + i * 3} dur={6} style={{ fontFamily: fonts.mono, fontSize: size, color: colors.ink, whiteSpace: "pre", fontVariantLigatures: "none" }}>
                {hi.has(i) ? <Highlight at={tHi}>{l || " "}</Highlight> : l || " "}
              </WriteOn>
            </div>
          ))}
        </FadeIn>
      </div>
      {s.note ? (
        <>
          <div style={{ position: "absolute", left: 90, top: 10 + cardH + 40, width: 900 }}>
            <WriteOn at={tNote} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 44, lineHeight: 1.15, color: colors.blue }}>
              {s.note}
            </WriteOn>
          </div>
        </>
      ) : null}
      <Sfx at={tHi} kind="tick" volume={0.2} />
    </>
  );
};
