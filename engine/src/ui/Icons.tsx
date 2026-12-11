import React, { useId } from "react";
import { useCurrentFrame } from "remotion";
import { colors } from "../theme";
import { prog } from "./anim";

// Hand-drawn icons, drawn on like a marker: every stroke draws itself, then the fill fades in.
// Each icon is a list of parts on a 100 x 100 grid. `fill` tints the inside; `ink` picks the
// stroke colour (default: the icon's tone). Use them so the board shows things, not just names:
// a laptop, a server rack, a database cylinder, a shipping container.

type Fill = "tint" | "blue" | "yellow" | "red" | "white" | "ink" | "redtint";
type Part = { d: string; fill?: Fill; ink?: "blue" | "red" | "ink" | "none"; w?: number };

const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
const star = (cx: number, cy: number, R: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r : R;
    return `${i ? "L" : "M"}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ") + " Z";
const gear = (cx: number, cy: number, R: number, r: number, teeth: number) =>
  Array.from({ length: teeth * 4 }, (_, i) => {
    const a = (i * Math.PI * 2) / (teeth * 4);
    const rr = i % 4 < 2 ? R : r;
    return `${i ? "L" : "M"}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ") + " Z";
const spokes = (cx: number, cy: number, r1: number, r2: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * Math.PI * 2) / n;
    return `M${(cx + Math.cos(a) * r1).toFixed(1)} ${(cy + Math.sin(a) * r1).toFixed(1)} L${(cx + Math.cos(a) * r2).toFixed(1)} ${(cy + Math.sin(a) * r2).toFixed(1)}`;
  }).join(" ");
const person = (cx: number, cy: number, k: number, fill: Fill = "tint"): Part[] => [
  { d: circle(cx, cy - 18 * k, 13 * k), fill: "white" },
  { d: `M${cx - 26 * k} ${cy + 36 * k} Q${cx - 26 * k} ${cy + 4 * k} ${cx} ${cy + 4 * k} Q${cx + 26 * k} ${cy + 4 * k} ${cx + 26 * k} ${cy + 36 * k} Z`, fill },
];

export const ICONS: Record<string, Part[]> = {
  // people
  user: person(50, 46, 1),
  users: [...person(64, 40, 0.8, "white"), ...person(40, 50, 1)],
  guard: [...person(50, 48, 1, "blue"), { d: "M34 20 H66 L62 10 H38 Z", fill: "ink" }],
  chef: [
    { d: "M28 58 Q12 54 16 38 Q20 22 36 28 Q40 10 54 12 Q70 12 70 28 Q86 24 86 40 Q86 56 72 58 Z", fill: "white" },
    { d: rect(30, 58, 40, 24), fill: "tint" },
  ],
  // devices and machines
  laptop: [
    { d: rect(20, 22, 60, 44), fill: "tint" },
    { d: "M8 74 H92 L86 84 H14 Z", fill: "white" },
  ],
  phone: [
    { d: "M32 8 H68 Q76 8 76 16 V84 Q76 92 68 92 H32 Q24 92 24 84 V16 Q24 8 32 8 Z", fill: "white" },
    { d: rect(31, 22, 38, 54), fill: "tint", w: 0.6 },
    { d: "M44 15 H56" },
    { d: circle(50, 84, 3) },
  ],
  desktop: [
    { d: rect(10, 14, 80, 54), fill: "tint" },
    { d: "M42 68 L38 84 H62 L58 68" },
    { d: "M28 86 H72" },
  ],
  server: [
    { d: rect(16, 10, 68, 24), fill: "white" },
    { d: rect(16, 38, 68, 24), fill: "white" },
    { d: rect(16, 66, 68, 24), fill: "white" },
    { d: circle(29, 22, 3.5), fill: "blue", ink: "blue" },
    { d: circle(29, 50, 3.5), fill: "blue", ink: "blue" },
    { d: circle(29, 78, 3.5), fill: "blue", ink: "blue" },
    { d: "M56 22 H72 M56 50 H72 M56 78 H72" },
  ],
  database: [
    { d: "M18 22 V78 A32 10 0 0 0 82 78 V22", fill: "tint" },
    { d: "M18 22 A32 10 0 1 0 82 22 A32 10 0 1 0 18 22 Z", fill: "white" },
    { d: "M18 41 A32 10 0 0 0 82 41 M18 60 A32 10 0 0 0 82 60" },
  ],
  cpu: [
    { d: rect(26, 26, 48, 48), fill: "tint" },
    { d: rect(40, 40, 20, 20), fill: "blue", ink: "blue" },
    { d: "M38 26 V12 M50 26 V12 M62 26 V12 M38 74 V88 M50 74 V88 M62 74 V88 M26 38 H12 M26 50 H12 M26 62 H12 M74 38 H88 M74 50 H88 M74 62 H88" },
  ],
  robot: [
    { d: rect(22, 30, 56, 50), fill: "tint" },
    { d: circle(38, 50, 6), fill: "blue", ink: "blue" },
    { d: circle(62, 50, 6), fill: "blue", ink: "blue" },
    { d: "M38 66 H62 M50 30 V18 M22 48 H14 V62 H22 M78 48 H86 V62 H78" },
    { d: circle(50, 14, 4), fill: "red", ink: "red" },
  ],
  // software
  browser: [
    { d: rect(8, 14, 84, 72), fill: "white" },
    { d: "M8 30 H92" },
    { d: circle(17, 22, 2.5) + " " + circle(26, 22, 2.5) + " " + circle(35, 22, 2.5), fill: "ink" },
    { d: "M20 46 H70 M20 58 H80 M20 70 H56", ink: "blue" },
  ],
  file: [
    { d: "M24 8 H62 L78 24 V92 H24 Z", fill: "white" },
    { d: "M62 8 V24 H78" },
    { d: "M34 44 H68 M34 58 H68 M34 72 H56", ink: "blue" },
  ],
  folder: [{ d: "M8 24 H38 L46 32 H92 V84 H8 Z", fill: "yellow" }, { d: "M8 40 H92" }],
  code: [{ d: "M34 28 L14 50 L34 72 M66 28 L86 50 L66 72" }, { d: "M57 20 L43 80", ink: "blue" }],
  terminal: [
    { d: rect(8, 14, 84, 72), fill: "tint" },
    { d: "M22 40 L34 50 L22 60", ink: "blue" },
    { d: "M42 62 H62" },
  ],
  layers: [
    { d: "M12 68 L50 86 L88 68" },
    { d: "M12 50 L50 68 L88 50" },
    { d: "M50 14 L88 32 L50 50 L12 32 Z", fill: "tint" },
  ],
  checklist: [
    { d: rect(14, 8, 72, 84), fill: "white" },
    { d: "M24 28 L30 34 L40 22 M24 52 L30 58 L40 46 M24 76 L30 82 L40 70", ink: "blue" },
    { d: "M50 30 H76 M50 54 H76 M50 78 H70" },
  ],
  book: [
    { d: "M16 14 H76 Q84 14 84 22 V88 H24 Q16 88 16 80 Z", fill: "white" },
    { d: "M28 14 V88" },
    { d: "M38 34 H72 M38 48 H72 M38 62 H64", ink: "blue" },
  ],
  queue: [
    { d: rect(6, 36, 18, 28), fill: "tint" },
    { d: rect(28, 36, 18, 28), fill: "tint" },
    { d: rect(50, 36, 18, 28), fill: "tint" },
    { d: "M74 50 H94 M86 42 L94 50 L86 58", ink: "blue" },
  ],
  // things that hold or move
  container: [
    { d: rect(6, 28, 88, 52), fill: "tint" },
    { d: "M20 34 V74 M34 34 V74 M48 34 V74 M62 34 V74 M76 34 V74", ink: "blue" },
  ],
  box: [
    { d: "M18 38 L50 24 L82 38 L50 52 Z", fill: "yellow" },
    { d: "M18 38 L50 52 L50 90 L18 76 Z", fill: "white" },
    { d: "M50 52 L82 38 L82 76 L50 90 Z", fill: "tint" },
  ],
  ship: [
    { d: rect(18, 44, 22, 16), fill: "blue", ink: "blue" },
    { d: rect(42, 44, 22, 16), fill: "tint" },
    { d: rect(30, 28, 22, 16), fill: "yellow" },
    { d: rect(70, 32, 14, 28), fill: "white" },
    { d: "M8 60 H92 L80 82 H20 Z", fill: "white" },
    { d: "M6 92 Q16 86 26 92 Q36 98 46 92 Q56 86 66 92 Q76 98 86 92", ink: "blue" },
  ],
  truck: [
    { d: rect(6, 28, 58, 46), fill: "tint" },
    { d: "M64 42 H82 L94 58 V74 H64 Z", fill: "white" },
    { d: "M70 47 H80 L87 58 H70 Z" },
    { d: circle(22, 80, 8), fill: "white" },
    { d: circle(78, 80, 8), fill: "white" },
  ],
  car: [
    { d: "M8 62 Q8 50 20 48 L30 32 H68 L80 48 Q92 50 92 62 V72 H8 Z", fill: "tint" },
    { d: "M33 37 L28 48 H47 V37 Z M53 37 V48 H74 L67 37 Z", fill: "white" },
    { d: circle(26, 74, 9), fill: "white" },
    { d: circle(74, 74, 9), fill: "white" },
  ],
  bike: [
    { d: circle(24, 66, 16) },
    { d: circle(76, 66, 16) },
    { d: "M24 66 L42 38 H66 L76 66 M42 38 L54 66 L66 38 M54 66 H24 M36 30 H48 M62 28 H72", ink: "blue" },
  ],
  cart: [
    { d: "M6 16 H20 L32 66 H80 L90 30 H24" },
    { d: "M26 40 H86 L80 66 H32 Z", fill: "tint", ink: "none" },
    { d: circle(38, 82, 6), fill: "white" },
    { d: circle(74, 82, 6), fill: "white" },
  ],
  tap: [
    { d: "M8 30 H54 Q70 30 70 46 V56" },
    { d: "M30 30 V18 M20 18 H40" },
    { d: circle(70, 68, 4) + " " + circle(70, 84, 4), fill: "blue", ink: "blue" },
  ],
  bucket: [
    { d: "M16 26 H84 L76 90 H24 Z", fill: "tint" },
    { d: "M16 26 Q50 2 84 26" },
    { d: circle(40, 60, 6) + " " + circle(58, 70, 6) + " " + circle(54, 52, 6), fill: "blue", ink: "blue" },
  ],
  // places
  store: [
    { d: "M16 40 V88 H84 V40", fill: "white" },
    { d: "M10 22 H90 L84 40 H16 Z", fill: "redtint", ink: "red" },
    { d: "M42 88 V62 H58 V88" },
    { d: rect(22, 52, 14, 14) + " " + rect(64, 52, 14, 14), fill: "tint" },
  ],
  bank: [
    { d: "M8 34 L50 10 L92 34 Z", fill: "tint" },
    { d: "M20 40 V78 M38 40 V78 M62 40 V78 M80 40 V78" },
    { d: rect(10, 80, 80, 10), fill: "white" },
  ],
  house: [{ d: "M22 42 V88 H78 V42", fill: "white" }, { d: "M12 48 L50 14 L88 48", ink: "blue" }, { d: "M42 88 V64 H58 V88" }],
  door: [{ d: rect(26, 8, 48, 84), fill: "tint" }, { d: circle(64, 52, 4), fill: "ink" }, { d: "M12 92 H88" }],
  cloud: [{ d: "M28 74 Q10 74 12 58 Q14 44 30 46 Q32 26 52 26 Q70 26 74 44 Q90 44 90 60 Q90 74 74 74 Z", fill: "tint" }],
  globe: [
    { d: circle(50, 50, 40), fill: "tint" },
    { d: "M10 50 H90 M50 10 Q22 50 50 90 Q78 50 50 10 M18 30 H82 M18 70 H82", ink: "blue" },
  ],
  pin: [{ d: "M50 92 Q20 58 20 38 Q20 10 50 10 Q80 10 80 38 Q80 58 50 92 Z", fill: "redtint", ink: "red" }, { d: circle(50, 38, 10), fill: "white" }],
  network: [
    { d: "M44 30 L26 68 M56 30 L74 68 M32 78 H68", ink: "blue" },
    { d: circle(50, 20, 12), fill: "tint" },
    { d: circle(20, 78, 12), fill: "tint" },
    { d: circle(80, 78, 12), fill: "tint" },
  ],
  wifi: [{ d: "M12 40 Q50 6 88 40 M25 55 Q50 32 75 55 M38 69 Q50 58 62 69" }, { d: circle(50, 80, 5), fill: "blue", ink: "blue" }],
  // security and money
  lock: [
    { d: "M32 46 V32 Q32 14 50 14 Q68 14 68 32 V46" },
    { d: rect(22, 46, 56, 42), fill: "tint" },
    { d: circle(50, 62, 5) + " M50 67 V76", ink: "blue" },
  ],
  key: [{ d: circle(28, 50, 16), fill: "yellow" }, { d: "M44 50 H90 M78 50 V62 M88 50 V60" }],
  shield: [{ d: "M50 8 L84 20 V48 Q84 76 50 92 Q16 76 16 48 V20 Z", fill: "tint" }, { d: "M34 50 L46 62 L68 38", ink: "blue" }],
  idcard: [
    { d: rect(8, 22, 84, 58), fill: "white" },
    { d: rect(18, 36, 22, 28), fill: "tint" },
    { d: "M50 40 H82 M50 52 H82 M50 64 H70", ink: "blue" },
  ],
  card: [{ d: rect(8, 22, 84, 58), fill: "tint" }, { d: "M8 36 H92", w: 1.6 }, { d: rect(18, 50, 18, 14), fill: "yellow" }],
  coin: [
    { d: circle(50, 50, 38), fill: "yellow" },
    { d: "M38 34 H62 M38 46 H62 M44 34 Q60 34 60 45 Q60 56 44 56 L62 72" },
  ],
  ticket: [{ d: "M10 28 H90 V42 Q82 50 90 58 V72 H10 V58 Q18 50 10 42 Z", fill: "yellow" }, { d: "M64 32 V68", ink: "blue" }],
  // signals and states
  mail: [{ d: rect(8, 22, 84, 58), fill: "white" }, { d: "M8 22 L50 56 L92 22", ink: "blue" }],
  message: [{ d: "M10 18 H90 V68 H40 L22 86 V68 H10 Z", fill: "white" }, { d: "M24 36 H76 M24 50 H60", ink: "blue" }],
  bell: [
    { d: "M24 72 Q30 64 30 46 Q30 18 50 18 Q70 18 70 46 Q70 64 76 72 Z", fill: "yellow" },
    { d: "M50 10 V18 M42 80 Q50 90 58 80" },
  ],
  clock: [{ d: circle(50, 50, 40), fill: "white" }, { d: "M50 50 V24 M50 50 L66 60", ink: "blue" }],
  hourglass: [
    { d: "M38 82 Q50 66 62 82 L66 88 H34 Z", fill: "yellow", ink: "none" },
    { d: "M24 8 H76 M24 92 H76 M30 8 Q30 38 50 50 Q70 38 70 8 M30 92 Q30 62 50 50 Q70 62 70 92" },
  ],
  calendar: [
    { d: rect(10, 20, 80, 68), fill: "white" },
    { d: "M10 36 H90 M30 12 V26 M70 12 V26" },
    { d: rect(22, 46, 14, 12) + " " + rect(44, 46, 14, 12) + " " + rect(66, 46, 14, 12) + " " + rect(22, 66, 14, 12), fill: "tint" },
  ],
  chart: [
    { d: "M24 86 V60 H34 V86 Z M42 86 V40 H52 V86 Z M60 86 V52 H70 V86 Z M78 86 V24 H88 V86 Z", fill: "blue", ink: "blue" },
    { d: "M12 10 V88 H94" },
  ],
  bolt: [{ d: "M56 6 L22 56 H48 L40 94 L78 40 H52 Z", fill: "yellow" }],
  fire: [
    { d: "M50 8 Q70 30 70 52 Q80 44 80 34 Q92 52 88 68 Q82 92 50 92 Q18 92 12 68 Q8 50 26 32 Q26 46 34 52 Q30 26 50 8 Z", fill: "redtint", ink: "red" },
    { d: "M50 88 Q36 86 38 72 Q40 60 50 52 Q60 62 62 72 Q64 86 50 88 Z", fill: "yellow", ink: "red" },
  ],
  warning: [{ d: "M50 10 L92 86 H8 Z", fill: "yellow" }, { d: "M50 36 V60" }, { d: circle(50, 72, 3), fill: "ink" }],
  bug: [
    { d: "M28 48 L12 40 M28 62 H10 M30 76 L14 86 M72 48 L88 40 M72 62 H90 M70 76 L86 86 M44 18 L36 8 M56 18 L64 8" },
    { d: "M50 30 Q72 30 72 58 Q72 86 50 86 Q28 86 28 58 Q28 30 50 30 Z", fill: "redtint", ink: "red" },
    { d: circle(50, 24, 9), fill: "white" },
    { d: "M50 34 V84", ink: "red" },
  ],
  bulb: [
    { d: "M50 10 Q76 10 76 38 Q76 52 64 62 V72 H36 V62 Q24 52 24 38 Q24 10 50 10 Z", fill: "yellow" },
    { d: "M38 80 H62 M40 88 H60" },
    { d: "M44 60 L46 44 L50 52 L54 44 L56 60", ink: "blue" },
  ],
  search: [{ d: circle(42, 42, 26), fill: "white" }, { d: "M61 61 L88 88", w: 1.6 }],
  star: [{ d: star(50, 52, 42, 18), fill: "yellow" }],
  heart: [{ d: "M50 86 Q12 60 12 36 Q12 16 32 16 Q44 16 50 30 Q56 16 68 16 Q88 16 88 36 Q88 60 50 86 Z", fill: "redtint", ink: "red" }],
  signal: [
    { d: "M34 6 H66 Q72 6 72 12 V88 Q72 94 66 94 H34 Q28 94 28 88 V12 Q28 6 34 6 Z", fill: "white" },
    { d: circle(50, 26, 9), fill: "red", ink: "red" },
    { d: circle(50, 50, 9), fill: "yellow" },
    { d: circle(50, 74, 9), fill: "blue", ink: "blue" },
  ],
  video: [{ d: rect(8, 20, 84, 60), fill: "tint" }, { d: "M42 36 L64 50 L42 64 Z", fill: "blue", ink: "blue" }],
  photo: [{ d: rect(8, 18, 84, 64), fill: "white" }, { d: "M14 76 L38 46 L54 64 L66 52 L86 76", ink: "blue" }, { d: circle(70, 34, 7), fill: "yellow" }],
  // tools and actions
  gear: [{ d: gear(50, 50, 40, 31, 8), fill: "tint" }, { d: circle(50, 50, 12), fill: "white" }],
  wheel: [{ d: circle(50, 50, 30) }, { d: spokes(50, 50, 10, 44, 8), ink: "blue" }, { d: circle(50, 50, 10), fill: "tint" }],
  plug: [{ d: "M30 34 H70 V60 Q70 74 56 76 H44 Q30 74 30 60 Z", fill: "tint" }, { d: "M40 34 V14 M60 34 V14 M50 76 V92" }],
  balance: [
    { d: "M50 12 V86 M30 88 H70 M14 24 H86" },
    { d: "M14 24 L4 54 M14 24 L24 54 M86 24 L76 54 M86 24 L96 54" },
    { d: "M2 54 Q14 68 26 54 Z M74 54 Q86 68 98 54 Z", fill: "tint", ink: "blue" },
  ],
  funnel: [{ d: "M8 14 H92 L60 52 V86 L40 94 V52 Z", fill: "tint" }],
  trash: [{ d: "M22 24 L28 90 H72 L78 24", fill: "tint" }, { d: "M14 24 H86 M38 24 V14 H62 V24 M40 36 V78 M60 36 V78" }],
  upload: [{ d: "M12 62 V86 H88 V62" }, { d: "M50 70 V12 M30 32 L50 12 L70 32", ink: "blue" }],
  download: [{ d: "M12 62 V86 H88 V62" }, { d: "M50 12 V66 M30 46 L50 66 L70 46", ink: "blue" }],
  sync: [{ d: "M80 40 Q72 16 50 16 Q28 16 20 38 M80 22 V40 H62", ink: "blue" }, { d: "M20 60 Q28 84 50 84 Q72 84 80 62 M20 78 V60 H38" }],
  rocket: [
    { d: "M40 68 Q50 96 60 68 Z", fill: "yellow", ink: "red" },
    { d: "M32 52 L18 72 L32 68 M68 52 L82 72 L68 68" },
    { d: "M50 6 Q74 28 68 68 H32 Q26 28 50 6 Z", fill: "white" },
    { d: circle(50, 36, 8), fill: "blue", ink: "blue" },
  ],
  food: [
    { d: "M10 50 H90 Q90 86 50 86 Q10 86 10 50 Z", fill: "tint" },
    { d: "M36 40 Q30 30 36 20 M50 40 Q44 28 50 16 M64 40 Q58 30 64 20", ink: "red" },
  ],
  headphones: [
    { d: "M20 62 V50 Q20 16 50 16 Q80 16 80 50 V62" },
    { d: "M12 56 H30 V88 H20 Q12 88 12 80 Z", fill: "blue", ink: "blue" },
    { d: "M70 56 H88 V80 Q88 88 80 88 H70 Z", fill: "blue", ink: "blue" },
  ],
  brain: [
    { d: "M50 18 Q36 8 26 20 Q12 22 16 38 Q6 48 16 58 Q12 74 28 76 Q34 90 50 82 Q66 90 72 76 Q88 74 84 58 Q94 48 84 38 Q88 22 74 20 Q64 8 50 18 Z", fill: "tint" },
    { d: "M50 18 V82" },
    { d: "M28 38 Q38 40 34 52 M72 38 Q62 40 66 52 M26 62 Q36 58 40 68 M74 62 Q64 58 60 68", ink: "blue" },
  ],
  gamepad: [
    { d: "M28 32 H72 Q90 32 92 58 Q94 82 80 82 Q70 82 64 68 H36 Q30 82 20 82 Q6 82 8 58 Q10 32 28 32 Z", fill: "white" },
    { d: "M26 48 V64 M18 56 H34" },
    { d: circle(68, 50, 4.5), fill: "blue", ink: "blue" },
    { d: circle(78, 60, 4.5), fill: "red", ink: "red" },
  ],
  warehouse: [
    { d: "M8 38 L50 12 L92 38 V88 H8 Z", fill: "white" },
    { d: rect(28, 52, 44, 36), fill: "tint" },
    { d: "M28 61 H72 M28 70 H72 M28 79 H72" },
  ],
  copy: [
    { d: rect(32, 10, 50, 62), fill: "tint" },
    { d: rect(18, 26, 50, 64), fill: "white" },
    { d: "M28 44 H58 M28 56 H58 M28 68 H50", ink: "blue" },
  ],
  bookmark: [{ d: "M28 8 H72 V92 L50 72 L28 92 Z", fill: "yellow" }, { d: "M38 26 H62", ink: "blue" }],
  megaphone: [
    { d: "M20 38 L64 16 V84 L20 62 Z", fill: "white" },
    { d: rect(8, 38, 12, 24), fill: "tint" },
    { d: "M30 66 L36 88 H46 L42 70" },
    { d: "M74 38 Q82 50 74 62 M84 28 Q96 50 84 72", ink: "blue" },
  ],
  crane: [
    { d: "M26 92 V14 H90 M26 32 L44 14 M14 92 H40 M26 50 L36 40 M26 68 L36 58" },
    { d: "M78 14 V46", ink: "blue" },
    { d: rect(64, 46, 28, 18), fill: "blue", ink: "blue" },
  ],
  tree: [
    { d: "M50 24 L26 52 M50 24 L74 52 M26 52 L16 80 M26 52 L36 80 M74 52 L64 80 M74 52 L84 80" },
    { d: "M50 10 A12 12 0 1 1 49.9 10 Z", fill: "blue", ink: "blue" },
    { d: "M26 42 A10 10 0 1 1 25.9 42 Z M74 42 A10 10 0 1 1 73.9 42 Z", fill: "tint" },
    { d: "M16 72 A8 8 0 1 1 15.9 72 Z M36 72 A8 8 0 1 1 35.9 72 Z M64 72 A8 8 0 1 1 63.9 72 Z M84 72 A8 8 0 1 1 83.9 72 Z", fill: "white" },
  ],
  scissors: [
    { d: "M30 64 L78 14 M70 64 L22 14", ink: "ink" },
    { d: "M30 62 A14 14 0 1 1 29.9 62 Z M70 62 A14 14 0 1 1 69.9 62 Z", fill: "tint" },
    { d: "M50 40 A3 3 0 1 1 49.9 40 Z", fill: "blue", ink: "blue" },
  ],
  tag: [
    { d: "M50 10 H88 V48 L46 90 L10 54 Z", fill: "yellow" },
    { d: "M72 22 A6 6 0 1 1 71.9 22 Z", fill: "white" },
    { d: "M36 56 L54 38", ink: "blue" },
  ],
  contacts: [
    { d: rect(20, 8, 62, 84), fill: "white" },
    { d: "M14 24 H26 M14 44 H26 M14 64 H26" },
    { d: "M51 30 A11 11 0 1 1 50.9 30 Z", fill: "tint" },
    { d: "M34 72 Q51 50 68 72 Z", fill: "blue", ink: "blue" },
  ],
  split: [
    { d: "M8 50 H44 L80 20 M44 50 L80 80" },
    { d: "M66 16 L82 19 L77 34 M66 84 L82 81 L77 66", ink: "blue" },
    { d: "M44 44 A6 6 0 1 1 43.9 44 Z", fill: "blue", ink: "blue" },
  ],
  dice: [
    { d: rect(14, 14, 72, 72), fill: "white" },
    { d: "M32 26 A6 6 0 1 1 31.9 26 Z M68 62 A6 6 0 1 1 67.9 62 Z M50 44 A6 6 0 1 1 49.9 44 Z", fill: "blue", ink: "blue" },
  ],
  ring: [
    { d: "M50 14 A36 36 0 1 1 49.9 14 Z" },
    { d: "M50 6 A8 8 0 1 1 49.9 6 Z M86 42 A8 8 0 1 1 85.9 42 Z M24 70 A8 8 0 1 1 23.9 70 Z", fill: "blue", ink: "blue" },
    { d: "M74 72 A8 8 0 1 1 73.9 72 Z", fill: "white" },
  ],
  road: [
    { d: "M34 10 L12 90 H88 L66 10 Z", fill: "tint" },
    { d: "M50 16 V28 M50 40 V54 M50 66 V82", ink: "blue" },
  ],
  mailbox: [
    { d: "M18 46 Q18 22 42 22 H70 Q86 22 86 46 V66 H18 Z", fill: "white" },
    { d: "M46 66 V92 M36 92 H58" },
    { d: "M30 40 H52", ink: "blue" },
    { d: "M74 46 V30 H86 V38 H74", fill: "red", ink: "red" },
  ],
};

export const ICON_NAMES = Object.keys(ICONS);

const FILLS: Record<Fill, string> = {
  tint: "rgba(236,236,240,0.06)",
  blue: "rgba(47,143,255,0.55)",
  yellow: "rgba(236,236,240,0.14)",
  red: "rgba(142,142,147,0.22)",
  redtint: "rgba(142,142,147,0.08)",
  white: "#131316",
  ink: colors.ink,
};

type IconProps = {
  name?: string;
  x: number;
  y: number;
  size: number;
  at: number;
  tone?: "ink" | "blue" | "red";
  // A white x badge over the icon from this frame: the thing is down, failed or rejected.
  crossAt?: number;
  // Draw fully at once (icon sheet).
  still?: boolean;
};

// An icon in its own absolutely positioned SVG, placed at (x, y) with its top-left corner.
// Outlines are lines of glowing dots that appear in order, then the dark fill fades in.
// A "red" icon is the broken one: it dims, and crossAt puts a white x badge on it.
export const Icon: React.FC<IconProps> = ({ name, x, y, size, at, tone = "ink", crossAt, still }) => {
  const current = useCurrentFrame();
  const frame = still ? 1e6 : current;
  const uid = useId().replace(/:/g, "");
  const parts = name ? ICONS[name] : undefined;
  if (!parts || at < 0 || frame < at) return null;
  const px = Math.max(2.6, Math.min(4.2, size * 0.034));
  const sw = (px * 100) / size;
  const gap = sw * 2.3;
  const main = tone === "blue" ? colors.blue : tone === "red" ? colors.red : colors.ink;
  const pop = prog(frame, at, 10);
  const xc = crossAt !== undefined && crossAt >= 0 ? prog(frame, crossAt, 8) : 0;
  const glow = tone === "blue" ? "rgba(47,143,255,0.55)" : "rgba(236,236,240,0.32)";
  return (
    <svg
      width={size}
      height={size}
      viewBox="-6 -6 112 112"
      style={{
        position: "absolute",
        left: x,
        top: y,
        overflow: "visible",
        transform: `scale(${0.92 + 0.08 * pop})`,
        transformOrigin: "50% 60%",
        opacity: tone === "red" ? 0.75 : 1,
        filter: `drop-shadow(0 0 ${Math.max(2, size * 0.025)}px ${glow})`,
      }}
    >
      {parts.map((p, i) => {
        const t0 = at + i * 3;
        const draw = prog(frame, t0, 14);
        if (draw <= 0) return null;
        const fillOn = prog(frame, t0 + 8, 10);
        const ink = p.ink === "none" ? "none" : p.ink === "blue" ? colors.blue : p.ink === "red" ? colors.red : p.ink === "ink" ? colors.ink : main;
        const id = `i${uid}${i}`;
        return (
          <g key={i}>
            {draw < 1 ? (
              <defs>
                <mask id={id} maskUnits="userSpaceOnUse" x={-50} y={-50} width={200} height={200}>
                  <path d={p.d} fill="none" stroke="#fff" strokeWidth={sw * 4} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
                </mask>
              </defs>
            ) : null}
            {p.fill ? <path d={p.d} fill={FILLS[p.fill]} opacity={fillOn} stroke="none" /> : null}
            {ink !== "none" ? (
              <path
                d={p.d}
                fill="none"
                stroke={ink}
                strokeWidth={sw * Math.min(1.15, p.w ?? 1)}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={`0 ${gap}`}
                mask={draw < 1 ? `url(#${id})` : undefined}
              />
            ) : null}
          </g>
        );
      })}
      {xc > 0 ? (
        <g opacity={Math.min(1, xc * 1.6)} transform={`translate(50 50) scale(${0.5 + 0.5 * xc})`}>
          <circle r={24} fill="#F2F2F4" />
          <path d="M-9 -9 L9 9 M9 -9 L-9 9" stroke="#0A0A0A" strokeWidth={5} strokeLinecap="round" />
        </g>
      ) : null}
    </svg>
  );
};
