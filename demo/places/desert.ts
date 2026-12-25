// A launch pad in a red desert. The number is how far the launch has got.
import { block, boulder, cacti, cliff, hills, icon, pebbles, round, smoke, world } from "moodmark/worlds";

const STEEL = "#c8482f";
const up = (value: number) => Math.max(0, value - 0.25) ** 1.6 * 5.2;
const lit = (value: number) => Math.min(1, Math.max(0, value - 0.12) * 6);

export default (canvas: HTMLCanvasElement, more = {}) =>
  world(canvas, {
    land: (x, z) => hills({ high: 0.8, seed: 4 })(x, z) * Math.min(1, Math.hypot(x - 0.6, z - 0.6) / 4),
    ground: "red",
    light: "sunset",
    back: ["#4f8a9c", "#16243f"],
    value: 0.6,
    place: [
      cliff([3.6, 5.2, 2.8], { at: [-3.9, -4.1], turn: 0.4 }),
      cliff([2.4, 3.4, 2.2], { at: [-0.9, -4.7], turn: 1.2 }),
      cliff([1.7, 2.1, 1.6], { at: [4.6, -4.4], turn: 2 }),
      round([[0, 0], [2.1, 0], [2, 0.28], [0, 0.28]], { at: [0.6, 0.6] }),
      round([[0, 0.28], [1.1, 0.28], [1.05, 0.42], [0, 0.42]], { at: [0.6, 0.6], of: "#d9d4cc" }),
      ...[[-1.4, 0.1], [-0.9, 0.1], [-1.4, 0.6], [-0.9, 0.6]].map(([x, z]) =>
        block([0.09, 4, 0.09], { at: [x!, z!], lift: 0.2, of: STEEL })),
      ...[0.9, 1.6, 2.3, 3, 3.7].map((lift) => block([0.62, 0.07, 0.62], { at: [-1.15, 0.35], lift, of: STEEL })),
      block([1, 0.12, 0.2], { at: [-0.5, 0.4], lift: 2.3, of: STEEL }),
      icon("rocket", { at: [0.6, 0.6], lift: 0.5, tall: 2.9, moves: (value) => ({ y: up(value) }) }),
      round([[0, -1], [0.09, -0.75], [0.17, -0.45], [0.22, -0.15], [0.16, 0.04], [0, 0.1]], {
        at: [0.6, 0.6], lift: 0.55, of: "#ff8a2a", glow: lit,
        moves: (value, time) => ({ y: up(value), size: 0.01 + lit(value) * (1 + 0.12 * Math.sin(time * 31)) }),
      }),
      smoke({ at: [0.6, 0.6], lift: 0.3, size: 1.5, low: true, much: lit, color: "#f0ddcb" }),
      cacti([3.9, 2.6, 1.7], [-3.6, 2.9, 1.2], [4.7, -1.2, 0.8]),
      boulder([-4.6, 0.4, 0.6], [-3.9, 1.1, 0.3], [3.2, -3.2, 0.5], [2.2, 4.4, 0.42], [-1.6, 4.3, 0.3]),
      pebbles({ count: 90, clear: [0.6, 0.6, 2.2] }),
    ],
    ...more,
  });
