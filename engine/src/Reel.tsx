import { ArrayScan, Bucket, Meter, Traffic } from "./scenes/motion";
import { Analogy, Screen, Uses } from "./scenes/examples";
import { Bars, Ring } from "./scenes/shapes";
import React from "react";
import { AbsoluteFill, interpolate, Sequence, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import type { Timeline } from "./types";
import { SceneCtx } from "./ui/anim";
import { SceneFrame, Sfx } from "./ui/Board";
import { Captions } from "./ui/Captions";
import { Code, Compare, Cluster, Cycle, Flow } from "./scenes/diagrams";
import { Define, Hook, List, Stat, Takeaway } from "./scenes/basic";

export const SCENES: Record<string, React.FC> = {
  hook: Hook,
  define: Define,
  stat: Stat,
  list: List,
  takeaway: Takeaway,
  flow: Flow,
  cluster: Cluster,
  cycle: Cycle,
  compare: Compare,
  code: Code,
  bucket: Bucket,
  traffic: Traffic,
  meter: Meter,
  screen: Screen,
  analogy: Analogy,
  uses: Uses,
  array: ArrayScan,
  ring: Ring,
  bars: Bars,
};

// Full reel: scenes slide across the board like a camera panning to the next
// sketch, each scene carries its own narration, captions sit on top.
export const Reel: React.FC<Timeline> = (t) => {
  const { fps } = useVideoConfig();
  const starts: number[] = [];
  t.scenes.reduce((acc, s) => {
    starts.push(acc);
    return acc + s.durationInFrames - t.transition;
  }, 0);

  return (
    <AbsoluteFill style={{ background: "#F3F5F7" }}>
      <TransitionSeries>
        {t.scenes.map((scene, i) => {
          const Comp = SCENES[scene.type] ?? (() => null);
          return (
            <React.Fragment key={scene.id}>
              {i > 0 ? (
                <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: t.transition })} />
              ) : null}
              <TransitionSeries.Sequence name={`${i + 1}. ${scene.type}: ${scene.title}`} durationInFrames={scene.durationInFrames}>
                <SceneCtx.Provider value={{ scene, fps, lead: t.lead, index: i, total: t.scenes.length }}>
                  <SceneFrame handle={t.handle}>
                    <Comp />
                  </SceneFrame>
                  <Sequence from={t.lead} layout="none" name="narration">
                    <Audio src={staticFile(scene.audio)} />
                  </Sequence>
                </SceneCtx.Provider>
              </TransitionSeries.Sequence>
            </React.Fragment>
          );
        })}
      </TransitionSeries>
      {starts.slice(1).map((s, i) => (
        <Sfx key={i} at={s - 3} kind="whoosh" />
      ))}
      <Captions pages={t.captions} />
      {t.music ? (
        <Audio
          src={staticFile(t.music)}
          loop
          volume={(f) =>
            interpolate(f, [0, 30, t.totalFrames - 45, t.totalFrames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
            (t.musicVolume ?? 0.08)
          }
        />
      ) : null}
    </AbsoluteFill>
  );
};
