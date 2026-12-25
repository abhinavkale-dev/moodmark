// An island in the shape of any SVG. The number is savings: as they grow, the sea falls and the treasure shows.
import { boulder, driftwood, grass, icon, island, palms, pebbles, shrubs, world } from "moodmark/worlds";
import { HEAD } from "./drawings";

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
      driftwood({ at: [-0.2, 3.6], turn: 0.9 }),
      grass({ color: ["#7d8f3c", "#c2b765"] }),
      pebbles({ count: 50 }),
    ],
    ...more,
  });
