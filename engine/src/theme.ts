import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadDoto } from "@remotion/google-fonts/Doto";

const latin = { subsets: ["latin" as const] };

const inter = loadInter("normal", { weights: ["400", "500", "600", "700", "800", "900"], ...latin }).fontFamily;

export const fonts = {
  // Titles, big text, captions, card text.
  display: inter,
  // Labels and annotations. Same family as display: the dark look has no handwriting.
  hand: inter,
  // Step labels, chips, small node labels, code.
  mono: loadMono("normal", { weights: ["400", "500"], ...latin }).fontFamily,
  // Hero numbers, drawn as dot matrices.
  dot: loadDoto("normal", { weights: ["600", "700"], ...latin }).fontFamily,
};

// Dark orb-and-dot palette (references/style.md). The token names are kept from the old
// whiteboard look so every scene keeps compiling; the values and jobs changed:
// ink is white dots and text, red is a dim grey for "wrong" (a white x badge marks a
// failure), highlight is the blue text-selection swipe, sticky is a dark card.
export const colors = {
  board: "#0A0A0A", // background
  grid: "#2A2A30", // hairlines, empty slots, card borders
  ink: "#ECECF0", // dots, strokes, main text
  blue: "#2F8FFF", // the one thing to look at
  red: "#8E8E93", // problems: dimmed, with a white x badge
  highlight: "#1D4F91", // selection swipe behind the key phrase
  sticky: "#141417", // fact cards
  dim: "#8A8A8E", // secondary text, labels
  card: "#141417", // card fill
  faint: "#5E5E62", // step labels, handle
  blueText: "#5AA9FF", // blue words on the dark background
};

// 1080x1920 frame. Content stays inside these bands so Instagram's UI never covers it.
export const layout = {
  width: 1080,
  height: 1920,
  fps: 30,
  side: 90, // left and right margin
  titleY: 300, // scene title top (no step label above it)
  statY: 480, // stage scenes: the dotted hero number, under the title
  stageY: 540, // diagram area top
  stageH: 800, // diagram area height (ends at 1340)
  captionY: 1420, // captions top (band ends near 1560)
  handleY: 1610, // handle, under the captions
};
