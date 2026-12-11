import React from "react";
import { useCurrentFrame } from "remotion";
import { colors, fonts } from "../theme";
import { Cuer, prog, useScene } from "../ui/anim";
import { FadeIn, Sfx } from "../ui/Board";
import { Highlight, Sticky, WriteOn, fitSize } from "../ui/Marker";
import { Canvas, Mark, SketchArrow, arrowCtrl } from "../ui/Sketch";
import { handBorder } from "./basic";
import { Icon } from "../ui/Icons";
import { Orb, easeInOut, qpt } from "../ui/Orbs";

// Real-world scenes: a sketched phone or browser showing a moment the viewer has lived
// through, and a closing grid of real products that use the idea.

type Cues = Record<string, string | undefined>;
const useCuer = (count: number) => {
  const { scene, fps, lead } = useScene();
  // A fresh Cuer every render: it keeps a cursor and a counter, and reusing one across frames made
  // uncued elements drift later on every frame rendered in the same batch.
  return new Cuer(scene, fps, lead, count);
};
const cuesOf = (s: Record<string, unknown>) => (s.cues ?? {}) as Cues;

type Row = { text: string; tone?: "normal" | "good" | "bad" | "accent"; cue?: string; icon?: string };
type ScreenScene = { device?: "browser" | "phone"; app: string; rows: Row[]; status?: string; statusTone?: "good" | "bad"; note?: string; noteTone?: "good" | "bad" };

// screen: a sketched browser window or phone with up to 5 rows of content, an optional
// status pill and a handwritten note. Use it to show the example in a product people know.
export const Screen: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const s = scene as unknown as ScreenScene;
  const cues = cuesOf(scene);
  const rows = (s.rows ?? []).slice(0, 5);
  const c = useCuer(1 + rows.length + 2);
  const tCard = c.at(cues.card);
  const tRows = rows.map((r) => c.at(r.cue));
  const tStatus = s.status ? c.at(cues.status) : -1;
  const tNote = s.note ? c.at(cues.note) : -1;
  const phone = s.device === "phone";
  // The phone is sized to its content so a 3-row screen isn't mostly empty.
  const X = phone ? 230 : 90;
  const W = phone ? 620 : 900;
  const barH = phone ? 100 : 78;
  const rowH = phone ? 104 : 84;
  const fs = phone ? 42 : 40;
  const H = phone ? Math.max(480, barH + 36 + rows.length * rowH + (s.status ? 130 : 30)) : 560;
  const Y = phone ? Math.max(10, Math.round((620 - H) / 2)) : 10;
  const p = prog(frame, tCard, 12);
  const statusBad = (s.statusTone ?? "bad") === "bad";
  const pulse = tStatus >= 0 ? prog(frame, tStatus, 10) : 0;

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: X,
          top: Y,
          width: W,
          height: H,
          opacity: p,
          transform: `translateY(${(1 - p) * 24}px) rotate(${phone ? -1.2 : -0.6}deg)`,
          ...handBorder(colors.ink, 5),
          borderRadius: phone ? "58px 52px 60px 54px / 54px 60px 52px 58px" : "26px 18px 24px 20px / 20px 24px 18px 26px",
          background: colors.card,
          boxShadow: "0 18px 34px rgba(24,32,44,0.10)",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        {/* top bar: traffic lights and URL for a browser, a notch and app name for a phone */}
        <div style={{ height: barH, borderBottom: `4px solid ${colors.ink}`, display: "flex", alignItems: "center", gap: 14, padding: "0 26px", boxSizing: "border-box", justifyContent: phone ? "center" : "flex-start" }}>
          {phone ? (
            <div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: 42, color: colors.ink, letterSpacing: -0.8 }}>{s.app}</div>
          ) : (
            <>
              {[colors.red, colors.highlight, colors.grid].map((col, i) => (
                <div key={i} style={{ width: 20, height: 20, borderRadius: 10, border: `3px solid ${colors.ink}`, background: col }} />
              ))}
              <div style={{ marginLeft: 14, flex: 1, height: 44, borderRadius: 22, border: `3px solid ${colors.ink}`, display: "flex", alignItems: "center", padding: "0 20px", fontFamily: fonts.mono, fontSize: 26, color: colors.dim }}>
                {s.app}
              </div>
            </>
          )}
        </div>
        <div style={{ padding: phone ? "18px 30px" : "18px 40px" }}>
          {rows.map((r, i) => {
            const tone = r.tone ?? "normal";
            const col = tone === "bad" ? colors.red : tone === "good" || tone === "accent" ? colors.blue : colors.ink;
            return (
              <div key={i} style={{ height: rowH, display: "flex", alignItems: "center", borderBottom: i < rows.length - 1 ? `2px dashed ${colors.grid}` : "none" }}>
                <FadeIn at={tRows[i]} style={{ display: "flex", alignItems: "center", gap: 16, width: "100%" }}>
                  {r.icon ? (
                    <div style={{ width: 52, height: 52, position: "relative", flex: "none" }}>
                      <Icon name={r.icon} x={0} y={0} size={52} at={tRows[i]} tone={tone === "bad" ? "red" : tone === "normal" ? "ink" : "blue"} />
                    </div>
                  ) : (
                    <div style={{ width: 14, height: 14, borderRadius: 7, background: col, flex: "none" }} />
                  )}
                  <div style={{ fontFamily: fonts.display, fontWeight: tone === "normal" ? 500 : 700, fontSize: fitSize(r.text, W - 170, fs, 28, 0.5), color: col, letterSpacing: -0.4, whiteSpace: "nowrap" }}>
                    {tone === "accent" ? <Highlight at={tRows[i] + 6}>{r.text}</Highlight> : r.text}
                  </div>
                </FadeIn>
              </div>
            );
          })}
        </div>
      </div>
      <Canvas>
        {rows.map((r, i) =>
          r.tone === "bad" ? (
            <Mark key={i} kind="cross" x={X + W - 86} y={Y + barH + 18 + i * rowH + rowH / 2 - 20} size={36} at={tRows[i] + 4} />
          ) : r.tone === "good" ? (
            <Mark key={i} kind="tick" x={X + W - 90} y={Y + barH + 18 + i * rowH + rowH / 2 - 20} size={40} at={tRows[i] + 4} />
          ) : null,
        )}
        {s.note ? <SketchArrow x1={X + W * 0.35} y1={Y + H + 96} x2={X + W * 0.45} y2={Y + H + 14} bend={0.25} at={tNote} color={s.noteTone === "good" ? colors.blue : colors.red} /> : null}
      </Canvas>
      {s.status ? (
        <div style={{ position: "absolute", left: X, width: W, top: Y + H - 92, display: "flex", justifyContent: "center", opacity: pulse }}>
          <div
            style={{
              transform: `scale(${0.85 + 0.15 * pulse}) rotate(-1.5deg)`,
              padding: "12px 30px",
              borderRadius: 40,
              border: `1.5px solid ${statusBad ? colors.red : colors.blue}`,
              background: statusBad ? "rgba(142,142,147,0.14)" : "rgba(47,143,255,0.14)",
              fontFamily: fonts.display,
              fontWeight: 600,
              fontSize: fitSize(s.status, W - 120, 40, 28, 0.55),
              color: statusBad ? colors.red : colors.blue,
              whiteSpace: "nowrap",
            }}
          >
            {s.status}
          </div>
        </div>
      ) : null}
      {s.note ? (
        <div style={{ position: "absolute", left: 130, width: 820, top: Y + H + 104, textAlign: "center" }}>
          <WriteOn at={tNote + 4} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 44, lineHeight: 1.12, color: s.noteTone === "good" ? colors.blue : colors.red, transform: "rotate(-2deg)" }}>
            {s.note}
          </WriteOn>
        </div>
      ) : null}
      <Sfx at={tCard} kind="pop" volume={0.22} />
      {tStatus >= 0 ? <Sfx at={tStatus} kind="pop" volume={0.3} /> : null}
      {tRows.map((t, i) => (
        <Sfx key={i} at={t} kind="tick" volume={0.14} />
      ))}
    </>
  );
};

type Use = { name: string; use: string; cue?: string; icon?: string };

// uses: 2 to 4 real products or companies and what they use the idea for, as a grid of cards.
// The usual second-to-last scene: it answers "where would I see this?"
export const Uses: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const s = scene as unknown as { items: Use[] };
  const items = (s.items ?? []).slice(0, 4);
  const c = useCuer(items.length);
  const ts = items.map((x) => c.at(x.cue));
  const n = items.length;
  // 2 or 3 items stack as full-width cards; 4 make a 2 by 2 grid.
  const cols = n === 4 ? 2 : 1;
  const cw = cols === 1 ? 880 : 440;
  const ch = cols === 1 ? (n === 2 ? 300 : 236) : 360;
  const gap = cols === 1 ? 34 : 40;
  const top = Math.max(10, Math.round((800 - (cols === 1 ? n * ch + (n - 1) * gap : 2 * ch + gap)) / 2));
  const iconic = items.some((it) => it.icon);
  // Icon size: beside the text in full-width cards, above it in the 2 by 2 grid.
  const UI = cols === 1 ? Math.min(150, ch - 70) : 100;
  const textW = cols === 1 && iconic ? cw - 70 - UI - 30 : cw - 70;
  const pos = items.map((_, i) => ({
    x: cols === 1 ? 100 : i % 2 ? 560 : 80,
    y: cols === 1 ? top + i * (ch + gap) : top + Math.floor(i / 2) * (ch + gap),
  }));
  return (
    <>
      {items.map((it, i) => {
        const p = prog(frame, ts[i], 12);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: pos[i].x,
              top: pos[i].y,
              width: cw,
              height: ch,
              opacity: p,
              transform: `translateY(${(1 - p) * 26}px) rotate(${[-1.4, 1.2, 0.8, -1][i]}deg)`,
              ...handBorder(i === 0 ? colors.blue : colors.ink, 5),
              background: colors.card,
              boxSizing: "border-box",
              padding: "28px 32px",
              display: "flex",
              flexDirection: it.icon && cols === 1 ? "row" : "column",
              alignItems: it.icon && cols === 1 ? "center" : "stretch",
              justifyContent: "center",
              gap: it.icon && cols === 1 ? 30 : 12,
            }}
          >
            {it.icon ? (
              <div style={{ width: UI, height: UI, position: "relative", flex: "none" }}>
                <Icon name={it.icon} x={0} y={0} size={UI} at={ts[i] + 4} tone={i === 0 ? "blue" : "ink"} />
              </div>
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
              <div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: fitSize(it.name, textW, cols === 1 ? 68 : 58, 34, 0.56), color: i === 0 ? colors.blue : colors.ink, letterSpacing: -1.5, lineHeight: 1 }}>{it.name}</div>
              <div style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: fitSize(it.use, cols === 1 ? textW : textW * 2, cols === 1 ? 46 : 40, 28, 0.5), color: colors.dim, lineHeight: 1.15 }}>{it.use}</div>
            </div>
          </div>
        );
      })}
      {ts.map((t, i) => (
        <Sfx key={i} at={t} kind="pop" volume={0.2} />
      ))}
    </>
  );
};

type Side2 = { icon: string; label: string; cue?: string };
type Pair = { from: Side2; to: Side2 };

// analogy: the everyday thing on the left, the tech part it stands for on the right, one row per
// pair, joined by an arrow. Draw the analogy instead of only saying it: a ship and the server,
// a container and the container, a crane and Docker.
export const Analogy: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const s = scene as unknown as { left?: string; right?: string; pairs: Pair[]; note?: string };
  const cues = cuesOf(scene);
  const pairs = (s.pairs ?? []).slice(0, 3);
  const n = pairs.length;
  const c = useCuer(n * 2 + 1);
  const tPair = pairs.map((p) => [c.at(p.from.cue), c.at(p.to.cue)]);
  const tNote = s.note ? c.at(cues.note) : -1;
  const S = n === 3 ? 210 : 240;
  const rowH = n === 3 ? 255 : 320;
  const y0 = s.left || s.right ? 60 : 20;
  const LX = 150;
  const RX = 930 - S; // labels centred under the icons stay inside x 80 to 1000
  const tHead = tPair.length ? tPair[0][0] : 0;
  return (
    <>
      {s.left ? (
        <div style={{ position: "absolute", left: LX - 60, width: S + 120, top: 0, textAlign: "center" }}>
          <WriteOn at={tHead} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 38, color: colors.dim }}>
            {s.left}
          </WriteOn>
        </div>
      ) : null}
      {s.right ? (
        <div style={{ position: "absolute", left: RX - 60, width: S + 120, top: 0, textAlign: "center" }}>
          <WriteOn at={tHead} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 38, color: colors.blue }}>
            {s.right}
          </WriteOn>
        </div>
      ) : null}
      {pairs.map((p, i) => {
        const y = y0 + i * rowH;
        const [tf, tt] = tPair[i];
        return (
          <React.Fragment key={i}>
            <Icon name={p.from.icon} x={LX} y={y} size={S} at={tf} />
            <Icon name={p.to.icon} x={RX} y={y} size={S} at={tt} tone="blue" />
            <div style={{ position: "absolute", left: LX - 70, width: S + 140, top: y + S + 6, textAlign: "center" }}>
              <WriteOn at={tf + 6} style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fitSize(p.from.label, S + 130, 38, 28, 0.55), color: colors.ink, lineHeight: 1.05 }}>
                {p.from.label}
              </WriteOn>
            </div>
            <div style={{ position: "absolute", left: RX - 70, width: S + 140, top: y + S + 6, textAlign: "center" }}>
              <WriteOn at={tt + 6} style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fitSize(p.to.label, S + 130, 38, 28, 0.55), color: colors.blue, lineHeight: 1.05 }}>
                {p.to.label}
              </WriteOn>
            </div>
            <Sfx at={tf} kind="tick" volume={0.18} />
            <Sfx at={tt} kind="pop" volume={0.2} />
          </React.Fragment>
        );
      })}
      <Canvas>
        {pairs.map((_, i) => {
          const y = y0 + i * rowH + S / 2;
          const x1 = LX + S + 30;
          const x2 = RX - 30;
          const [, tt] = tPair[i];
          // Once the right side is drawn, a marker dot travels across: this maps to that.
          const { mx, my } = arrowCtrl(x1, y, x2, y, -0.12, i + 60);
          const k = (frame - tt - 10) / 22;
          return (
            <g key={i}>
              <SketchArrow x1={x1} y1={y} x2={x2} y2={y} bend={-0.12} at={tt - 4} dur={10} seed={i + 60} color={colors.ink} width={5} />
              {k > 0 && k < 1 ? (() => {
                const q = qpt(x1, y, mx, my, x2, y, easeInOut(k));
                return <Orb x={q.x} y={q.y} r={14} tone="blue" />;
              })() : null}
            </g>
          );
        })}
      </Canvas>
      {s.note ? (
        <>
          <Sticky at={tNote} x={200} y={y0 + n * rowH - 24} w={680} rotate={-1.5} size={fitSize(s.note, 1350, 44, 34, 0.5)}>
            {s.note}
          </Sticky>
          <Sfx at={tNote} kind="pop" />
        </>
      ) : null}
    </>
  );
};
