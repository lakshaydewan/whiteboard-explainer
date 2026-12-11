import React from "react";
import { CalculateMetadataFunction, Composition, Still } from "remotion";
import { Reel } from "./Reel";
import { Cover } from "./Cover";
import { DotTextDemo } from "./demos/DotTextDemo";
import { DotShowcase } from "./demos/DotShowcase";
import { IconSheet } from "./ui/IconSheet";
import { ICON_NAMES } from "./ui/Icons";
import type { Timeline } from "./types";
import sample from "./sample-timeline.json";

const calculateMetadata: CalculateMetadataFunction<Timeline> = ({ props }) => ({
  durationInFrames: Math.max(1, props.totalFrames),
  fps: props.fps,
});

// Renders always pass --props=public/videos/<slug>/timeline.json.
// The sample is only there so Studio opens on something.
export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Reel"
      component={Reel}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={300}
      defaultProps={sample as unknown as Timeline}
      calculateMetadata={calculateMetadata}
    />
    <Composition id="DotTextDemo" component={DotTextDemo} width={1080} height={1920} fps={30} durationInFrames={300} />
    <Composition id="DotShowcase" component={DotShowcase} width={1080} height={1920} fps={30} durationInFrames={900} />
    <Still id="IconSheet" component={IconSheet} width={1080} height={Math.ceil(ICON_NAMES.length / 7) * 200 + 60} />
    <Still id="Cover" component={Cover} width={1080} height={1920} defaultProps={sample as unknown as Timeline} />
  </>
);
