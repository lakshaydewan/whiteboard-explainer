import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { continueRender, delayRender, useCurrentFrame } from "remotion";
import { fonts } from "../theme";

// Big numbers and hero words drawn as dots, like the reference reels. The text is rasterised in
// Inter 900 on a hidden canvas and sampled on a square grid. Only cells inside the letters get a
// dot; the space around them stays empty. Every dot is the same size, with a small fixed
// brightness variation, like an LED panel. A band of blue light sweeps across in a seamless loop
// that starts on the first frame. The canvas is drawn at 2x and shown at 1x, so the dots stay
// round in the 1080 px render.

type Dot = { x: number; y: number; u: number; b: number };
type Grid = { w: number; h: number; dots: Dot[] };

const SCALE = 2;
const WEIGHT = 900;
const cache = new Map<string, Grid>();
let scratch: HTMLCanvasElement | null = null;

const fontOf = (size: number) => `${WEIGHT} ${size}px "${fonts.display}"`;

export const dotTextWidth = (text: string, size: number) => {
  if (typeof document === "undefined") return text.length * size * 0.62;
  scratch = scratch ?? document.createElement("canvas");
  const g = scratch.getContext("2d")!;
  g.font = fontOf(size);
  return Math.max(...text.split("\n").map((l) => g.measureText(l).width));
};

// A fixed pseudo-random number per dot, so the brightness pattern never flickers between frames.
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const sample = (text: string, size: number, pitch: number, lineH: number): Grid => {
  const key = `${text}|${size}|${pitch}|${lineH}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const lines = text.split("\n");
  const pad = pitch;
  const w = Math.ceil(dotTextWidth(text, size) + pad * 2);
  const h = Math.ceil(lines.length * size * lineH + pad * 2);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff";
  g.font = fontOf(size);
  g.textBaseline = "middle";
  g.textAlign = "center";
  lines.forEach((l, i) => g.fillText(l, w / 2, pad + size * lineH * (i + 0.5)));
  const img = g.getImageData(0, 0, w, h).data;
  const cols = Math.floor(w / pitch);
  const rows = Math.floor(h / pitch);
  const ox = (w - cols * pitch) / 2;
  const oy = (h - rows * pitch) / 2;
  const dots: Dot[] = [];
  const N = 4; // 4x4 samples per cell; a cell gets a dot when the letter covers about half of it
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      let sum = 0;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const px = Math.min(w - 1, Math.floor(ox + (x + (i + 0.5) / N) * pitch));
          const py = Math.min(h - 1, Math.floor(oy + (y + (j + 0.5) / N) * pitch));
          sum += img[(py * w + px) * 4 + 3];
        }
      if (sum / (N * N * 255) < 0.45) continue;
      const cx = ox + (x + 0.5) * pitch;
      dots.push({ x: cx, y: oy + (y + 0.5) * pitch, u: cx / w, b: 0.7 + 0.3 * hash(x, y) });
    }
  const grid = { w, h, dots };
  if (cache.size > 400) cache.clear();
  cache.set(key, grid);
  return grid;
};

export const DotText: React.FC<{
  text: string;
  size: number; // font size in px; the dots follow it
  at?: number; // frame the dots switch on, left to right in about a third of a second
  pitch?: number; // grid spacing; default size / 21
  tone?: "ink" | "blue" | "dim";
  shimmer?: boolean;
  period?: number; // frames for one full shimmer cycle
  lineHeight?: number;
  style?: React.CSSProperties;
}> = ({ text, size, at = 0, pitch, tone = "ink", shimmer = true, period = 75, lineHeight = 1.06, style }) => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  const p = Math.max(4.5, pitch ?? size / 21);

  // Wait for Inter 900 before sampling, or a fallback font would be cached for the whole render.
  const [ready, setReady] = useState(() => typeof document !== "undefined" && document.fonts.check(fontOf(size)));
  useEffect(() => {
    if (ready) return;
    const handle = delayRender(`DotText font ${size}`);
    document.fonts.load(fontOf(size), text).then(() => {
      setReady(true);
      continueRender(handle);
    });
  }, [ready, size, text]);

  const grid = useMemo(() => (ready ? sample(text, size, p, lineHeight) : null), [ready, text, size, p, lineHeight]);

  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv || !grid) return;
    const g = cv.getContext("2d")!;
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    g.clearRect(0, 0, grid.w, grid.h);
    const t = frame - at;
    if (t < 0) return;
    const base = tone === "blue" ? [70, 160, 255] : tone === "dim" ? [120, 120, 126] : [236, 236, 240];
    const blue = [32, 132, 255];
    const r = p * 0.36;
    // The band moves left to right at a steady speed and repeats every `span` text widths. The
    // distance to it is wrapped, so the loop has no seam; on the first frame it is just entering
    // from the left edge.
    const span = 1.9;
    const band = 0.17;
    const bx = -0.12 + (t / period) * span;
    for (const d of grid.dots) {
      // Dots switch on left to right over about 10 frames.
      const on = Math.max(0, Math.min(1, (t - d.u * 7) / 3));
      if (on <= 0) continue;
      let s = 0;
      if (shimmer) {
        let dd = d.u - bx;
        dd -= span * Math.round(dd / span);
        s = Math.exp(-((dd / band) ** 2));
      }
      const col = base.map((c, i) => Math.round(c + (blue[i] - c) * s));
      g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${on * d.b})`;
      g.beginPath();
      g.arc(d.x, d.y, r * (0.6 + 0.4 * on), 0, Math.PI * 2);
      g.fill();
    }
  }, [frame, grid, at, p, tone, shimmer, period]);

  if (!grid) return <div style={{ width: dotTextWidth(text, size) + p * 2, height: text.split("\n").length * size * lineHeight + p * 2, ...style }} />;
  return <canvas ref={ref} width={grid.w * SCALE} height={grid.h * SCALE} style={{ display: "block", width: grid.w, height: grid.h, ...style }} />;
};
