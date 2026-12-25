// An island in the shape of any SVG. The number is savings: as they grow, the sea falls and the treasure shows.
import { birds, block, boat, boulder, crabs, fish, flag, folk, grass, icon, island, palms, pebbles, round, shrubs, svg, world } from "moodmark/worlds";
import { FERN, MISO, PIP } from "../characters";
import { BALL, HEAD } from "./drawings";

export default (canvas: HTMLCanvasElement, more = {}) =>
  world(canvas, {
    land: island(HEAD, { high: 0.8, wide: 10 }),
    ground: "sand",
    light: "noon",
    water: (value) => 0.3 - value * 1.65,
    sea: "#35c3d0",
    value: 0.35,
    view: { up: 0.62 },
    place: [
      palms([-0.6, -3.1, 3], [-1.2, -2.7, 2.2], [-3.1, 1.9, 2.4], [3.4, -0.6, 2.6]),
      icon("trophy", { at: [4.2, 4.3], tall: 1.2, turn: 0.6 }),
      ...([[4.9, 5.2], [3.2, 5.1], [5.3, 3.5]] as const).map(([x, z], i) =>
        icon("coin", { at: [x, z], tall: 0.6, turn: i * 1.3, tilt: 0.3 })),
      boulder([-1.4, 3.6, 0.36], [-0.8, 3.9, 0.22], [-5, 4.6, 0.6], [5.1, -4.8, 0.5]),
      shrubs([-1.7, -2.2, 0.6], [2.9, -1, 0.6], [0.2, 0.3, 0.6], [-2.6, 2.4, 0.5]),
      flag(HEAD, { at: [0.9, -4.2], tall: 2.6, color: "#fff4dc" }),
      // A pier to fish from.
      block([0.8, 0.12, 2.1], { at: [-1.2, 4.9], lift: 0.25, of: "wood" }),
      ...([[-1.62, 5.7], [-0.78, 5.7]] as const).map(([x, z]) => round([[0, -0.3], [0.07, -0.3], [0.07, 1.5], [0, 1.5]], { at: [x, z], of: "wood" })),
      folk(PIP.svg, { at: [-1.2, 5.5], lift: 0.95, does: "fish", wears: "#2f6bff", turn: 0.35 }),
      // Someone asleep in the shade.
      round([[0, 0], [0.03, 0], [0.03, 1.7], [0, 1.72]], { at: [3.9, 1.2], of: "#f4eee0", tilt: 0.1, lean: -0.14 }),
      round([[0, 1.45], [0.95, 1.18], [0.97, 1.2], [0.55, 1.5], [0.2, 1.62], [0, 1.64]], { at: [3.9, 1.2], of: "#ef4f45", tilt: 0.1, lean: -0.14 }),
      round([[0, 1.6], [0.36, 1.585], [0.2, 1.65], [0, 1.68]], { at: [3.9, 1.2], of: "#fff6e4", tilt: 0.1, lean: -0.14 }),
      block([0.75, 0.05, 1.4], { at: [3.1, 2.25], of: "#38b6c9", turn: 0.7, lift: 0.04 }),
      folk(FERN.svg, { at: [3.45, 2.65], does: "sleep", wears: "#f2b33d", turn: 0.7, lift: 0.08 }),
      // A fire, and someone keeping warm.
      ...[0, 1.05, 2.1].map((turn) => block([0.12, 0.11, 0.72], { at: [0.4, 3.9], of: "wood", turn })),
      icon("fire", { at: [0.4, 3.9], lift: 0.06, tall: 0.62, turn: 0.6, moves: (_, t) => ({ size: 1 + Math.sin(t * 11) * 0.07 + Math.sin(t * 17) * 0.04, tilt: Math.sin(t * 7) * 0.09 }) }),
      folk(MISO.svg, { at: [-0.4, 3.5], does: "sit", wears: "#19a37b", turn: 0.9 }),
      // Everyone else. More of them turn up as the savings grow.
      folk(MISO.svg, { path: [[-2.4, 3.3], [-0.4, 2.7], [0.7, 1.4], [-0.2, 2.2]], wears: "#f2b33d" }),
      folk(FERN.svg, { at: [2.7, 3.9], does: (value) => (value > 0.9 ? "cheer" : "dig"), wears: "#ef5b4c", turn: 0.7 }),
      folk(PIP.svg, { at: [-3.4, -0.4], does: "wave", wears: "#19a37b", turn: 0.7 }),
      svg(BALL, { at: [1.7, 2.2], tall: 0.42, fat: 1, moves: (_, t) => { const k = Math.abs(((t * 0.9) % 2) - 1), hop = Math.abs(Math.sin(t * 0.9 * Math.PI)); return { x: (k - 0.5) * 0.9, z: (0.5 - k) * 0.6, y: 0.25 + hop * 0.9, turn: t * 3 }; } }),
      folk(PIP.svg, { at: [1, 2.95], does: "dance", wears: "#8a5cf0", turn: 0.9 }),
      folk(MISO.svg, { at: [2.35, 1.45], does: "dance", wears: "#ef5b4c", turn: 0.3 }),
      folk(FERN.svg, { at: [0.75, -0.5], does: "cheer", wears: "#2f6bff", joins: 0.5 }),
      folk(PIP.svg, { at: [1.7, 4.4], does: "cheer", holds: "coin", wears: "#19a37b", joins: 0.7 }),
      folk(MISO.svg, { at: [3.7, 3.5], does: "cheer", wears: "#f1ece0", joins: 0.9 }),
      crabs([1.9, 5], [-2.8, 4.1, 0.9], [4.7, 0.6]),
      boat({ path: [[5, -3.4], [5.2, -1.5], [4.6, -4.8], [3.6, -5]], sail: HEAD, crew: [PIP.svg, FERN.svg], long: 2.5 }),
      fish({ at: [-2.6, 5], count: 3 }),
      birds({ count: 4 }),
      grass({ color: ["#7d8f3c", "#c2b765"] }),
      pebbles({ count: 50 }),
    ],
    ...more,
  });
