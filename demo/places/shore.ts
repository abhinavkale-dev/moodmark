// A quiet shore with an old painted wall. The number is how high the water stands.
import { boulder, driftwood, grass, pebbles, round, shore, shrubs, svg, tree, wall, world } from "moodmark/worlds";
import { MISO } from "../characters";
import { CAT, HEART, SPRAYED } from "./drawings";

const can = (paint: string, at: [number, number], lie = false) => {
  const where = { at, turn: lie ? 0.7 : 0.3, size: 1.2, tilt: lie ? Math.PI / 2 : 0, lift: lie ? 0.13 : 0 };
  return [
    round([[0, 0], [0.112, 0], [0.112, 0.335], [0, 0.335]], { ...where, of: paint }),
    round([[0, 0.335], [0.115, 0.335], [0.052, 0.415], [0.036, 0.475], [0, 0.49]], { ...where, of: "#c9ccd0", metal: true }),
  ];
};

export default (canvas: HTMLCanvasElement, more = {}) =>
  world(canvas, {
    land: shore(),
    water: (value) => -1.05 + value * 1.5,
    value: 0.7,
    place: [
      wall({
        at: [-1.48, -4.75], turn: 0, wide: 9, ruined: 0.4,
        art: [{ svg: CAT, box: [0.7, 1.35, 4.05, 3.9], drips: 16 }, { svg: SPRAYED, box: [6.6, 2.7, 1.25, 1.25] }],
      }),
      tree({ at: [3.7, -3.1] }),
      svg(MISO.svg, { at: [0.35, -1.75], turn: 0.42, body: true, fat: 0.76 }),
      svg(HEART, { at: [2.35, 2.75], turn: 0.75, tall: 1.35, floats: true }),
      ...can("#fff3da", [-1.55, -2]), ...can("#ffe08a", [-1.95, -1.6]), ...can("#ff9fb2", [1.35, -1.1], true),
      boulder([2, -3.3, 0.36], [2.75, -2.7, 0.24], [-4.4, 2.6, 0.62], [-3.55, 3.2, 0.32], [4.9, 2.1, 0.46], [1.1, 3.9, 0.42]),
      shrubs([-5.1, -3.7, 1], [4.9, -0.9, 1], [-5.35, 1.2, 0.7], [-2.6, 2.2, 0.55], [1.75, -4.1, 0.7]),
      driftwood({ at: [-3, 3.3], turn: -0.35 }),
      grass({ clear: [0.4, -1.9, 0.75], rows: [[[-5.6, -4.6], [2.2, -4.6]]] }),
      pebbles({ count: 70, clear: [0.4, -1.9, 0.8] }),
    ],
    ...more,
  });
