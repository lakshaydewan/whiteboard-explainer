// Shapes of the timeline.json that tools/voice.py writes and the video reads.

export type Word = {
  t: string; // the word as written in the narration
  s: number; // start, seconds from the start of this scene's audio
  e: number; // end, seconds
};

export type CaptionWord = { t: string; s: number; e: number }; // absolute frames
export type CaptionPage = { s: number; e: number; words: CaptionWord[]; dark?: boolean }; // dark: over a video clip

export type Scene = {
  id: string;
  type: string;
  title: string;
  narration: string;
  audio: string; // path inside public/
  audioFrames: number;
  durationInFrames: number;
  words: Word[];
  // Scene-specific fields (big, nodes, items, ...). See references/scenes.md.
  [key: string]: unknown;
};

export type Timeline = {
  slug: string;
  title: string;
  topic: string;
  handle: string;
  coverNote?: string;
  fps: number;
  lead: number; // frames of silence before each scene's narration
  transition: number; // frames each transition overlaps
  totalFrames: number;
  music?: string | null;
  musicVolume?: number;
  scenes: Scene[];
  captions: CaptionPage[];
};
