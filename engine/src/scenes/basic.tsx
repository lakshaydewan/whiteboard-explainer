import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { colors, fonts } from "../theme";
import { Cuer, useScene } from "../ui/anim";
import { FadeIn, Sfx } from "../ui/Board";
import { Highlight, Sticky, WriteOn, fitSize } from "../ui/Marker";
import { Canvas, Mark, SketchArrow, SketchEllipse, SketchRect } from "../ui/Sketch";
import { Icon } from "../ui/Icons";
import { DotText, dotTextWidth } from "../ui/DotText";

type Cues = Record<string, string | undefined>;
const useCuer = (count: number) => {
  const { scene, fps, lead } = useScene();
  // A fresh Cuer every render: it keeps a cursor and a counter, and reusing one across frames made
  // uncued elements drift later on every frame rendered in the same batch.
  return new Cuer(scene, fps, lead, count);
};
const cuesOf = (s: Record<string, unknown>) => (s.cues ?? {}) as Cues;
type Item = { text: string; cue?: string; tone?: "good" | "bad"; icon?: string };
const asItems = (v: unknown): Item[] =>
  ((v ?? []) as (string | Item)[]).map((x) => (typeof x === "string" ? { text: x } : x));

// CSS border that looks hand drawn, for HTML boxes.
// Hairline card border (the old hand-drawn border). Ink becomes the dark grey hairline.
export const handBorder = (color: string = colors.ink, w = 4): React.CSSProperties => ({
  border: `${w >= 5 ? 2 : 1.5}px solid ${color === colors.ink ? "#3A3A42" : color}`,
  borderRadius: 26,
});
// Numbers are drawn in the dot-matrix face, words in Inter.
export const isNumeric = (s: string) => /^[\s\d.,:%x×+~≈₹$<>/-]*\d[\s\d.,:%x×+~≈₹$kKmMbBsSl<>/-]*$/.test(s ?? "");

// hook: the big word or number as a dotted LED matrix with a blue shimmer, an optional company logo
// above it, a small annotation pill, and a card with the key fact.
export const Hook: React.FC = () => {
  const { scene } = useScene();
  const s = scene as unknown as { big: string; annotation?: string; note?: string; icon?: string; iconTone?: "bad"; logoFile?: string };
  const cues = cuesOf(scene);
  const c = useCuer(4);
  // The big word is on screen within 10 frames whatever its cue says: an empty opening loses viewers.
  const tBig = Math.min(c.at(cues.big, true), 10);
  const tAnn = c.at(cues.annotation);
  const tNote = c.at(cues.note);
  const tIcon = s.icon ? (cues.icon ? c.at(cues.icon, true) : Math.min(tNote, tBig + 24)) : -1;
  const logo = s.logoFile;
  const top = logo ? 190 : 50;
  const f = Math.round(Math.max(120, Math.min(250, 860 / Math.max(0.01, dotTextWidth(s.big, 100) / 100))));
  const bigH = f * 1.08 + 3 * Math.round(f / 21);
  const annY = top + bigH + 18;
  const noteY = Math.max(annY + (s.annotation ? 110 : 30), 520);
  return (
    <>
      {logo ? (
        <FadeIn at={0} style={{ position: "absolute", left: 0, right: 0, top: 0, display: "flex", justifyContent: "center" }}>
          <Img src={staticFile(logo)} style={{ height: 150, maxWidth: 420, objectFit: "contain", filter: "drop-shadow(0 0 40px rgba(255,255,255,0.10))" }} />
        </FadeIn>
      ) : null}
      <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center" }}>
        <DotText text={s.big} size={f} at={tBig} />
      </div>
      {s.annotation ? (
        <FadeIn at={tAnn} style={{ position: "absolute", left: 0, right: 0, top: annY, display: "flex", justifyContent: "center" }}>
          <div style={{ fontFamily: fonts.mono, fontSize: 28, color: colors.blueText, border: "1.5px solid rgba(90,169,255,0.4)", background: "rgba(47,143,255,0.08)", borderRadius: 999, padding: "12px 30px", whiteSpace: "nowrap" }}>
            {s.annotation}
          </div>
        </FadeIn>
      ) : null}
      {/* iconTone "bad" draws the thing broken: dimmed and crossed out a moment after it appears */}
      {s.icon ? <Icon name={s.icon} x={100} y={noteY + 4} size={180} at={tIcon} tone={s.iconTone === "bad" ? "red" : "ink"} crossAt={s.iconTone === "bad" ? tIcon + 12 : undefined} /> : null}
      {s.note ? (
        <>
          <Sticky at={tNote} x={s.icon ? 320 : 170} y={noteY} w={s.icon ? 670 : 740} size={fitSize(s.note, 1300, 46, 36, 0.5)}>
            {s.note}
          </Sticky>
          <Sfx at={tNote} kind="pop" />
        </>
      ) : null}
      <Sfx at={tBig} kind="pop" volume={0.25} />
    </>
  );
};

// define: a term, a red underline, a plain-English definition and up to 3 example chips.
export const Define: React.FC = () => {
  const { scene } = useScene();
  const s = scene as unknown as { term: string; definition: string; examples?: unknown; analogy?: string; icon?: string; analogyIcon?: string };
  const cues = cuesOf(scene);
  const ex = asItems(s.examples);
  const c = useCuer(3 + ex.length);
  const tTerm = c.at(cues.term);
  const tDef = c.at(cues.definition);
  const tEx = ex.map((e) => c.at(e.cue));
  const tAn = s.analogy ? c.at(cues.analogy) : -1;
  // With nothing below the definition, the icon gets the empty half of the board; otherwise it sits by the term.
  const bigIcon = !!s.icon && !ex.length && !s.analogy;
  // With examples and no analogy, the icon fills the lower right and the example chips stack beside it.
  const sideIcon = !!s.icon && ex.length > 0 && !s.analogy;
  const termW = s.icon && !bigIcon && !sideIcon ? 690 : 900;
  const f = Math.round(Math.max(72, Math.min(150, termW / Math.max(0.01, dotTextWidth(s.term, 100) / 100))));
  const anY = ex.length ? 600 : 525;
  return (
    <>
      <div style={{ position: "absolute", left: 90 - Math.round(f / 21) * 1.5, top: 10 }}>
        <DotText text={s.term} size={f} at={tTerm} />
      </div>
      {s.icon && !bigIcon && !sideIcon ? <Icon name={s.icon} x={800} y={-14} size={215} at={tTerm + 4} tone="blue" /> : null}
      {sideIcon ? <Icon name={s.icon} x={700} y={500} size={280} at={tDef + 10} tone="blue" /> : null}
      {bigIcon ? <Icon name={s.icon} x={350} y={450} size={380} at={tDef + 10} tone="blue" /> : null}
      <div style={{ position: "absolute", left: 90, top: 90 + f, width: 900 }}>
        <WriteOn at={tDef} dur={20} style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 54, lineHeight: 1.28, letterSpacing: -0.6, color: colors.ink }}>
          {s.definition}
        </WriteOn>
      </div>
      <div style={{ position: "absolute", left: 90, top: s.analogy ? 500 : sideIcon ? 520 : 560, width: sideIcon ? 580 : 900, display: "flex", flexWrap: "wrap", gap: 22 }}>
        {ex.map((e, i) => (
          <FadeIn key={i} at={tEx[i]}>
            <div style={{ ...handBorder(), padding: "14px 28px", fontFamily: fonts.hand, fontWeight: 700, fontSize: 40, color: colors.ink, background: colors.board }}>{e.text}</div>
          </FadeIn>
        ))}
      </div>
      {s.analogy ? (
        <>
          {s.analogyIcon ? <Icon name={s.analogyIcon} x={56} y={anY - 10} size={240} at={tAn} /> : null}
          <Sticky
            at={tAn + (s.analogyIcon ? 8 : 0)}
            x={s.analogyIcon ? 310 : ex.length ? 300 : 200}
            y={s.analogyIcon ? anY + 20 : ex.length ? 615 : 540}
            w={s.analogyIcon ? 660 : 680}
            rotate={-2}
            size={fitSize(s.analogy, 1350, 46, 36, 0.5)}
          >
            {s.analogy}
          </Sticky>
          <Sfx at={tAn} kind="pop" />
        </>
      ) : null}
    </>
  );
};

// stat: one big number, a double red underline, a handwritten label and an optional sticky note.
export const Stat: React.FC = () => {
  const { scene } = useScene();
  const s = scene as unknown as { value: string; label: string; note?: string; icon?: string };
  const cues = cuesOf(scene);
  const c = useCuer(3);
  const tVal = c.at(cues.value);
  const tLab = c.at(cues.label);
  const tNote = c.at(cues.note);
  const frame = useCurrentFrame();
  // Numbers count up as they are written: "99.9%" runs 0.0 to 99.9.
  const m = /^([^\d]*)(\d[\d,]*(?:\.\d+)?)(.*)$/.exec(s.value);
  let shownValue = s.value;
  if (m) {
    const target = parseFloat(m[2].replace(/,/g, ""));
    const dec = (m[2].split(".")[1] ?? "").length;
    const p = interpolate(frame, [tVal, tVal + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 3) });
    const v = target * p;
    const body = dec ? v.toFixed(dec) : Math.round(v).toLocaleString("en-US");
    shownValue = m[1] + (m[2].includes(",") || dec ? body : body.replace(/,/g, "")) + m[3];
  }
  const f = Math.round(Math.max(130, Math.min(260, 880 / Math.max(0.01, dotTextWidth(s.value, 100) / 100))));
  return (
    <>
      <div style={{ position: "absolute", left: 0, width: 1080, top: 10, display: "flex", justifyContent: "center" }}>
        <DotText text={shownValue} size={f} at={tVal} />
      </div>
      <div style={{ position: "absolute", left: 90, width: 900, top: 60 + f * 1.2 }}>
        <WriteOn at={tLab} style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 46, lineHeight: 1.25, letterSpacing: -0.5, color: colors.dim, textAlign: "center" }}>
          {s.label}
        </WriteOn>
      </div>
      {s.note ? (
        <>
          <Sticky at={tNote} x={s.icon ? 300 : 240} y={560} w={s.icon ? 620 : 600} rotate={-2} size={fitSize(s.note, 1250, 46, 36, 0.5)}>
            {s.note}
          </Sticky>
          <Sfx at={tNote} kind="pop" />
        </>
      ) : null}
      {s.icon ? <Icon name={s.icon} x={s.note ? 70 : 430} y={s.note ? 530 : 510} size={215} at={tLab + 4} /> : null}
      <Sfx at={tVal} kind="pop" volume={0.25} />
    </>
  );
};

// list: 2 to 5 handwritten rows, each ticked, crossed or numbered as it is said.
export const List: React.FC = () => {
  const { scene } = useScene();
  const s = scene as unknown as { items: unknown; style?: "check" | "number" | "cross" };
  const items = asItems(s.items);
  const style = s.style ?? "check";
  const c = useCuer(items.length);
  const ts = items.map((it) => c.at(it.cue));
  // Few items get taller rows, bigger text and bigger pictures, and the block is centred on the stage.
  const slot = Math.min(items.length <= 3 ? 230 : 170, 800 / items.length);
  const size = items.some((i) => i.text.length > 26) ? 44 : items.length <= 3 ? 58 : 50;
  const y0 = 10 + Math.max(0, (800 - items.length * slot) / 2);
  // With icons, each row leads with its picture instead of a checkbox; crossed rows get a red cross over it.
  const iconic = items.some((i) => i.icon);
  const IS = Math.min(items.length <= 3 ? 170 : 120, slot - 30);
  const textX = iconic ? 90 + IS + 34 : 200;
  return (
    <>
      {iconic
        ? items.map((it, i) => (
            <Icon key={i} name={it.icon ?? "checklist"} x={90} y={y0 + i * slot + (slot - IS) / 2} size={IS} at={ts[i]} crossAt={style === "cross" ? ts[i] + 10 : undefined} />
          ))
        : null}
      <Canvas>
        {items.map((_, i) => {
          if (iconic) return null;
          const y = y0 + i * slot + (slot - 60) / 2;
          if (style === "number")
            return (
              <g key={i}>
                <SketchEllipse cx={130} cy={y + 30} rx={38} ry={36} at={ts[i]} dur={10} color={colors.blue} width={5} seed={i + 7} />
              </g>
            );
          return (
            <g key={i}>
              <SketchRect x={100} y={y} w={56} h={56} at={ts[i]} dur={8} width={4} seed={i * 5 + 2} />
              <Mark kind={style === "cross" ? "cross" : "tick"} x={style === "cross" ? 110 : 104} y={style === "cross" ? y + 10 : y - 6} size={style === "cross" ? 36 : 60} at={ts[i] + 8} />
            </g>
          );
        })}
      </Canvas>
      {items.map((it, i) => {
        const y = y0 + i * slot;
        return (
          <React.Fragment key={i}>
            {style === "number" && !iconic ? (
              <div style={{ position: "absolute", left: 92, top: y + (slot - 60) / 2 - 4, width: 76, textAlign: "center", fontFamily: fonts.hand, fontWeight: 700, fontSize: 46, color: colors.blue }}>
                <FadeIn at={ts[i] + 6}>{i + 1}</FadeIn>
              </div>
            ) : null}
            <div style={{ position: "absolute", left: textX, top: y, height: slot, width: 1000 - textX, display: "flex", alignItems: "center" }}>
              <WriteOn at={ts[i] + 4} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: size, lineHeight: 1.12, color: style === "cross" ? colors.red : colors.ink }}>
                {it.text}
              </WriteOn>
            </div>
            <Sfx at={ts[i] + 8} kind="tick" />
          </React.Fragment>
        );
      })}
    </>
  );
};

// takeaway: the one-line answer with the key phrase highlighted, up to 3 ticks (a check with tone "bad" gets a red cross,
// for the trade-off) and an optional call to action.
export const Takeaway: React.FC = () => {
  const { scene } = useScene();
  const s = scene as unknown as { line: string; key: string; checks?: unknown; cta?: string; recap?: { icon: string; label?: string; cue?: string; tone?: "bad" }[] };
  const cues = cuesOf(scene);
  const checks = asItems(s.checks);
  const recap = (s.recap ?? []).slice(0, 4);
  const c = useCuer(2 + checks.length + 1 + recap.length);
  const tLine = c.at(cues.line);
  const tKey = c.at(cues.key);
  const tChecks = checks.map((x) => c.at(x.cue, true));
  const tCta = c.at(cues.cta);
  const tRecap = recap.map((r, i) => (r.cue ? c.at(r.cue, true) : tKey + 10 + i * 8));
  // With a recap, its pictures sit under the line, and the checks and call to action move below them.
  const RS = recap.length === 4 ? 140 : 165;
  const rgap = recap.length > 1 ? (900 - recap.length * RS) / (recap.length - 1) : 0;
  const rx = (i: number) => (recap.length === 1 ? 458 : 90 + i * (RS + rgap));
  const RY = 380;
  const CY = recap.length ? 650 : 440;
  const CS = recap.length ? 82 : 95;
  const len = s.line.length + s.key.length;
  const size = len > 150 ? 46 : len > 110 ? 50 : 56;
  return (
    <>
      <div style={{ position: "absolute", left: 90, top: 10, width: 900 }}>
        <FadeIn at={tLine} style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: size, lineHeight: 1.32, letterSpacing: -0.6, color: colors.ink }}>
          {s.line} <Highlight at={tKey}>{s.key}</Highlight>
        </FadeIn>
      </div>
      <Canvas>
        {checks.map((_, i) => (
          <g key={i}>
            <SketchRect x={100} y={CY + i * CS} w={46} h={46} at={tChecks[i]} dur={8} width={4} seed={30 + i * 3} />
            {checks[i].tone === "bad" ? (
              <Mark kind="cross" x={108} y={CY + 8 + i * CS} size={30} at={tChecks[i] + 6} />
            ) : (
              <Mark kind="tick" x={102} y={CY - 12 + i * CS} size={52} at={tChecks[i] + 6} />
            )}
          </g>
        ))}
      </Canvas>
      {checks.map((x, i) => (
        <React.Fragment key={i}>
          <div style={{ position: "absolute", left: 175, top: CY - 8 + i * CS, width: s.cta ? 420 : 800 }}>
            <WriteOn at={tChecks[i] + 4} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 42, lineHeight: 1.1, color: x.tone === "bad" ? colors.red : colors.ink }}>
              {x.text}
            </WriteOn>
          </div>
          <Sfx at={tChecks[i] + 6} kind="tick" />
        </React.Fragment>
      ))}
      {/* recap: the reel's story in 2 to 4 pictures, joined by arrows */}
      {recap.map((r, i) => (
        <React.Fragment key={i}>
          <Icon name={r.icon} x={rx(i)} y={RY} size={RS} at={tRecap[i]} tone={r.tone === "bad" ? "red" : i === recap.length - 1 ? "blue" : "ink"} crossAt={r.tone === "bad" ? tRecap[i] + 10 : undefined} />
          {r.label ? (
            <div style={{ position: "absolute", left: rx(i) - 50, top: RY + RS + 6, width: RS + 100, textAlign: "center" }}>
              <WriteOn at={tRecap[i] + 6} style={{ fontFamily: fonts.hand, fontWeight: 700, fontSize: 36, lineHeight: 1.05, color: colors.dim }}>
                {r.label}
              </WriteOn>
            </div>
          ) : null}
        </React.Fragment>
      ))}
      <Canvas>
        {recap.slice(1).map((_, i) => (
          <SketchArrow key={i} x1={rx(i) + RS + 8} y1={RY + RS / 2} x2={rx(i + 1) - 8} y2={RY + RS / 2} bend={0.1} at={tRecap[i + 1] - 6} dur={8} seed={i + 40} color={colors.ink} width={5} head={18} />
        ))}
      </Canvas>
      {s.cta ? (
        <>
          <Sticky at={tCta} x={620} y={recap.length ? 640 : 470} w={380} rotate={4} size={40}>
            {s.cta}
          </Sticky>
          <Sfx at={tCta} kind="pop" />
        </>
      ) : null}
    </>
  );
};
