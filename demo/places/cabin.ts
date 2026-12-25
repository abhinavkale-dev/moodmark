// A cabin on a winter night. The number is how much of the day's work is done, and every bit turns on a light.
import { boulder, cabin, firs, hills, icon, lamp, smoke, world } from "moodmark/worlds";

const after = (start: number) => (value: number) => Math.min(1, Math.max(0, (value - start) * 8));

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
    ],
    ...more,
  });
