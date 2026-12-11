import React, { useMemo } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { colors, fonts } from "../theme";
import { Cuer, prog, useScene } from "../ui/anim";
import { Sfx } from "../ui/Board";
import { Sticky, WriteOn, fitSize } from "../ui/Marker";
import { Orb, Pulse, Slot, clamp01, easeInOut, lerp, qpt, sketchPillD, spawnTimes } from "../ui/Orbs";
import { Canvas, DrawPath, Mark, SketchEllipse, SketchRect } from "../ui/Sketch";
import { Icon } from "../ui/Icons";
import { DotText, dotTextWidth } from "../ui/DotText";

// Animated scenes: orbs move through a sketched system the whole time the scene is on screen.
// Everything is computed from the frame number, so renders are deterministic.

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
// bucket: a container of tokens. Requests roll along a track; each one takes a token.
// "spend" mode refills from a tap (token bucket, quotas). "borrow" mode returns each token
// after use (connection pools, thread pools, semaphores). A burst drains it and the
// next requests turn red and drop off.
// ---------------------------------------------------------------------------
type BucketScene = {
  label: string;
  capacity?: number;
  mode?: "spend" | "borrow";
  unit?: string;
  in?: string;
  out?: string;
  reject?: string;
  refill?: string;
};

const TRACK_Y = 615;
const TAKE_X = 540;
const T_IN = 26;
const T_OUT = 22;
const slotPos = (k: number) => ({ x: 540 + ((k % 4) - 1.5) * 78, y: 446 - Math.floor(k / 4) * 74 });

const simulateBucket = (dur: number, tStart: number, tBurst: number, cap: number, borrow: boolean) => {
  // Burst requests leave early so the first ones reach the bucket as the word is spoken.
  const spawns = spawnTimes(tStart, dur, 24, { at: tBurst - T_IN + 4, len: 66, every: 3 });
  const reqs = spawns.map((s) => ({ spawn: s.t, arrive: s.t + T_IN, ok: false, slot: -1 }));
  const drips: { at: number; slot: number }[] = []; // refill orb lands in `slot` at frame `at`
  const returns: { at: number; slot: number }[] = []; // borrowed token is back in `slot` at `at`
  const tokensAt = new Array<number>(dur + 1).fill(cap);
  let tokens = cap;
  const pendingReturns: number[] = [];
  let ri = 0;
  for (let f = 0; f <= dur; f++) {
    if (!borrow && f >= tStart + 12 && (f - tStart) % 15 === 0 && tokens < cap) {
      drips.push({ at: f, slot: tokens });
      tokens++;
    }
    if (borrow) {
      for (let k = pendingReturns.length - 1; k >= 0; k--) {
        if (pendingReturns[k] === f) {
          returns.push({ at: f, slot: tokens });
          tokens++;
          pendingReturns.splice(k, 1);
        }
      }
    }
    while (ri < reqs.length && reqs[ri].arrive === f) {
      const r = reqs[ri];
      if (tokens > 0) {
        tokens--;
        r.ok = true;
        r.slot = tokens;
        if (borrow) pendingReturns.push(f + T_OUT + 34);
      }
      ri++;
    }
    tokensAt[f] = tokens;
  }
  return { reqs, drips, returns, tokensAt };
};

export const Bucket: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const s = scene as unknown as BucketScene;
  const cues = cuesOf(scene);
  const c = useCuer(3);
  const tB = c.at(cues.bucket);
  const tS = Math.max(c.at(cues.start), tB + 16);
  const tBurst = cues.burst ? Math.max(c.at(cues.burst), tS + 24) : tS + 60;
  const cap = Math.max(3, Math.min(12, Math.round(s.capacity ?? 8)));
  const borrow = s.mode === "borrow";
  const dur = scene.durationInFrames;
  const sim = useMemo(() => simulateBucket(dur, tS, tBurst, cap, borrow), [dur, tS, tBurst, cap, borrow]);
  const f = Math.max(0, Math.min(dur, frame));

  // Which slots look filled right now: the count, minus tokens already flying out to a request.
  const count = sim.tokensAt[f];
  const leaving = new Set(sim.reqs.filter((r) => r.ok && frame >= r.arrive - 8 && frame < r.arrive).map((r) => r.slot));
  const landing = new Set([...sim.drips, ...sim.returns].filter((d) => frame < d.at && frame >= d.at - 14).map((d) => d.slot));
  const rejects = sim.reqs.filter((r) => !r.ok);
  const firstReject = rejects.length ? rejects[0].arrive : -1;
  const lastReject = rejects.filter((r) => r.arrive <= frame).pop();
  const shown = interpolate(frame, [tB, tB + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <>
      <Canvas>
        {/* tap */}
        {!borrow ? (
          <>
            <DrawPath d="M800 26 L552 26 Q 524 26 524 56 L524 92 M800 56 L572 56 Q 556 56 556 72 L556 92" at={tB} dur={12} width={5} />
            <DrawPath d="M660 26 L660 2 M630 2 L690 2" at={tB + 6} dur={6} width={6} />
          </>
        ) : null}
        {/* bucket */}
        <DrawPath d="M330 168 L384 488 L696 488 L750 168" at={tB} dur={14} width={6} />
        <DrawPath d="M318 168 Q 540 150 762 168" at={tB + 10} dur={8} width={5} />
        {/* spout and track */}
        <DrawPath d="M520 488 L520 568 M560 488 L560 568" at={tB + 12} dur={6} width={5} />
        <DrawPath d={sketchPillD(30, TRACK_Y - 38, 810, 76, 7)} at={tB + 8} dur={16} width={5} color={colors.ink} />
        <SketchRect x={860} y={TRACK_Y - 52} w={170} h={104} at={tB + 14} dur={10} seed={31} color={colors.blue} width={6} />

        {/* slots and tokens */}
        {Array.from({ length: cap }).map((_, k) => {
          const p = slotPos(k);
          const filled = k < count && !leaving.has(k) && !landing.has(k);
          const pop = prog(frame, tB + 8 + k * 2, 8);
          return (
            <g key={k}>
              <Slot x={p.x} y={p.y} r={28} opacity={shown} />
              {filled ? <Orb x={p.x} y={p.y} r={28} tone="blue" scale={frame < tS ? pop : 1} /> : null}
            </g>
          );
        })}

        {/* refill drips from the tap, or borrowed tokens coming home */}
        {sim.drips.map((d, i) => {
          const t = (frame - (d.at - 14)) / 14;
          if (t < 0 || t >= 1) return null;
          const p = slotPos(d.slot);
          return <Orb key={`d${i}`} x={lerp(540, p.x, t)} y={lerp(92, p.y, easeInOut(t))} r={20 + 8 * t} tone="blue" />;
        })}
        {sim.returns.map((d, i) => {
          const t = (frame - (d.at - 14)) / 14;
          if (t < 0 || t >= 1) return null;
          const p = slotPos(d.slot);
          const q = qpt(940, TRACK_Y - 60, 860, 120, p.x, p.y, easeInOut(t));
          return <Orb key={`r${i}`} x={q.x} y={q.y} r={24} tone="blue" />;
        })}

        {/* requests */}
        {sim.reqs.map((r, i) => {
          if (frame < r.spawn) return null;
          if (frame < r.arrive) {
            const t = (frame - r.spawn) / T_IN;
            const tokenT = clamp01((frame - (r.arrive - 8)) / 8);
            const p = r.ok ? slotPos(r.slot) : null;
            return (
              <g key={i}>
                <Orb x={lerp(70, TAKE_X, t)} y={TRACK_Y} r={22} tone="empty" scale={clamp01(t * 5)} />
                {p && tokenT > 0 ? <Orb x={lerp(p.x, TAKE_X, tokenT)} y={lerp(p.y, TRACK_Y, easeInOut(tokenT))} r={lerp(28, 22, tokenT)} tone="blue" /> : null}
              </g>
            );
          }
          if (r.ok) {
            const t = (frame - r.arrive) / T_OUT;
            if (t >= 1.15) return null;
            return <Orb key={i} x={lerp(TAKE_X, 945, t)} y={TRACK_Y} r={22} tone="blue" opacity={t > 0.9 ? 1 - (t - 0.9) * 4 : 1} />;
          }
          const t = (frame - r.arrive) / 20;
          if (t >= 1) return null;
          return (
            <g key={i}>
              <Orb x={TAKE_X + t * 70} y={TRACK_Y + t * t * 150} r={22} tone="red" opacity={1 - t * t} />
            </g>
          );
        })}
        {lastReject && frame - lastReject.arrive < 16 ? <Pulse x={TAKE_X} y={TRACK_Y} r={34} p={(frame - lastReject.arrive) / 16} color={colors.red} /> : null}
        {firstReject >= 0 ? <Mark kind="cross" x={TAKE_X - 26} y={TRACK_Y + 92} size={52} at={firstReject} /> : null}
      </Canvas>

      {/* labels */}
      <div style={{ position: "absolute", left: 60, top: 190, width: 250 }}>
        <WriteOn at={tB + 4} style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: fitSize(s.label, 500, 46, 34, 0.56, 2), lineHeight: 1.02, color: colors.ink, letterSpacing: -1 }}>
          {s.label}
        </WriteOn>
      </div>
      <div style={{ position: "absolute", left: 60, top: 300, width: 250, opacity: shown }}>
        <div style={{ fontFamily: fonts.dot, fontWeight: 700, fontSize: 96, lineHeight: 1, color: count === 0 && frame > tS ? colors.red : colors.ink, letterSpacing: 0 }}>
          {count}
          <span style={{ fontSize: 44, color: colors.dim, letterSpacing: -1 }}> / {cap}</span>
        </div>
        <div style={hand(34, colors.dim, 400)}>{s.unit ?? "tokens"}</div>
      </div>
      {s.refill ? (
        <div style={{ position: "absolute", left: borrow ? 760 : 590, top: borrow ? 40 : 92, width: borrow ? 290 : 440 }}>
          <WriteOn at={borrow ? tS : tS + 8} style={hand(34, colors.blue)}>
            {s.refill}
          </WriteOn>
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 40, top: TRACK_Y - 100, width: 300 }}>
        <WriteOn at={tS} style={hand(38, colors.ink)}>
          {s.in ?? "requests"}
        </WriteOn>
      </div>
      <div style={{ position: "absolute", left: 860, top: TRACK_Y - 52, width: 170, height: 104, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <WriteOn at={tB + 20} style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fitSize(s.out ?? "API", 150, 40, 26, 0.58), color: colors.blue }}>
          {s.out ?? "API"}
        </WriteOn>
      </div>
      {firstReject >= 0 ? (
        <div style={{ position: "absolute", left: 620, top: TRACK_Y + 88, width: 420 }}>
          <WriteOn at={firstReject + 4} style={hand(44, colors.red)}>
            {s.reject ?? "rejected"}
          </WriteOn>
        </div>
      ) : null}
      <Sfx at={tB} kind="pop" volume={0.25} />
      {tBurst > 0 ? <Sfx at={tBurst} kind="whoosh" volume={0.18} /> : null}
      {rejects.slice(0, 3).map((r, i) => (
        <Sfx key={i} at={r.arrive} kind="tick" volume={0.22} />
      ))}
    </>
  );
};

// ---------------------------------------------------------------------------
// traffic: orbs stream from a source, through a middle box, to 1 to 3 targets.
// "balance" spreads them across the targets (load balancers, sharding, partitions).
// "filter" lets some through and drops others in red (firewalls, rate limiters, validation).
// "queue" lines them up inside the middle and a consumer drains them (message queues, buffers).
// ---------------------------------------------------------------------------
type TNode = { label: string; cue?: string; icon?: string };
type TrafficScene = { mode?: "balance" | "filter" | "queue" | "fanout"; source: TNode; middle: TNode; targets: TNode[]; reject?: string; downAs?: "cross" | "cut"; takeover?: number };

const T_A = 22;
const T_B = 24;
const QX0 = 150;
const QW = 780;
const qSlotX = (i: number) => QX0 + QW - 60 - Math.min(i, 8) * 78;

export const Traffic: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const s = scene as unknown as TrafficScene;
  const mode = s.mode ?? "balance";
  const cues = cuesOf(scene);
  const targets = (s.targets ?? []).slice(0, mode === "filter" ? 1 : 3);
  const m = Math.max(1, targets.length);
  const c = useCuer(3 + m + 4);
  const tSrc = c.at(s.source?.cue);
  const tMid = c.at(s.middle?.cue);
  const tT = targets.map((t) => c.at(t.cue));
  const tBuilt = Math.max(tSrc, tMid, ...tT) + 8;
  const tStart = cues.start ? Math.max(c.at(cues.start), tMid + 10) : Math.max(tMid + 10, Math.min(tBuilt, tMid + 40));
  const tBurst = cues.burst ? Math.max(c.at(cues.burst), tStart + 20) : -1;
  const dur = scene.durationInFrames;
  const queue = mode === "queue";
  // Between the `down` and `up` cues the first target is down: it gets a red cross and no orbs. In balance
  // and fanout mode the others take its share; in queue mode with one target the line grows until it is back.
  const tDown = mode !== "filter" && cues.down ? c.at(cues.down, true) : -1;
  const tUp = tDown >= 0 && cues.up ? Math.max(c.at(cues.up, true), tDown + 20) : tDown >= 0 ? dur + 999 : -1;
  const isDown = (f: number) => tDown >= 0 && f >= tDown && f < tUp;
  const cutLink = s.downAs === "cut";

  // Three targets span x 100 to 960: inside the side margins and clear of Instagram's buttons on the right.
  const tw = m === 1 ? 380 : m === 2 ? 320 : 250;
  const tx = (i: number) => (m === 1 ? 540 : m === 2 ? [300, 780][i] : [225, 530, 835][i]);
  const TY = 640;
  const srcY = 78;
  const midY = 335;
  const A = queue ? { x1: 540, y1: 138, cx: 200, cy: 150, x2: QX0 + 30, y2: midY - 30 } : { x1: 540, y1: 138, cx: 560, cy: 200, x2: 540, y2: midY - 62 };
  const B = (i: number) =>
    queue ? { x1: QX0 + QW - 30, y1: midY + 30, cx: tx(i) + 120, cy: 480, x2: tx(i), y2: TY - 58 } : { x1: 540, y1: midY + 62, cx: tx(i), cy: 430, x2: tx(i), y2: TY - 58 };
  const REJ = { x1: 750, y1: midY, cx: 890, cy: midY - 10, x2: 900, y2: 520 };

  const sim = useMemo(() => {
    // A consumer going down with no burst cue: orders keep coming faster, so the line visibly grows.
    const tSpike = tBurst > 0 ? tBurst : queue && tDown >= 0 ? tDown : -1;
    const sp = spawnTimes(tStart, dur, 15, tSpike > 0 ? { at: tSpike - T_A + 4, len: 63, every: 7 } : undefined);
    let burstIdx = 0;
    const orbs = sp.map((x, k) => {
      let drop = false;
      if (mode === "filter") {
        if (tBurst > 0) drop = x.inBurst && burstIdx++ % 3 !== 0;
        else drop = k % 3 === 2;
      }
      // Orbs only head for targets that are already on the board.
      const ready = tT.map((t, i) => (t <= x.t + T_A && !(i === 0 && isDown(x.t + T_A)) ? i : -1)).filter((i) => i >= 0);
      // With its only target down, a request has nowhere to go and fails in red.
      if (!queue && !ready.length && isDown(x.t + T_A)) drop = true;
      let target = ready.length ? ready[k % ready.length] : 0;
      // takeover: while the first target is down, only this one neighbour gets its share (a plain hash
      // ring), instead of the share spreading over every other target.
      if (s.takeover !== undefined && isDown(x.t + T_A)) {
        const all = tT.map((t, i) => (t <= x.t + T_A ? i : -1)).filter((i) => i >= 0);
        const base = all.length ? all[k % all.length] : 0;
        target = base === 0 ? Math.min(Math.max(1, s.takeover), m - 1) : base;
      }
      // Fan-out: every target already on the board gets its own copy of the orb.
      return { spawn: x.t, mid: x.t + T_A, target, fan: ready.length ? ready : [0], drop, serve: -1, enterIdx: 0 };
    });
    if (queue) {
      // FIFO: the consumer takes the front orb every 22 frames (orders arrive every 15, so the line grows);
      // more than 9 waiting overflow in red when the queue has a `reject` label.
      const waiting: number[] = [];
      let next = -1;
      let oi = 0;
      let served = 0;
      for (let f = 0; f <= dur + 200; f++) {
        if (waiting.length && f >= next && !(isDown(f) && m === 1)) {
          orbs[waiting.shift()!].serve = f;
          // Back up after a crash, the consumer works through the backlog fast, then keeps pace with new orders.
          next = f + (tUp >= 0 && f >= tUp ? (waiting.length > 1 ? 5 : 12) : 22);
        }
        while (oi < orbs.length && orbs[oi].mid === f) {
          // A bounded queue (one with a `reject` label) overflows in red; otherwise the line just grows.
          if (waiting.length >= 9 && s.reject) orbs[oi].drop = true;
          else {
            if (!waiting.length && f >= next) next = f + 12;
            waiting.push(oi);
          }
          oi++;
        }
      }
      // Orbs still waiting when the scene ends (a consumer that stays down) stay in line.
      waiting.forEach((i) => (orbs[i].serve = 1e9));
      orbs.forEach((o) => {
        if (o.serve >= 0) {
          const ready = tT.map((t, i) => (t <= o.serve && !(i === 0 && isDown(o.serve)) ? i : -1)).filter((i) => i >= 0);
          o.target = ready.length ? ready[served++ % ready.length] : 0;
        }
      });
    }
    return orbs;
  }, [tStart, tBurst, tDown, tUp, dur, mode, queue, s.reject, tT.join(",")]);

  // Position of a queued orb: its place in line at frame f (number of orbs ahead still waiting).
  const lineIdx = (k: number, f: number) => sim.slice(0, k).filter((o) => o.serve >= 0 && o.mid <= f && o.serve > f).length;
  const firstDrop = sim.find((o) => o.drop);
  const fanout = mode === "fanout";
  const arrivals = targets.map((_, i) =>
    sim.filter((o) => !o.drop && (fanout ? o.fan.includes(i) : o.target === i)).map((o) => (queue ? o.serve : o.mid) + T_B),
  );

  return (
    <>
      <Canvas>
        <SketchEllipse cx={540} cy={srcY} rx={190} ry={56} at={tSrc} dur={12} seed={5} />
        {queue ? (
          <DrawPath d={sketchPillD(QX0, midY - 46, QW, 92, 9)} at={tMid} dur={14} width={6} color={colors.blue} />
        ) : (
          <SketchRect x={330} y={midY - 55} w={420} h={110} at={tMid} dur={12} seed={17} color={colors.blue} width={6} />
        )}
        {targets.map((_, i) => (
          <SketchRect key={i} x={tx(i) - tw / 2} y={TY - 48} w={tw} h={100} at={tT[i]} dur={12} seed={23 + i * 7} />
        ))}
        <DrawPath d={`M${A.x1} ${A.y1} Q ${A.cx} ${A.cy} ${A.x2} ${A.y2}`} at={tMid - 4} dur={10} width={5} color={colors.dim} dash />
        {targets.map((_, i) => {
          const b = B(i);
          return <DrawPath key={i} d={`M${b.x1} ${b.y1} Q ${b.cx} ${b.cy} ${b.x2} ${b.y2}`} at={tT[i] - 4} dur={10} width={5} color={colors.dim} dash />;
        })}
        {mode === "filter" && firstDrop ? (
          <DrawPath d={`M${REJ.x1} ${REJ.y1} Q ${REJ.cx} ${REJ.cy} ${REJ.x2} ${REJ.y2}`} at={firstDrop.mid - 6} dur={8} width={5} color={colors.red} dash />
        ) : null}
        {queue
          ? Array.from({ length: 9 }).map((_, i) => <Slot key={i} x={qSlotX(i)} y={midY} r={26} opacity={prog(frame, tMid + 8 + i, 6) * 0.9} />)
          : null}

        {/* a target that is down gets a red cross on its top-right corner until it comes back */}
        {tDown >= 0 && frame < tUp && !cutLink ? <Mark kind="cross" x={tx(0) + tw / 2 - 30} y={TY - 74} size={48} at={tDown} /> : null}
        {/* downAs "cut": the box is fine but the line to it breaks (a network partition, a cut cable). */}
        {tDown >= 0 && frame < tUp && cutLink
          ? (() => {
              const b = B(0);
              const q = qpt(b.x1, b.y1, b.cx, b.cy, b.x2, b.y2, 0.5);
              return (
                <>
                  <DrawPath d={`M${b.x1} ${b.y1} Q ${b.cx} ${b.cy} ${b.x2} ${b.y2}`} at={tDown} dur={8} width={6} color={colors.red} dash />
                  <rect x={q.x - 30} y={q.y - 30} width={60} height={60} fill={colors.board} opacity={prog(frame, tDown + 4, 4)} />
                  <DrawPath d={`M${q.x - 34} ${q.y - 26} L${q.x - 8} ${q.y - 4} L${q.x - 22} ${q.y + 4} L${q.x + 4} ${q.y + 28}`} at={tDown + 4} dur={6} width={7} color={colors.red} />
                  <DrawPath d={`M${q.x + 8} ${q.y - 28} L${q.x + 30} ${q.y - 6} L${q.x + 16} ${q.y + 2} L${q.x + 38} ${q.y + 24}`} at={tDown + 6} dur={6} width={7} color={colors.red} />
                </>
              );
            })()
          : null}

        {/* target pulses */}
        {arrivals.map((list, i) =>
          list.map((a, j) => {
            if (frame < a || frame >= a + 14) return null;
            const p = (frame - a) / 14;
            const g = 8 + p * 14;
            return <rect key={`${i}-${j}`} x={tx(i) - tw / 2 - g} y={TY - 48 - g} width={tw + 2 * g} height={100 + 2 * g} rx={10} fill="none" stroke={colors.blue} strokeWidth={5 * (1 - p)} opacity={1 - p} />;
          }),
        )}

        {sim.map((o, k) => {
          if (frame < o.spawn) return null;
          // leg 1: source to middle
          if (frame < o.mid) {
            const t = easeInOut((frame - o.spawn) / T_A);
            const q = qpt(A.x1, A.y1, A.cx, A.cy, A.x2, A.y2, t);
            return <Orb key={k} x={q.x} y={q.y} r={20} tone="blue" scale={clamp01((frame - o.spawn) / 5)} />;
          }
          if (o.drop) {
            const t = (frame - o.mid) / 22;
            if (t >= 1) return null;
            if (queue) return <Orb key={k} x={QX0 + 20 - t * 60} y={midY + t * t * 160} r={20} tone="red" opacity={1 - t * t} />;
            const q = qpt(REJ.x1, REJ.y1, REJ.cx, REJ.cy, REJ.x2, REJ.y2, t);
            return <Orb key={k} x={q.x} y={q.y} r={20} tone="red" opacity={1 - t * t} />;
          }
          let leave = o.mid;
          if (queue) {
            if (frame < o.serve) {
              // Average the slot over the last 6 frames so orbs glide forward when the front one leaves.
              let sum = 0;
              for (let d = 0; d < 6; d++) sum += qSlotX(lineIdx(k, Math.max(o.mid, frame - d)));
              const x = sum / 6;
              const enterT = clamp01((frame - o.mid) / 10);
              return <Orb key={k} x={lerp(QX0 + 30, x, easeInOut(enterT))} y={midY} r={22} tone="blue" />;
            }
            leave = o.serve;
          }
          const t = (frame - leave) / T_B;
          if (t >= 1) return null;
          if (fanout) {
            return (
              <React.Fragment key={k}>
                {o.fan.map((ti) => {
                  const b = B(ti);
                  const q = qpt(b.x1, b.y1, b.cx, b.cy, b.x2, b.y2, easeInOut(t));
                  return <Orb key={ti} x={q.x} y={q.y} r={20} tone="blue" opacity={t > 0.85 ? 1 - (t - 0.85) * 6 : 1} />;
                })}
              </React.Fragment>
            );
          }
          const b = B(o.target);
          const start = queue ? { x: qSlotX(0), y: midY } : null;
          const q = qpt(start ? start.x : b.x1, start ? start.y : b.y1, b.cx, b.cy, b.x2, b.y2, easeInOut(t));
          return <Orb key={k} x={q.x} y={q.y} r={20} tone="blue" opacity={t > 0.85 ? 1 - (t - 0.85) * 6 : 1} />;
        })}
      </Canvas>

      {/* icons: the source sits left of its ellipse; the middle and targets show theirs inside the box */}
      {s.source?.icon ? <Icon name={s.source.icon} x={206} y={srcY - 68} size={136} at={tSrc} /> : null}
      {s.middle?.icon && !queue ? <Icon name={s.middle.icon} x={346} y={midY - 46} size={92} at={tMid + 2} tone="blue" /> : null}
      {targets.map((t, i) =>
        t.icon ? (
          <Icon key={`ti${i}`} name={t.icon} x={tx(i) - tw / 2 + 12} y={TY - 40} size={m === 3 ? 70 : 80} at={tT[i] + 2} tone={i === 0 && !cutLink && tDown >= 0 && frame >= tDown && frame < tUp ? "red" : "ink"} />
        ) : null,
      )}
      <div style={{ position: "absolute", left: 340, top: srcY - 32, width: 400, textAlign: "center" }}>
        <WriteOn at={tSrc + 6} style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fitSize(s.source?.label ?? "", 360, 42, 30, 0.56), color: colors.ink }}>
          {s.source?.label}
        </WriteOn>
      </div>
      <div
        style={{
          position: "absolute",
          left: queue ? QX0 + QW - 400 : s.middle?.icon ? 440 : 330,
          top: queue ? midY - 106 : midY - 30,
          width: queue ? 400 : s.middle?.icon ? 300 : 420,
          textAlign: queue ? "right" : "center",
        }}
      >
        <WriteOn
          at={tMid + 6}
          style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: fitSize(s.middle?.label ?? "", !queue && s.middle?.icon ? 290 : 380, 46, 28, 0.56), color: colors.blue, letterSpacing: -0.8 }}
        >
          {s.middle?.label}
        </WriteOn>
      </div>
      {targets.map((t, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: tx(i) - tw / 2 + (t.icon ? (m === 3 ? 84 : 98) : 0),
            top: TY - 48,
            width: tw - (t.icon ? (m === 3 ? 90 : 104) : 0),
            height: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: t.icon ? "flex-start" : "center",
          }}
        >
          <WriteOn at={tT[i] + 6} style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fitSize(t.label, tw - (t.icon ? (m === 3 ? 100 : 120) : 40), 40, 24, 0.56), color: colors.ink, lineHeight: 1.05 }}>
            {t.label}
          </WriteOn>
        </div>
      ))}
      {firstDrop && s.reject ? (
        <div style={{ position: "absolute", left: queue ? 60 : 770, top: queue ? midY + 90 : 545, width: queue ? 400 : 260, textAlign: queue ? "left" : "center" }}>
          <WriteOn at={firstDrop.mid + 6} style={hand(36, colors.red)}>
            {s.reject}
          </WriteOn>
        </div>
      ) : null}
      <Sfx at={tSrc} kind="tick" volume={0.18} />
      <Sfx at={tMid} kind="pop" volume={0.22} />
      {tT.map((t, i) => (
        <Sfx key={i} at={t} kind="tick" volume={0.18} />
      ))}
      {tBurst > 0 ? <Sfx at={tBurst} kind="whoosh" volume={0.18} /> : null}
    </>
  );
};

// ---------------------------------------------------------------------------
// meter: a number counts up while a bar fills, crossing a red limit line if there is one.
// Use for "it grows past the limit": requests per minute, memory, latency, cost.
// ---------------------------------------------------------------------------
type MeterScene = { label: string; from?: number; to: number; unit?: string; limit?: number; limitLabel?: string; note?: string; icon?: string };

const fmt = (v: number, decimals: number) =>
  decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString("en-US");

export const Meter: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const s = scene as unknown as MeterScene;
  const cues = cuesOf(scene);
  const c = useCuer(3);
  const tStart = c.at(cues.start);
  const tLimit = s.limit !== undefined ? c.at(cues.limit) : -1;
  const tNote = c.at(cues.note);
  const from = s.from ?? 0;
  const to = s.to;
  // Count with as many decimals as any of the numbers has, so 0.4 to 2.5 never shows "1" or "2".
  const decimals = Math.max(...[to, from, s.limit ?? 0].map((x) => (String(x).split(".")[1] ?? "").length));
  // With a limit, leave room past it; without one the bar ends full.
  const max = (s.limit !== undefined ? Math.max(to, s.limit, from) * 1.12 : Math.max(to, from)) || 1;
  const runEnd = Math.max(tStart + 30, Math.min(tStart + 75, (scene.audioFrames || scene.durationInFrames) * 0.8));
  const p = interpolate(frame, [tStart, runEnd], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 2.2) });
  const v = from + (to - from) * p;
  // Red only once the limit line is on the board (it draws in 8 frames), so the cause shows before the effect.
  const over = s.limit !== undefined && v > s.limit && frame >= tLimit + 8;
  const X0 = 90;
  const W = 900;
  const BY = 330;
  const BH = 96;
  const xOf = (val: number) => X0 + (val / max) * W;
  const fillW = Math.max(0, xOf(v) - X0);
  const limX = s.limit !== undefined ? xOf(s.limit) : 0;
  const text = `${fmt(v, decimals)}${s.unit ?? ""}`;
  const shown = prog(frame, tStart - 6, 8);
  const ticks = Array.from({ length: 8 }).map((_, i) => tStart + Math.round(((runEnd - tStart) * i) / 8));

  return (
    <>
      <div style={{ position: "absolute", left: 0, width: 1080, top: 10, display: "flex", justifyContent: "center", opacity: shown }}>
        <DotText text={text} size={Math.round(Math.max(110, Math.min(165, 880 / Math.max(0.01, dotTextWidth(text, 100) / 100))))} at={tStart - 6} tone={over ? "dim" : "ink"} />
      </div>
      <div style={{ position: "absolute", left: 90, width: 900, top: 238, textAlign: "center" }}>
        <WriteOn at={tStart} style={hand(46, colors.ink)}>
          {s.label}
        </WriteOn>
      </div>
      <Canvas>
        {fillW > 0 ? (
          <>
            <rect x={X0} y={BY + 8} width={over ? limX - X0 : fillW} height={BH - 16} fill={colors.blue} opacity={0.9} rx={10} />
            {over ? <rect x={limX} y={BY + 8} width={fillW - (limX - X0)} height={BH - 16} fill={colors.red} opacity={0.9} rx={10} /> : null}
          </>
        ) : null}
        <SketchRect x={X0} y={BY} w={W} h={BH} at={tStart - 8} dur={10} seed={41} />
        {s.limit !== undefined ? (
          <>
            <DrawPath d={`M${limX} ${BY - 50} L${limX + 2} ${BY + BH + 30}`} at={tLimit} dur={8} width={6} color={colors.red} />
            <Pulse x={limX} y={BY + BH / 2} r={60} p={(frame - tLimit) / 16} color={colors.red} />
          </>
        ) : null}
      </Canvas>
      {s.limit !== undefined ? (
        <div style={{ position: "absolute", left: limX - 200, width: 400, top: BY + BH + 36, textAlign: "center" }}>
          <WriteOn at={tLimit + 4} style={hand(40, colors.red)}>
            {s.limitLabel ?? `limit ${s.limit}`}
          </WriteOn>
        </div>
      ) : null}
      {s.note ? (
        <>
          <Sticky at={tNote} x={s.icon ? 300 : 240} y={590} w={s.icon ? 620 : 600} rotate={-2} size={fitSize(s.note, 1250, 46, 36, 0.5)}>
            {s.note}
          </Sticky>
          <Sfx at={tNote} kind="pop" />
        </>
      ) : null}
      {/* The thing being measured; it turns red once the count passes the limit. */}
      {s.icon ? <Icon name={s.icon} x={s.note ? 70 : 430} y={s.note ? 555 : 545} size={215} at={tStart} tone={over ? "red" : "ink"} /> : null}
      {ticks.map((t, i) => (
        <Sfx key={i} at={t} kind="tick" volume={0.12} />
      ))}
    </>
  );
};

// ---------------------------------------------------------------------------
// array: a row of cells that an algorithm walks through. Each step moves the active range
// (cells outside it go grey) and points at one or two cells, on its cue. Use for binary search,
// two pointers, sliding windows, scanning: anything where the idea is "which cells we still look at".
// ---------------------------------------------------------------------------
type ArrayStep = { from?: number; to?: number; mark?: number | number[]; markLabel?: string; tone?: "found" | "miss"; say?: string; cue?: string };
type ArrayScene = { label?: string; icon?: string; values: (string | number)[]; steps: ArrayStep[]; note?: string; reveal?: boolean };

export const ArrayScan: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const s = scene as unknown as ArrayScene;
  const cues = cuesOf(scene);
  const steps = s.steps ?? [];
  const c = useCuer(2 + steps.length);
  const tArr = c.at(cues.array);
  const tS = steps.map((st) => c.at(st.cue));
  // An uncued note waits until a moment after the last step, so it never lands before the walk ends.
  const tNote = cues.note ? c.at(cues.note) : Math.max(c.at(undefined), (tS[tS.length - 1] ?? 0) + 24);
  const vals = (s.values ?? []).map(String);
  const n = Math.max(1, vals.length);
  const cw = Math.min(124, Math.floor(920 / n));
  const X0 = (1080 - cw * n) / 2;
  const CY = s.label ? 230 : 150;
  const CH = Math.round(Math.min(150, cw * 1.3));
  const cx = (i: number) => X0 + cw * i + cw / 2;

  // The active range, eased from one step's range to the next over 14 frames.
  let lo = 0;
  let hi = n - 1;
  let cur = -1;
  steps.forEach((st, i) => {
    if (frame < tS[i]) return;
    const p = easeInOut(clamp01((frame - tS[i]) / 14));
    lo = lerp(lo, st.from ?? lo, p);
    hi = lerp(hi, st.to ?? hi, p);
    cur = i;
  });
  const step = cur >= 0 ? steps[cur] : undefined;
  const marks = step?.mark === undefined ? [] : Array.isArray(step.mark) ? step.mark : [step.mark];
  // Where each pointer sits: it slides from the previous step's position.
  const prevMarks = cur > 0 && steps[cur - 1].mark !== undefined ? ([] as number[]).concat(steps[cur - 1].mark as number) : [];
  const slide = cur >= 0 ? easeInOut(clamp01((frame - tS[cur]) / 12)) : 0;
  const found = step?.tone === "found";
  const shown = prog(frame, tArr, 10);
  const BY = CY + CH + 26; // top of the pointer arrows
  // One text size for the whole row, set by the longest value, so "is" and "best" match.
  const longest = vals.reduce((a, v) => (v.length > a.length ? v : a), "");
  const vSize = fitSize(longest, cw - 16, Math.min(72, cw * 0.62), 22, 0.6);
  // reveal: a cell's value stays hidden (an empty box) until a step points at it or past it.
  const reached = (i: number) => {
    if (!s.reveal) return -1;
    for (let k = 0; k < steps.length; k++) {
      const ms = steps[k].mark === undefined ? [] : ([] as number[]).concat(steps[k].mark as number);
      if (ms.some((m) => m >= i)) return tS[k];
    }
    return 1e7;
  };

  return (
    <>
      {s.label ? (
        <div style={{ position: "absolute", left: 90, width: 900, top: 30, display: "flex", justifyContent: "center", alignItems: "center", gap: 24 }}>
          {s.icon ? <div style={{ position: "relative", width: 110, height: 110 }}><Icon name={s.icon} x={0} y={0} size={110} at={tArr} tone="blue" /></div> : null}
          <WriteOn at={tArr} style={hand(60, colors.ink)}>
            {s.label}
          </WriteOn>
        </div>
      ) : null}
      <Canvas>
        {vals.map((_, i) => {
          const out = i < lo - 0.5 || i > hi + 0.5;
          const isFound = found && marks.includes(i) && frame >= tS[cur] + 6;
          return (
            <g key={i} opacity={shown}>
              <rect x={X0 + cw * i + 4} y={CY + 4} width={cw - 8} height={CH - 8} rx={10} fill={isFound ? colors.blue : out ? colors.grid : colors.card} opacity={out ? 0.7 : 1} />
              <SketchRect x={X0 + cw * i} y={CY} w={cw} h={CH} at={tArr + i * 2} dur={8} seed={60 + i} color={out ? colors.dim : colors.ink} width={out ? 3 : 5} />
            </g>
          );
        })}
        {/* The bracket over the cells still in play. */}
        {cur >= 0 ? (
          <path d={`M${X0 + cw * lo + 6} ${CY - 14} L${X0 + cw * lo + 6} ${CY - 34} L${X0 + cw * (hi + 1) - 6} ${CY - 34} L${X0 + cw * (hi + 1) - 6} ${CY - 14}`} fill="none" stroke={colors.blue} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" opacity={prog(frame, tS[0], 8)} />
        ) : null}
        {marks.map((m, j) => {
          const from = prevMarks[j] ?? prevMarks[0] ?? m;
          const x = lerp(cx(from), cx(m), slide);
          const col = step?.tone === "miss" ? colors.red : colors.blue;
          return (
            <g key={j} opacity={prog(frame, tS[cur], 6)}>
              <path d={`M${x} ${BY + 70} L${x} ${BY + 4} M${x - 22} ${BY + 28} L${x} ${BY + 4} L${x + 22} ${BY + 28}`} fill="none" stroke={col} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          );
        })}
        {found ? marks.map((m, j) => <Pulse key={j} x={cx(m)} y={CY + CH / 2} r={cw * 0.7} p={(frame - tS[cur] - 6) / 18} />) : null}
        {step?.tone === "miss" ? marks.map((m, j) => <Mark key={`${cur}-${j}`} kind="cross" x={cx(m) - cw * 0.3} y={CY + CH * 0.2} size={cw * 0.6} at={tS[cur] + 6} color={colors.red} />) : null}
      </Canvas>
      {vals.map((v, i) => {
        const out = i < lo - 0.5 || i > hi + 0.5;
        const isFound = found && marks.includes(i) && frame >= tS[cur] + 6;
        return (
          <div key={i} style={{ position: "absolute", left: X0 + cw * i, width: cw, top: CY, height: CH, display: "flex", alignItems: "center", justifyContent: "center", opacity: s.reveal ? prog(frame, reached(i), 6) : prog(frame, tArr + i * 2 + 4, 6) }}>
            <div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: vSize, color: isFound ? colors.card : out ? colors.dim : colors.ink, opacity: out ? 0.55 : 1 }}>{v}</div>
          </div>
        );
      })}
      {marks.map((m, j) => {
        const from = prevMarks[j] ?? prevMarks[0] ?? m;
        const x = lerp(cx(from), cx(m), slide);
        const label = step?.markLabel ?? "";
        return label ? (
          <div key={j} style={{ position: "absolute", left: x - 120, width: 240, top: BY + 74, textAlign: "center", opacity: prog(frame, tS[cur], 6) }}>
            <div style={hand(44, step?.tone === "miss" ? colors.red : colors.blue)}>{marks.length > 1 ? label.split("/")[j] ?? label : label}</div>
          </div>
        ) : null;
      })}
      {/* What this step found out, one line under the row; it changes with each step. */}
      {steps.map((st, i) =>
        st.say && i === cur ? (
          <div key={i} style={{ position: "absolute", left: 90, width: 900, top: BY + 150, textAlign: "center" }}>
            <WriteOn at={tS[i] + 4} style={hand(fitSize(st.say, 900, 54, 38, 0.5), st.tone === "found" ? colors.blue : st.tone === "miss" ? colors.red : colors.ink)}>
              {st.say}
            </WriteOn>
          </div>
        ) : null,
      )}
      {s.note ? (
        <>
          <Sticky at={tNote} x={240} y={Math.max(BY + 260, 640)} w={600} rotate={-2} size={fitSize(s.note, 1250, 46, 36, 0.5)}>
            {s.note}
          </Sticky>
          <Sfx at={tNote} kind="pop" />
        </>
      ) : null}
      <Sfx at={tArr} kind="tick" volume={0.18} />
      {steps.map((st, i) => (
        <Sfx key={i} at={tS[i]} kind={st.tone === "found" ? "pop" : "tick"} volume={st.tone === "found" ? 0.3 : 0.18} />
      ))}
    </>
  );
};
