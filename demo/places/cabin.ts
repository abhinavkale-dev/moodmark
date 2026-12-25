// A cabin on a winter night. The number is how much of the day's work is done, and every bit turns on a light.
import { boulder, cabin, firs, folk, hills, icon, lamp, round, smoke, snowfall, world } from "moodmark/worlds";
import { FERN, MISO, PIP } from "../characters";

const after = (start: number) => (value: number) => Math.min(1, Math.max(0, (value - start) * 8));
const SNOWMAN = { at: [-0.4, 4.7] as [number, number] };
// A round ball of any size, standing on zero.
const ball = (size: number, up = 0) => Array.from({ length: 11 }, (_, i): [number, number] => [Math.sin((i / 10) * Math.PI) * size, up + size - Math.cos((i / 10) * Math.PI) * size]);

export default (canvas: HTMLCanvasElement, more = {}) =>
  world(canvas, {
    land: (x, z) => hills({ high: 1.1, seed: 2 })(x, z) * Math.min(1, Math.hypot(x + 1, z + 0.6) / 5),
    ground: "snow",
    light: "night",
    snow: 0.9,
    value: 0.7,
    place: [
      cabin({ at: [-1, -0.8], turn: 0.25, snow: 0.2, lit: (value) => value * 1.6 }),
      smoke({ at: [-0.1, -1.4], lift: 3.4, size: 0.6, much: after(0.1), color: "#c9d3e6" }),
      lamp({ at: [1.2, 2.2], lit: after(0.3) }),
      lamp({ at: [-1.3, 3.4], lit: after(0.5) }),
      lamp({ at: [2.6, 4.2], lit: after(0.7) }),
      icon("gift", { at: [1.9, 0.9], tall: 0.8, turn: 0.3 }),
      icon("gift", { at: [2.6, 1.3], tall: 0.55, turn: -0.4, color: "#3f8f6b" }),
      firs([-4.6, -4.2, 4.6], [-2.6, -4.9, 3.8], [0.6, -4.7, 4.2], [3.4, -4, 5], [5, -2.2, 3.4], [-5.1, 0.6, 3], [4.8, 1.8, 2.2]),
      boulder([-3.6, 3.4, 0.5], [-3, 4, 0.28], [4.6, 3.6, 0.36]),
      snowfall(),
      round(ball(0.42), { ...SNOWMAN, of: "#eef3ff" }),
      round(ball(0.29, 0.68), { ...SNOWMAN, of: "#eef3ff" }),
      round([[0, 1.2], [0.3, 1.2], [0.3, 1.24], [0.19, 1.25], [0.18, 1.55], [0, 1.55]], { ...SNOWMAN, of: "#23242e" }),
      ...[-0.02, 0.13].map((x) => round(ball(0.035), { at: [SNOWMAN.at[0] + x + 0.06, SNOWMAN.at[1] + 0.25 - x * 0.5], lift: 1.02, of: "#17161c" })),
      round([[0, 0], [0.05, 0], [0, 0.28]], { at: [SNOWMAN.at[0] + 0.14, SNOWMAN.at[1] + 0.22], lift: 0.93, lean: 1.5, turn: 0.6, of: "#ff8a2a" }),
      folk(MISO.svg, { at: [-1.5, 4.9], does: "wave", wears: "#ef5b4c", turn: 0.8 }),
      // A snowball fight.
      folk(PIP.svg, { at: [0.45, 2.7], does: "dance", wears: "#19a37b", turn: 1 }),
      folk(FERN.svg, { at: [1.7, 3.3], does: "dance", wears: "#f2b33d", turn: 0.1 }),
      round(ball(0.1), { at: [1.08, 3], lift: 0.4, of: "#f4f7ff", moves: (_, time) => { const k = Math.abs(((time * 1.1) % 2) - 1); return { x: (k - 0.5) * 1.2, y: 4 * k * (1 - k) * 0.7, z: (k - 0.5) * 0.25 }; } }),
      folk(FERN.svg, { at: [-3.3, 2.1], does: "dig", wears: "#2f6bff", turn: 0.5 }),
      folk(PIP.svg, { path: [[4.2, 2.9], [2.9, 2.5], [0.9, 1.5], [2.9, 2.8]], holds: "gift", wears: "#ef5b4c" }),
      // The neighbours come over as the lamps go on.
      folk(MISO.svg, { at: [-1.3, 2.3], does: "cheer", wears: "#f1ece0", joins: 0.5 }),
      folk(PIP.svg, { at: [3.5, 4.5], does: "dance", wears: "#8a5cf0", joins: 0.7 }),
      folk(MISO.svg, { at: [0.9, 5.3], does: "cheer", holds: "star", wears: "#2f6bff", joins: 0.9 }),
      icon("star", { at: [4.8, 1.8], lift: 2.05, tall: 0.5, turn: 0.6, moves: (value, time) => ({ size: 0.01 + after(0.8)(value) * (1 + 0.08 * Math.sin(time * 4)) }) }),
    ],
    ...more,
  });
