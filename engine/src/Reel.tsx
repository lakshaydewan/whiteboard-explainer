import { ArrayScan, Bucket, Meter, Traffic } from "./scenes/motion";
import { Analogy, Screen, Uses } from "./scenes/examples";
import { Bars, Ring } from "./scenes/shapes";
import React from "react";
import { AbsoluteFill, interpolate, Sequence, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import type { Timeline } from "./types";
import { SceneCtx } from "./ui/anim";
import { Backdrop, dissolve, HandleMark, SceneFrame, Sfx, Titles } from "./ui/Board";
import { Stage } from "./scenes/stage";
import { colors } from "./theme";
import { Captions } from "./ui/Captions";
import { Code, Compare, Cluster, Cycle, Flow } from "./scenes/diagrams";
import { Define, Hook, List, Stat, Takeaway } from "./scenes/basic";
import { Clip } from "./scenes/clip";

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
  clip: Clip,
  stage: Stage,
};

// Full reel. The backdrop, titles and handle run across the whole reel, so nothing ever
// hard-cuts: scenes blur-dissolve into each other while dust swirls, and a run of stage
// scenes hands over invisibly so its diagram keeps moving as one shot.
export const Reel: React.FC<Timeline> = (t) => {
  const { fps } = useVideoConfig();
  const starts: number[] = [];
  t.scenes.reduce((acc, s) => {
    starts.push(acc);
    return acc + s.durationInFrames - t.transition;
  }, 0);
  const handover = (i: number) => i > 0 && t.scenes[i].type === "stage" && t.scenes[i - 1].type === "stage";
  const dissolves = starts.filter((_, i) => i > 0 && !handover(i));

  return (
    <AbsoluteFill style={{ background: colors.board }}>
      <Backdrop dissolves={dissolves} fps={fps} />
      <TransitionSeries>
        {t.scenes.map((scene, i) => {
          const Comp = SCENES[scene.type] ?? (() => null);
          return (
            <React.Fragment key={scene.id}>
              {i > 0 ? (
                <TransitionSeries.Transition presentation={dissolve(handover(i))} timing={linearTiming({ durationInFrames: t.transition })} />
              ) : null}
              <TransitionSeries.Sequence name={`${i + 1}. ${scene.type}: ${scene.title}`} durationInFrames={scene.durationInFrames}>
                <SceneCtx.Provider value={{ scene, fps, lead: (scene.lead as number | undefined) ?? t.lead, index: i, total: t.scenes.length, scenes: t.scenes, starts }}>
                  {scene.type === "clip" ? (
                    <Comp />
                  ) : (
                    <SceneFrame handle={t.handle}>
                      <Comp />
                    </SceneFrame>
                  )}
                  <Sequence from={(scene.lead as number | undefined) ?? t.lead} layout="none" name="narration">
                    <Audio src={staticFile(scene.audio)} />
                  </Sequence>
                </SceneCtx.Provider>
              </TransitionSeries.Sequence>
            </React.Fragment>
          );
        })}
      </TransitionSeries>
      {dissolves.map((s, i) => (
        <Sfx key={i} at={s - 3} kind="whoosh" />
      ))}
      <Titles scenes={t.scenes} starts={starts} transition={t.transition} />
      <HandleMark handle={t.handle} scenes={t.scenes} starts={starts} />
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
