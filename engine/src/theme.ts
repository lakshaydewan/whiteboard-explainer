import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadKalam } from "@remotion/google-fonts/Kalam";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

const latin = { subsets: ["latin" as const] };

export const fonts = {
  // Titles, big numbers, captions, body text.
  display: loadBricolage("normal", { weights: ["500", "700", "800"], ...latin }).fontFamily,
  // Handwritten annotations, labels, sticky notes.
  hand: loadKalam("normal", { weights: ["400", "700"], ...latin }).fontFamily,
  // Code only.
  mono: loadMono("normal", { weights: ["400", "500"], ...latin }).fontFamily,
};

// Whiteboard palette. Each colour has one job; see references/style.md.
export const colors = {
  board: "#F3F5F7", // background
  grid: "#D5DBE2", // dot grid on the board
  ink: "#18202C", // main marker: text, boxes, arrows
  blue: "#2457E6", // emphasis marker: the one thing to look at
  red: "#E2443A", // red pen: problems, warnings, "no"
  highlight: "#FFE04A", // highlighter behind the key phrase and active caption word
  sticky: "#FFE98A", // sticky notes
  dim: "#5C6675", // secondary handwriting
  card: "#FFFFFF", // code cards
};

// 1080x1920 frame. Content stays inside these bands so Instagram's UI never covers it.
export const layout = {
  width: 1080,
  height: 1920,
  fps: 30,
  side: 90, // left and right margin
  headerY: 150, // handle and progress
  titleY: 230, // scene title top
  stageY: 500, // diagram area top
  stageH: 830, // diagram area height (ends at 1330)
  captionY: 1380, // captions top (band ends near 1530)
};
