import { createContext, useContext } from "react";
import { Easing, interpolate } from "remotion";
import type { Scene } from "../types";

export const ease = Easing.bezier(0.25, 1, 0.5, 1);

// 0 to 1 from frame `at` over `dur` frames.
export const prog = (frame: number, at: number, dur = 14) =>
  interpolate(frame, [at, at + dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

// Deterministic jitter in [-1, 1] so hand-drawn shapes wobble the same way every render.
export const jit = (seed: number) => {
  const x = Math.sin(seed * 91.7 + 13.1) * 43758.5453;
  return (x - Math.floor(x) - 0.5) * 2;
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Finds when each element should appear. Elements ask in reading order; each cue
// word is searched for after the previous match, so repeated words line up with
// the narration. Without a cue (or if it is not spoken), elements are spread
// evenly across the first 75% of the narration.
export class Cuer {
  private cursor = 0;
  private auto = 0;
  constructor(
    private scene: Scene,
    private fps: number,
    private lead: number,
    private count: number,
  ) {}

  private wordFrame(i: number) {
    return Math.round(this.lead + this.scene.words[i].s * this.fps) - 3;
  }

  private find(cue: string, from: number) {
    const parts = cue.split(/\s+/).map(norm).filter(Boolean);
    const w = this.scene.words;
    for (let i = from; i < w.length; i++) {
      if (parts.every((p, k) => i + k < w.length && norm(w[i + k].t).startsWith(p))) return i;
    }
    return -1;
  }

  // `free` elements (summary items) match anywhere in the narration and do not move the cursor.
  at(cue?: string | null, free = false): number {
    const n = this.auto++;
    if (cue && free && this.scene.words.length) {
      const i = this.find(cue, 0);
      if (i >= 0) return this.wordFrame(i);
    }
    if (cue && this.scene.words.length) {
      let i = this.find(cue, this.cursor);
      if (i < 0) i = this.find(cue, 0);
      if (i >= 0) {
        this.cursor = i + 1;
        return this.wordFrame(i);
      }
    }
    const span = (this.scene.audioFrames || this.scene.durationInFrames) * 0.75;
    const step = span / Math.max(this.count, 1);
    return Math.round(this.lead + 4 + n * step);
  }
}

export const SceneCtx = createContext<{
  scene: Scene;
  fps: number;
  lead: number;
  index: number;
  total: number;
  // Every scene of the reel and the frame each one starts at, for scenes that continue
  // from the one before (stage) and for motion that runs across cuts.
  scenes?: Scene[];
  starts?: number[];
}>(
  null as never,
);
export const useScene = () => useContext(SceneCtx);
