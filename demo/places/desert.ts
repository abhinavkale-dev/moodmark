// A launch pad in a red desert. The number is how far the launch has got.
import { birds, block, boulder, cacti, cliff, flag, folk, hills, icon, pebbles, round, smoke, world } from "moodmark/worlds";
import { BROWSER, DATABASE, FERN, MISO, PIP, SERVER } from "../characters";
import { HEAD } from "./drawings";

const STEEL = "#c8482f";
const up = (value: number) => Math.max(0, value - 0.25) ** 1.6 * 5.2;
const lit = (value: number) => Math.min(1, Math.max(0, value - 0.12) * 6);
const land = (x: number, z: number) => hills({ high: 0.8, seed: 4 })(x, z) * Math.min(1, Math.hypot(x - 0.6, z - 0.6) / 4);
// The crew works until the engine starts, and then the party does.
const crew = (job: "walk" | "dig" | "stand" | "wave") => (value: number) => (value < 0.15 ? job : "cheer");
// The truck goes back and forth along the front, and stays on the ground.
const drive = (_: number, time: number) => {
  const x = 1.6 - Math.cos(time * 0.4) * 1.6, back = Math.min(1, Math.max(0, 0.5 - Math.sin(time * 0.4) * 4));
  return { x, y: land(x - 4.6, 5.4) - land(-4.6, 5.4) + Math.abs(Math.sin(time * 9)) * 0.02, turn: back * Math.PI };
};

export default (canvas: HTMLCanvasElement, more = {}) =>
  world(canvas, {
    land,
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
      flag(HEAD, { at: [5, 1.4], tall: 2.4, color: "#ffd27a" }),
      icon("truck", { at: [-4.6, 5.4], tall: 0.85, moves: drive }),
      // Mission control.
      block([1.2, 0.5, 0.45], { at: [4.7, 4.6], of: "wood", turn: 0.6 }),
      icon("chart", { at: [4.85, 4.5], lift: 0.48, tall: 0.5, turn: 0.6 }),
      folk(BROWSER.svg, { at: [3.9, 4.7], does: crew("stand"), wears: "#f1ece0" }),
      folk(SERVER.svg, { path: [[-5, 2.2], [-4.6, 3.9], [-2.9, 3.7]], does: crew("walk"), holds: "box", wears: "#2f6bff" }),
      folk(DATABASE.svg, { at: [-2, 4.1], does: crew("dig"), wears: "#f2b33d" }),
      folk(PIP.svg, { at: [-1.15, 0.35], lift: 3.75, tall: 0.95, does: "wave", wears: "#f1ece0" }),
      folk(MISO.svg, { at: [2.2, 4.4], lift: 0.36, does: (value) => (value > 0.5 ? "cheer" : "sit"), wears: "#19a37b" }),
      // Someone who sleeps through all of it.
      folk(FERN.svg, { at: [4.8, 3], does: "sleep", wears: "#8a5cf0", turn: 0.8 }),
      folk(PIP.svg, { at: [0.1, 4.2], does: "dance", wears: "#ef5b4c", joins: 0.4 }),
      folk(FERN.svg, { at: [1.1, 4.6], does: "cheer", holds: "star", wears: "#2f6bff", joins: 0.6 }),
      folk(MISO.svg, { at: [-0.9, 4.1], does: "dance", wears: "#f2b33d", joins: 0.8 }),
      birds({ count: 3, high: 5.4, wide: 4.4, color: "#f0d9c4" }),
    ],
    ...more,
  });
