import type { Drawing, Pose } from "./icon-engine.js";

const { sin, cos, exp, PI, min, max } = Math;
const clamp = (v: number) => min(1, max(0, v)), part = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
/** Speeds up, then slows down. */ const glide = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
/** Shoots a little past, then settles. */ const spring = (u: number) => 1 - exp(-6.5 * u) * cos(u * 11) * (1 - u);
/** Up and back down again, once. */ const arc = (u: number) => sin(clamp(u) * PI);
/** How a thing shakes after a knock at `at`. */
const ring = (t: number, at: number, fast: number, slow = 5) => (t < at ? 0 : exp(-(t - at) * slow) * sin((t - at) * fast));
/** Squashed by `hard` when something lands at `at`. */
const land = (t: number, at: number, hard: number) => { const w = t < at ? 0 : hard * exp(-(t - at) * 7) * sin((t - at) * 20); return { sy: 1 - w, sx: 1 + w * 0.55 }; };
const HEART = "M50 91C22 72 5 55 5 34C5 19 16 9 29 9C38 9 46 14 50 22C54 14 62 9 71 9C84 9 95 19 95 34C95 55 78 72 50 91Z";
const SMALL = "M50 64C42 58 37 53 37 47C37 43 40 40 44 40C47 40 49 42 50 44C51 42 53 40 56 40C60 40 63 43 63 47C63 53 58 58 50 64Z";
const circle = (r: number, turn: 1 | -1 = 1) => { const c = r * 0.5523 * turn, q = r * turn; return `M${50 + r} 50C${50 + r} ${50 + c} ${50 + r * 0.5523} ${50 + q} 50 ${50 + q}C${50 - r * 0.5523} ${50 + q} ${50 - r} ${50 + c} ${50 - r} 50C${50 - r} ${50 - c} ${50 - r * 0.5523} ${50 - q} 50 ${50 - q}C${50 + r * 0.5523} ${50 - q} ${50 + r} ${50 - c} ${50 + r} 50Z`; };
const cog = (teeth: number, big: number, small: number, hole: number) => { let d = ""; for (let i = 0; i < teeth; i++) for (const [r, a] of [[small, -0.33], [big, -0.19], [big, 0.19], [small, 0.33]] as const) { const w = ((i + a) / teeth) * 2 * PI; d += `${d ? "L" : "M"}${(50 + r * sin(w)).toFixed(2)} ${(50 - r * cos(w)).toFixed(2)}`; } return `${d}Z${circle(hole, -1)}`; };
/** A tube from one point to another, `z` in front of the middle. */
const line = (x1: number, y1: number, x2: number, y2: number, thick: number, z = 0) => ({ rod: [thick, Math.hypot(x2 - x1, y2 - y1) / 2], at: [(x1 + x2) / 2, (y1 + y2) / 2, z], turn: [0, 0, Math.atan2(y2 - y1, x2 - x1)] }) as const;
const rect = (x1: number, y1: number, x2: number, y2: number, r: number) => `M${x1 + r} ${y1}L${x2 - r} ${y1}Q${x2} ${y1} ${x2} ${y1 + r}L${x2} ${y2 - r}Q${x2} ${y2} ${x2 - r} ${y2}L${x1 + r} ${y2}Q${x1} ${y2} ${x1} ${y2 - r}L${x1} ${y1 + r}Q${x1} ${y1} ${x1 + r} ${y1}Z`;
/** A star whose tips are rounded by `soft`, 0 to 0.5. */
const star = (tips: number, big: number, small: number, soft: number) => { const at = (r: number, i: number) => [50 + r * sin((i * PI) / tips), 50 - r * cos((i * PI) / tips)] as const; let d = ""; for (let i = 0; i < tips * 2; i += 2) { const [a, tip, b] = [at(small, i - 1), at(big, i), at(small, i + 1)], near = (v: readonly [number, number]) => `${(tip[0] + (v[0] - tip[0]) * soft).toFixed(2)} ${(tip[1] + (v[1] - tip[1]) * soft).toFixed(2)}`; d += `${d ? "L" : "M"}${near(a)}Q${tip[0].toFixed(2)} ${tip[1].toFixed(2)} ${near(b)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`; } return `${d}Z`; };
/** Shrinks away until `gone`, then springs back between `from` and `to`. */
const pop = (t: number, gone: number, from: number, to: number) => (t < gone ? 1 - part(t, 0, gone) : spring(part(t, from, to)));

const DAYS = [[-0.45, 0.05], [0, 0.05], [0.45, 0.05], [-0.45, -0.33], [0, -0.33], [-0.45, -0.71], [0, -0.71]] as const;

export const ICONS = {
  bell: {
    colors: { main: "#ffc019", alert: "#ff3b4e" }, lift: 0.1, seconds: 1.9, pivots: { bell: [0, 0.86, 0], clapper: [0, 0.7, 0], alert: [0.5, 0.52, 0.5] },
    parts: [
      { group: "bell", color: "main", spin: "M50 8C36 8 27 19 26 35C25 50 23 58 16 65C11 70 13 78 21 78L79 78C87 78 89 70 84 65C77 58 75 50 74 35C73 19 64 8 50 8Z" },
      { group: "bell", color: "deep", ring: [0.13, 0.055], at: [0, 0.92, 0] },
      { group: "clapper", color: "deep", ball: 0.23, at: [0, -0.62, 0] },
      { group: "alert", color: "alert", ball: 0.23, at: [0.5, 0.52, 0.5] },
    ],
    move: (t) => { const quiet = 1 - glide(part(t, 1.2, 1.9)), s = 0.5 * ring(t, 0, 17, 2.4) * quiet; return { bell: { rz: s }, clapper: { rz: -0.55 * ring(t, 0.07, 17, 2.2) * quiet }, alert: { s: t < 0.14 ? 1 - part(t, 0, 0.14) : spring(part(t, 0.34, 1.2)) } }; },
  },
  bag: {
    colors: { main: "#ff6b4a", item: "#ffd23f" }, seconds: 1.6, pivots: { item: [0, 0.1, 0], handle: [0, 0.34, 0] },
    parts: [
      { color: "main", push: "M24 33L76 33Q83 33 84 40L89 91Q90 100 81 100L19 100Q10 100 11 91L16 40Q17 33 24 33Z", deep: 0.38, round: 0.09 },
      { color: "deep", box: [0.46, 0.02, 0.27], at: [0, 0.335, 0], round: 0.02, matte: true },
      { group: "handle", color: "deep", arch: [0.27, 0.055, 0.34], at: [0, 0.5, 0.31] },
      { group: "handle", color: "deep", arch: [0.27, 0.055, 0.34], at: [0, 0.5, -0.31] },
      { group: "item", color: "item", ball: 0.23, at: [0, 0.02, 0] },
    ],
    move: (t) => ({ item: { y: t < 0.5 ? 1.05 * (1 - part(t, 0.16, 0.5) ** 2) : 0, s: min(1, t / 0.16) }, all: land(t, 0.42, 0.26), handle: { rx: 0.2 * ring(t, 0.42, 18, 4) * (1 - part(t, 1.2, 1.6)) } }),
  },
  heart: {
    colors: { main: "#ff3d68" }, lift: 0.08, seconds: 1.5, pivots: { all: [0, 0, 0], one: [-0.62, 0.62, 0.2], two: [0.66, 0.5, 0.2] },
    parts: [
      { color: "main", push: HEART, deep: 0.1, puff: 0.34, round: 0.1 },
      { group: "one", color: "main", push: SMALL, deep: 0.05, puff: 0.06, round: 0.05, at: [-0.62, 0.62, 0] },
      { group: "two", color: "main", push: SMALL, deep: 0.05, puff: 0.06, round: 0.05, at: [0.66, 0.5, 0] },
    ],
    move: (t) => { const beat = 0.16 * arc(part(t, 0, 0.2)) + 0.24 * arc(part(t, 0.24, 0.54)) - 0.05 * arc(part(t, 0.54, 0.8)), fly = (at: number, side: number): Pose => { const u = part(t, at, at + 0.95); return { s: arc(u) * 1.15, y: 0.62 * u, x: side * 0.22 * u, rz: -side * 0.5 * u }; }; return { all: { s: 1 + beat, ry: -0.35 * arc(part(t, 0.24, 1)) }, one: fly(0.3, -1), two: fly(0.42, 1) }; },
  },
  lock: {
    colors: { main: "#3b7bff", steel: "#e4e9f3", ink: "#142a63" }, seconds: 1.9, pivots: { shackle: [0.38, 0, 0] },
    parts: [
      { color: "main", box: [0.74, 0.56, 0.36], round: 0.17, at: [0, -0.44, 0] },
      { group: "shackle", color: "steel", arch: [0.38, 0.125, 0.6], at: [0, 0.42, 0] },
      { color: "ink", disc: [0.13, 0.03], at: [0, -0.36, 0.355], round: 0.02 },
      { color: "ink", box: [0.055, 0.15, 0.03], at: [0, -0.52, 0.355], round: 0.02 },
    ],
    move: (t) => { const up = t < 1.12 ? spring(part(t, 0.05, 0.75)) : 1 - part(t, 1.12, 1.24) ** 2, turn = glide(part(t, 0.24, 0.62)) * (1 - glide(part(t, 0.8, 1.1))); return { shackle: { y: 0.4 * up, ry: 0.95 * turn }, all: { ...land(t, 1.24, 0.17) } }; },
  },
  house: {
    colors: { main: "#ff5d4d", wall: "#fff3df", door: "#2f7de1", glass: "#ffd45c", ink: "#8d5a3a", smoke: "#ffffff" }, size: 0.88, seconds: 2.2, pivots: { door: [-0.4, -0.6, 0.6], glass: [0.32, -0.32, 0.6], p1: [0.42, 0.95, -0.15], p2: [0.42, 0.95, -0.15] },
    parts: [
      { color: "wall", push: "M16 44L50 16L84 44L84 96Q84 100 80 100L20 100Q16 100 16 96Z", deep: 0.56, round: 0.04, matte: true },
      { color: "main", box: [0.68, 0.085, 0.72], at: [-0.435, 0.4, 0], turn: [0, 0, 0.69], round: 0.07 },
      { color: "main", box: [0.68, 0.085, 0.72], at: [0.435, 0.4, 0], turn: [0, 0, -0.69], round: 0.07 },
      { color: "ink", box: [0.13, 0.3, 0.13], at: [0.42, 0.62, -0.15], round: 0.03, matte: true },
      { group: "door", color: "door", box: [0.2, 0.33, 0.045], at: [-0.2, -0.64, 0.58], round: 0.04 },
      { group: "door", color: "glass", ball: 0.04, at: [-0.07, -0.64, 0.64] },
      { color: "ink", box: [0.19, 0.32, 0.01], at: [-0.2, -0.65, 0.56], round: 0.01, matte: true },
      { group: "glass", color: "glass", box: [0.19, 0.19, 0.03], at: [0.35, -0.42, 0.565], round: 0.03 },
      { color: "wall", box: [0.02, 0.19, 0.03], at: [0.35, -0.42, 0.585], round: 0.01, matte: true },
      { color: "wall", box: [0.19, 0.02, 0.03], at: [0.35, -0.42, 0.585], round: 0.01, matte: true },
      { group: "p1", color: "smoke", ball: 0.2, at: [0.42, 0.95, -0.15], matte: true },
      { group: "p2", color: "smoke", ball: 0.16, at: [0.42, 0.95, -0.15], matte: true },
    ],
    move: (t) => { const puff = (at: number): Pose => { const u = part(t, at, at + 0.95); return { s: arc(u ** 0.7) * 1.2, y: 0.34 * u - 0.1, x: 0.2 * u * u }; }; return { door: { ry: -1.5 * (t < 1.35 ? spring(part(t, 0.05, 0.95)) : 1 - part(t, 1.35, 1.62) ** 2) }, glass: { glow: 0.5 * arc(part(t, 0.15, 1.7)) }, all: land(t, 1.62, 0.07), p1: puff(0.25), p2: puff(0.75) }; },
  },
  camera: {
    colors: { main: "#8b5cf6", ink: "#231a3d", glass: "#5fd4ff", white: "#ffffff", flash: "#fff3b8" }, lift: -0.2, seconds: 1.5, pivots: { lens: [0, -0.2, 0.3], flash: [0.66, 0.2, 0.34], button: [-0.5, 0.6, 0] },
    parts: [
      { color: "main", box: [0.95, 0.6, 0.34], round: 0.16, at: [0, -0.2, 0] },
      { color: "main", box: [0.36, 0.2, 0.26], round: 0.09, at: [0.06, 0.4, 0] },
      { group: "button", color: "white", disc: [0.14, 0.09], at: [-0.58, 0.43, 0], turn: [PI / 2, 0, 0], round: 0.03 },
      { group: "lens", color: "white", disc: [0.44, 0.16], at: [0, -0.22, 0.4], round: 0.05 },
      { group: "lens", color: "ink", disc: [0.34, 0.03], at: [0, -0.22, 0.56], round: 0.02 },
      { group: "lens", color: "glass", ball: 0.24, at: [0, -0.22, 0.44] },
      { group: "flash", color: "flash", box: [0.13, 0.08, 0.04], at: [0.66, 0.2, 0.34], round: 0.03 },
    ],
    move: (t) => ({ lens: { z: 0.2 * (t < 0.72 ? glide(part(t, 0, 0.32)) : 1 - glide(part(t, 0.95, 1.4))), rz: 0.9 * glide(part(t, 0, 0.32)) * (1 - glide(part(t, 0.95, 1.4))) }, button: { y: -0.08 * arc(part(t, 0.36, 0.6)) }, flash: { glow: 12 * arc(part(t, 0.44, 0.7)), s: 1 + 1.1 * arc(part(t, 0.44, 0.7)) }, all: { ...land(t, 0.46, 0.1), rx: -0.07 * ring(t, 0.46, 16, 6) } }),
  },
  rocket: {
    colors: { main: "#ff5a3c", hull: "#f5f7fc", glass: "#4cc3ff", fire: "#ffb52e", hot: "#fff1b0" }, lift: 0.16, seconds: 2, pivots: { all: [0, 0, 0], fire: [0, -0.62, 0] },
    parts: [
      { color: "hull", spin: "M50 2C63 14 69 32 69 50C69 63 66 73 62 80Q61 82 58 82L42 82Q39 82 38 80C34 73 31 63 31 50C31 32 37 14 50 2Z" },
      { color: "main", spin: "M50 0C57 6 62 14 65 23.5Q50 27 35 23.5C38 14 43 6 50 0Z" },
      { color: "main", push: "M66 52Q84 62 88 84Q89 92 82 88Q74 82 62 80Z", deep: 0.06, round: 0.05 },
      { color: "main", push: "M34 52Q16 62 12 84Q11 92 18 88Q26 82 38 80Z", deep: 0.06, round: 0.05 },
      { color: "main", push: "M66 52Q84 62 88 84Q89 92 82 88Q74 82 62 80Z", deep: 0.06, round: 0.05, turn: [0, -PI / 2, 0] },
      { color: "main", ring: [0.17, 0.05], at: [0, 0.14, 0.37] }, { color: "glass", ball: 0.17, at: [0, 0.14, 0.29] },
      { color: "deep", disc: [0.2, 0.07], at: [0, -0.68, 0], turn: [PI / 2, 0, 0], round: 0.04 },
      { group: "fire", color: "fire", spin: "M50 98C43 91 39 87 39 82Q39 76 50 76Q61 76 61 82C61 87 57 91 50 98Z", matte: true, glow: 0.8 },
    ],
    move: (t) => { const up = part(t, 0.42, 0.86), back = part(t, 0.98, 1.75), hum = 0.02 * sin(t * 70) * part(t, 0.05, 0.4) * (1 - part(t, 0.42, 0.6)); return { all: { y: t < 0.42 ? -0.16 * glide(part(t, 0, 0.36)) : t < 0.98 ? -0.16 + 3.4 * up * up : -3 * (1 - spring(back)) , x: hum, ry: 2 * PI * glide(part(t, 0.98, 2)), sy: 1 + 0.2 * up * (1 - back), sx: 1 - 0.1 * up * (1 - back) }, fire: { sy: 1 + 0.9 * part(t, 0.05, 0.4) * (1 - glide(part(t, 1.1, 1.8))) + 0.12 * sin(t * 48) * arc(part(t, 0, 1.8)) } }; },
  },
  calendar: {
    colors: { main: "#ff4d5e", paper: "#ffffff", ink: "#c9cfdd", steel: "#59627a" }, seconds: 1.7, pivots: { page: [0, 0.42, 0.2], day: [0.45, -0.33, 0.2] },
    parts: [
      { color: "ink", box: [0.84, 0.86, 0.13], round: 0.12, at: [0, -0.14, 0], matte: true },
      { color: "paper", box: [0.84, 0.86, 0.06], round: 0.06, at: [0, -0.14, 0.12], matte: true },
      { color: "main", box: [0.87, 0.25, 0.2], round: 0.12, at: [0, 0.5, 0.02] },
      ...[-0.42, 0.42].map((x) => ({ color: "steel", arch: [0.09, 0.045, 0.1], at: [x, 0.76, 0.02], turn: [0, PI / 2, 0] }) as const),
      ...DAYS.map(([x, y]) => ({ color: "ink", box: [0.13, 0.11, 0.03], at: [x, y, 0.185], round: 0.03, matte: true }) as const),
      { group: "day", color: "main", box: [0.16, 0.14, 0.05], at: [0.45, -0.33, 0.2], round: 0.05 },
      { group: "page", color: "paper", box: [0.82, 0.68, 0.012], at: [0, -0.3, 0.26], round: 0.012, matte: true },
      ...DAYS.map(([x, y]) => ({ group: "page", color: "ink", box: [0.13, 0.11, 0.02], at: [x, y, 0.27], round: 0.02, matte: true }) as const),
      { group: "page", color: "main", box: [0.16, 0.14, 0.03], at: [0.45, -0.33, 0.27], round: 0.03 },
    ],
    move: (t) => ({ page: { rx: -2.9 * glide(part(t, 0, 0.7)), s: t <= 0 || t >= 0.7 ? 0 : 1 - 0.75 * part(t, 0.35, 0.7) ** 2 }, day: { s: t < 0.02 ? 1 : spring(part(t, 0.4, 1.4)) }, all: land(t, 0.5, 0.07) }),
  },
  mail: {
    colors: { main: "#2aa8ff", paper: "#ffffff", ink: "#c5d0e2", alert: "#ff4d5e" }, lift: -0.13, seconds: 2, pivots: { flap: [0, 0.46, 0.12], letter: [0, 0, 0] },
    parts: [
      { color: "deep", box: [0.96, 0.66, 0.05], round: 0.05, at: [0, -0.18, -0.13] },
      { group: "letter", color: "paper", box: [0.8, 0.54, 0.03], round: 0.03, at: [0, -0.2, 0], matte: true },
      { group: "letter", color: "ink", box: [0.5, 0.035, 0.02], round: 0.02, at: [-0.16, 0.14, 0.03], matte: true },
      { group: "letter", color: "ink", box: [0.62, 0.035, 0.02], round: 0.02, at: [-0.04, 0, 0.03], matte: true },
      { group: "letter", color: "alert", push: SMALL, deep: 0.05, round: 0.04, at: [0.5, 0.1, 0.03] },
      { color: "main", push: "M2 30Q2 25 7 28L45 55Q50 58 55 55L93 28Q98 25 98 30L98 86Q98 92 92 92L8 92Q2 92 2 86Z", deep: 0.075, round: 0.05, at: [0, 0, 0.1] },
      { group: "flap", color: "main", push: "M8 27L92 27Q97 28 93 32L56 62Q50 66 44 62L7 32Q3 28 8 27Z", deep: 0.045, round: 0.04, at: [0, 0, 0.215] },
    ],
    move: (t) => { const open = glide(part(t, 0, 0.38)) * (1 - glide(part(t, 1.35, 1.72))), up = t < 1 ? spring(part(t, 0.3, 1.05)) : 1 - glide(part(t, 1, 1.4)); return { flap: { rx: -2.9 * open, z: -0.34 * open }, letter: { y: 0.62 * up }, all: land(t, 1.68, 0.09) }; },
  },
  bin: {
    colors: { main: "#22b573", paper: "#ffffff" }, size: 0.84, seconds: 1.7, pivots: { lid: [-0.62, 0.5, 0], ball: [0, 0.2, 0] },
    parts: [
      { color: "main", spin: "M19 32L81 32Q84 32 83.5 36L78 94Q77 100 71 100L29 100Q23 100 22 94L16.5 36Q16 32 19 32Z" },
      { color: "deep", disc: [0.55, 0.012], at: [0, 0.362, 0], turn: [PI / 2, 0, 0], round: 0.01, matte: true },
      ...[-0.9, -0.45, 0, 0.45, 0.9, 1.35].map((a) => ({ color: "deep", rod: [0.035, 0.36], at: [sin(a) * 0.605, -0.33, cos(a) * 0.605], turn: [0.095, a, PI / 2] }) as const),
      { group: "lid", color: "main", disc: [0.76, 0.075], at: [0, 0.46, 0], turn: [PI / 2, 0, 0], round: 0.06 },
      { group: "lid", color: "deep", arch: [0.16, 0.05, 0.04], at: [0, 0.56, 0] },
      { group: "ball", color: "paper", ball: 0.2, at: [0, 0, 0], matte: true },
    ],
    move: (t) => ({ lid: { rz: 0.95 * (t < 0.8 ? spring(part(t, 0, 0.7)) : 1 - part(t, 0.8, 1) ** 2) }, ball: { s: part(t, 0.06, 0.22), y: t < 0.72 ? 1.3 * (1 - part(t, 0.26, 0.72) ** 2) : 0, x: 0.5 * (1 - part(t, 0.1, 0.72)), rz: 6 * t }, all: land(t, 1, 0.16) }),
  },
  search: {
    colors: { main: "#ff8a1f", glass: "#bfe9ff", handle: "#2b3350" }, lift: 0.05, seconds: 1.7, pivots: { all: [0, 0, 0] },
    parts: [
      { color: "main", ring: [0.56, 0.115], at: [-0.22, 0.28, 0] },
      { color: "glass", push: circle(27), deep: 0.02, puff: 0.16, round: 0.02, at: [-0.22, 0.28, 0] },
      { color: "#ffffff", rod: [0.035, 0.12], at: [-0.38, 0.47, 0.15], turn: [0, 0, 0.75] },
      { color: "main", rod: [0.09, 0.09], at: [0.3, -0.24, 0], turn: [0, 0, -PI / 4] },
      { color: "handle", rod: [0.15, 0.3], at: [0.6, -0.54, 0], turn: [0, 0, -PI / 4] },
    ],
    move: (t) => { const u = glide(part(t, 0, 1.25)), a = u * 2 * PI, k = arc(part(t, 0, 1.3)); return { all: { x: -0.3 * sin(a) * k, y: 0.24 * (1 - cos(a)) * k * 0.7, rz: 0.3 * sin(a) * k, ry: 0.35 * sin(a) * k, s: 1 + 0.12 * arc(part(t, 1.15, 1.65)) } }; },
  },
  settings: {
    colors: { main: "#5b6cff", second: "#ffb938" }, seconds: 1.9, pivots: { big: [-0.24, 0.2, 0], small: [0.56, -0.56, 0] },
    parts: [
      { group: "big", color: "main", push: cog(8, 37, 28, 11), deep: 0.17, round: 0.065, at: [-0.24, 0.2, 0] },
      { group: "small", color: "second", push: cog(6, 22, 14.5, 5.5), deep: 0.17, round: 0.055, at: [0.56, -0.56, 0], turn: [0, 0, 0.29] },
    ],
    move: (t) => { const u = glide(part(t, 0.12, 1.4)) - 0.045 * arc(part(t, 0, 0.24)) + 0.03 * ring(t, 1.4, 20, 8); return { big: { rz: (-u * PI) / 2 }, small: { rz: (u * PI * 2) / 3 } }; },
  },
  check: {
    colors: { main: "#22c263", white: "#ffffff" }, lift: 0.08, seconds: 1.4, pivots: { all: [0, 0, 0], tick: [0, -0.04, 0.2] },
    parts: [
      { color: "main", disc: [0.88, 0.22], round: 0.14 },
      { group: "tick", color: "white", ...line(-0.4, 0, -0.12, -0.29, 0.105, 0.24) }, { group: "tick", color: "white", ...line(-0.12, -0.29, 0.42, 0.3, 0.105, 0.24) },
    ],
    move: (t) => ({ all: { ry: 2 * PI * glide(part(t, 0, 0.8)), s: 1 - 0.12 * arc(part(t, 0, 0.5)) + 0.08 * arc(part(t, 0.55, 0.95)) }, tick: { s: pop(t, 0.12, 0.5, 1.4) } }),
  },
  warning: {
    colors: { main: "#ffb71b", ink: "#43290a" }, seconds: 1.4, pivots: { mark: [0, -0.5, 0.2] },
    parts: [
      { color: "main", push: "M50 8Q57 8 61 15L95 80Q101 96 86 96L14 96Q-1 96 5 80L39 15Q43 8 50 8Z", deep: 0.2, round: 0.12 },
      { group: "mark", color: "ink", box: [0.095, 0.27, 0.05], at: [0, 0.02, 0.2], round: 0.05 }, { group: "mark", color: "ink", disc: [0.11, 0.05], at: [0, -0.5, 0.2], round: 0.04 },
    ],
    move: (t) => { const quiet = 1 - part(t, 1, 1.4); return { all: { y: 0.16 * arc(part(t, 0, 0.3)), rz: 0.2 * ring(t, 0.1, 26, 3) * quiet, ...land(t, 0.3, 0.12) }, mark: { s: 1 + 0.3 * arc(part(t, 0.12, 0.6)) } }; },
  },
  star: {
    colors: { main: "#ffc21a" }, lift: 0.05, size: 0.9, seconds: 1.5, pivots: {},
    parts: [{ color: "main", push: star(5, 48, 25, 0.34), deep: 0.12, puff: 0.24, round: 0.1 }],
    move: (t) => { const up = part(t, 0.14, 0.78), dip = arc(part(t, 0, 0.2)), l = land(t, 0.78, 0.2); return { all: { y: 0.32 * arc(up), ry: 2 * PI * glide(part(t, 0.12, 0.95)), sx: l.sx + 0.08 * dip, sy: l.sy - 0.14 * dip } }; },
  },
  chat: {
    colors: { main: "#12b5a6", white: "#ffffff" }, seconds: 1.6, pivots: { all: [-0.5, -0.9, 0] },
    parts: [
      { color: "main", push: "M22 10L78 10Q96 10 96 28L96 60Q96 78 78 78L48 78L29 95Q22 99 22 91L22 78Q4 78 4 60L4 28Q4 10 22 10Z", deep: 0.22, round: 0.12 },
      ...[-0.42, 0, 0.42].map((x, i) => ({ group: `d${i}`, color: "white", ball: 0.13, at: [x, 0.12, 0.22] }) as const),
    ],
    move: (t) => { const hop = (i: number): Pose => ({ y: 0.24 * (arc(part(t, 0.15 + i * 0.11, 0.5 + i * 0.11)) + 0.7 * arc(part(t, 0.75 + i * 0.11, 1.1 + i * 0.11))) }); return { all: { s: 1 - 0.07 * arc(part(t, 0, 0.24)), rz: 0.05 * ring(t, 0.1, 12, 3) * (1 - part(t, 1.1, 1.6)) }, d0: hop(0), d1: hop(1), d2: hop(2) }; },
  },
  phone: {
    colors: { main: "#5b6cff", ink: "#20283d", white: "#ffffff", alert: "#ff4d5e" }, seconds: 1.8, pivots: { note: [0, 0.4, 0.14] },
    parts: [
      { color: "ink", push: rect(23, 1, 77, 99, 11), deep: 0.11, round: 0.06 }, { color: "main", push: rect(27, 5, 73, 95, 8), deep: 0.02, round: 0.015, at: [0, 0, 0.105] },
      ...[[-0.2, -0.12], [0.2, -0.12], [-0.2, -0.52], [0.2, -0.52]].map(([x, y]) => ({ color: "soft", box: [0.135, 0.135, 0.025], at: [x!, y!, 0.13], round: 0.025 }) as const),
      { group: "note", color: "white", box: [0.4, 0.17, 0.05], at: [0, 0.45, 0.19], round: 0.05 }, { group: "note", color: "alert", ball: 0.085, at: [-0.24, 0.45, 0.23] }, { group: "note", color: "#c5cbdc", ...line(-0.06, 0.45, 0.22, 0.45, 0.028, 0.24) },
    ],
    move: (t) => ({ all: { rz: 0.13 * ring(t, 0.3, 40, 3.2) * (1 - part(t, 1.2, 1.8)) }, note: { s: pop(t, 0.14, 0.3, 1.2), z: 0.16 * arc(part(t, 0.3, 1.3)) } }),
  },
  pin: {
    colors: { main: "#ff4d5e", white: "#ffffff", ground: "#ffc9ce" }, size: 0.88, seconds: 1.5, pivots: { pin: [0, -0.94, 0], ground: [0, -0.98, 0] },
    parts: [
      { group: "pin", color: "main", spin: "M50 2C71 2 85 17 85 36C85 58 62 76 53 95Q50 99 47 95C38 76 15 58 15 36C15 17 29 2 50 2Z" }, { group: "pin", color: "white", ball: 0.3, at: [0.17, 0.32, 0.44] },
      { group: "ground", color: "ground", ring: [0.36, 0.045], at: [0, -0.96, 0], turn: [PI / 2, 0, 0], matte: true },
    ],
    move: (t) => { const l = land(t, 0.55, 0.24); return { pin: { y: 0.42 * arc(part(t, 0.05, 0.55)), ry: 2 * PI * glide(part(t, 0.05, 0.75)), ...l }, ground: { s: 1 - 0.45 * arc(part(t, 0.05, 0.55)) + 0.5 * arc(part(t, 0.55, 1.05)) } }; },
  },
  clock: {
    colors: { main: "#ff6257", white: "#ffffff", ink: "#2b3350", steel: "#ffd15c" }, seconds: 2, pivots: { all: [0, -0.9, 0], hour: [0, -0.1, 0.3], minute: [0, -0.1, 0.3], bells: [0, 0.6, 0] },
    parts: [
      { color: "main", disc: [0.76, 0.26], at: [0, -0.1, 0], round: 0.12 }, { color: "white", disc: [0.6, 0.03], at: [0, -0.1, 0.255], round: 0.03, matte: true },
      { color: "ink", ...line(-0.42, -0.72, -0.56, -0.92, 0.08) }, { color: "ink", ...line(0.42, -0.72, 0.56, -0.92, 0.08) },
      { group: "bells", color: "steel", ball: 0.24, at: [-0.5, 0.6, 0] }, { group: "bells", color: "steel", ball: 0.24, at: [0.5, 0.6, 0] }, { color: "ink", arch: [0.2, 0.05, 0.12], at: [0, 0.72, 0] },
      ...[0, 1, 2, 3].map((i) => ({ color: "#c5cbdc", ball: 0.04, at: [0.48 * sin((i * PI) / 2), -0.1 + 0.48 * cos((i * PI) / 2), 0.28] }) as const),
      { group: "minute", color: "ink", ...line(0, -0.1, 0, 0.28, 0.045, 0.32) }, { group: "hour", color: "ink", ...line(0, -0.1, 0.25, -0.1, 0.05, 0.31) }, { color: "main", ball: 0.08, at: [0, -0.1, 0.31] },
    ],
    move: (t) => { const loud = arc(part(t, 0.65, 1.6)); return { minute: { rz: -4 * PI * glide(part(t, 0, 0.85)) }, hour: { rz: -2 * PI * glide(part(t, 0, 0.85)) }, all: { rz: 0.09 * sin(t * 58) * loud, y: 0.07 * loud }, bells: { x: 0.05 * sin(t * 80) * loud } }; },
  },
  gift: {
    colors: { main: "#ff4d8d", ribbon: "#ffd23f", star: "#5fd4ff" }, size: 0.86, seconds: 2, pivots: { lid: [-0.8, 0.14, 0], star: [0, 0.1, 0] },
    parts: [
      { color: "main", box: [0.74, 0.5, 0.62], at: [0, -0.49, 0], round: 0.06 }, { color: "ribbon", box: [0.15, 0.5, 0.635], at: [0, -0.49, 0], round: 0.02 }, { color: "ribbon", box: [0.755, 0.5, 0.14], at: [0, -0.49, 0], round: 0.02 },
      { color: "deep", box: [0.68, 0.01, 0.56], at: [0, 0.022, 0], round: 0.01, matte: true },
      { group: "star", color: "star", push: star(5, 24, 12.5, 0.34), deep: 0.07, round: 0.05, at: [0, -0.2, 0] },
      { group: "lid", color: "main", box: [0.83, 0.15, 0.71], at: [0, 0.16, 0], round: 0.07 }, { group: "lid", color: "ribbon", box: [0.15, 0.16, 0.725], at: [0, 0.16, 0], round: 0.02 }, { group: "lid", color: "ribbon", box: [0.845, 0.16, 0.14], at: [0, 0.16, 0], round: 0.02 },
      { group: "lid", color: "ribbon", ring: [0.18, 0.075], at: [-0.22, 0.5, 0], turn: [0, 0.3, 0] }, { group: "lid", color: "ribbon", ring: [0.18, 0.075], at: [0.22, 0.5, 0], turn: [0, -0.3, 0] }, { group: "lid", color: "ribbon", ball: 0.12, at: [0, 0.4, 0] },
    ],
    move: (t) => { const open = t < 1.2 ? spring(part(t, 0.1, 0.85)) : 1 - part(t, 1.2, 1.48) ** 2, up = t < 0.9 ? spring(part(t, 0.22, 0.9)) : 1 - glide(part(t, 0.95, 1.35)); return { lid: { rz: 0.85 * open }, star: { y: 0.85 * up, x: 0.25 * up, ry: 2 * PI * glide(part(t, 0.2, 1.2)) }, all: land(t, 1.48, 0.15) }; },
  },
  cart: {
    colors: { main: "#ff7a2f", ink: "#2b3350", item: "#ffd23f", second: "#22c263" }, size: 0.92, seconds: 1.9, pivots: { w1: [-0.32, -0.82, 0], w2: [0.5, -0.82, 0], items: [0.1, 0.3, 0] },
    parts: [
      { color: "main", push: "M18 32L93 32Q98 32 97 37L89 67Q88 72 83 72L31 72Q26 72 25 67L15 37Q14 32 18 32Z", deep: 0.42, round: 0.07 }, { color: "deep", box: [0.74, 0.012, 0.35], at: [0.1, 0.36, 0], round: 0.01, matte: true },
      ...[-0.12, 0.14, 0.4].map((x) => ({ color: "deep", ...line(x, 0.14, x, -0.22, 0.03, 0.42) }) as const),
      { group: "items", color: "item", box: [0.2, 0.26, 0.2], at: [-0.12, 0.46, 0], turn: [0, 0.3, 0.12], round: 0.05 }, { group: "items", color: "second", ball: 0.23, at: [0.4, 0.44, 0.04] },
      { color: "ink", ...line(-0.92, 0.62, -0.64, 0.5, 0.06, 0) }, { color: "ink", ...line(-0.64, 0.5, -0.36, -0.62, 0.05, 0) }, { color: "ink", ...line(-0.36, -0.6, 0.56, -0.6, 0.055, 0) },
      ...[0.3, -0.3].flatMap((z) => [{ group: "w1", color: "ink", disc: [0.16, 0.055], at: [-0.32, -0.82, z], round: 0.03 }, { group: "w2", color: "ink", disc: [0.16, 0.055], at: [0.5, -0.82, z], round: 0.03 }, { group: "w1", color: "#c5cbdc", ball: 0.06, at: [-0.32, -0.76, z + 0.05] }, { group: "w2", color: "#c5cbdc", ball: 0.06, at: [0.5, -0.76, z + 0.05] }] as const),
    ],
    move: (t) => { const x = -0.2 * glide(part(t, 0, 0.35)) + 0.42 * glide(part(t, 0.35, 0.85)) - 0.22 * glide(part(t, 1.05, 1.6)), w = { rz: -x / 0.16 }; return { all: { x, rz: -0.09 * arc(part(t, 0.3, 0.7)) + 0.07 * ring(t, 0.8, 16, 5) * (1 - part(t, 1.4, 1.9)) }, w1: w, w2: w, items: { y: 0.22 * arc(part(t, 0.72, 1.12)) } }; },
  },
  card: {
    colors: { main: "#6a5cff", ink: "#1d2140", chip: "#ffcf4a", white: "#ffffff" }, lift: -0.08, seconds: 1.6, pivots: { all: [0, 0, 0] },
    parts: [
      { color: "main", push: rect(2, 19, 98, 81, 9), deep: 0.07, round: 0.04 }, { color: "ink", box: [0.95, 0.11, 0.01], at: [0, 0.34, -0.065], round: 0.01 },
      { color: "chip", box: [0.15, 0.12, 0.03], at: [-0.62, 0.12, 0.07], round: 0.03 },
      ...[-0.66, -0.3, 0.06].map((x) => ({ color: "white", ...line(x - 0.08, -0.2, x + 0.1, -0.2, 0.03, 0.07) }) as const), { color: "soft", ...line(-0.74, -0.4, -0.2, -0.4, 0.03, 0.07) },
      { color: "soft", ring: [0.11, 0.035], at: [0.68, -0.32, 0.07] },
    ],
    move: (t) => ({ all: { rz: 0.1, ry: 2 * PI * spring(part(t, 0.05, 1.6)), y: 0.12 * arc(part(t, 0, 0.7)) } }),
  },
  coin: {
    colors: { main: "#ffbf1f" }, size: 0.88, lift: 0.04, seconds: 1.7, pivots: { coin: [0, 0, 0] },
    parts: [
      { group: "coin", color: "main", disc: [0.9, 0.13], round: 0.06 }, { group: "coin", color: "main", ring: [0.8, 0.075], at: [0, 0, 0.12] }, { group: "coin", color: "main", ring: [0.8, 0.075], at: [0, 0, -0.12] },
      { group: "coin", color: "main", push: star(5, 26, 13.5, 0.3), deep: 0.2, round: 0.04 },
    ],
    move: (t) => ({ coin: { y: 0.36 * arc(part(t, 0.08, 0.85)), ry: 4 * PI * glide(part(t, 0.04, 1)) }, all: land(t, 0.85, 0.12) }),
  },
  trophy: {
    colors: { main: "#ffbf1f", base: "#39415c", one: "#ff4d8d", two: "#3b9bff", three: "#22c263" }, size: 0.8, seconds: 1.8, pivots: { c1: [0, 0.8, 0], c2: [0, 0.8, 0], c3: [0, 0.8, 0], c4: [0, 0.8, 0] },
    parts: [
      { color: "main", spin: "M20 6L80 6Q84 6 83.5 10C83 38 74 52 56 58L55 72C56 77 64 79 66 84L34 84C36 79 44 77 45 72L44 58C26 52 17 38 16.5 10Q16 6 20 6Z" }, { color: "deep", disc: [0.58, 0.012], at: [0, 0.882, 0], turn: [PI / 2, 0, 0], round: 0.01, matte: true },
      { color: "main", ring: [0.24, 0.07], at: [-0.7, 0.5, 0] }, { color: "main", ring: [0.24, 0.07], at: [0.7, 0.5, 0] }, { color: "base", box: [0.46, 0.17, 0.4], at: [0, -0.83, 0], round: 0.06 },
      { color: "#fff6d6", push: star(5, 15, 7.5, 0.3), deep: 0.05, round: 0.03, at: [0.3, 0.4, 0.57], turn: [0.22, 0.48, 0] },
      ...["one", "two", "three", "one"].map((color, i) => ({ group: `c${i + 1}`, color, box: [0.12, 0.12, 0.035], at: [0, 0.8, 0], round: 0.03 }) as const),
    ],
    move: (t) => { const fly = (i: number, x: number, high: number): Pose => { const u = part(t, 0.32 + i * 0.03, 1.55 + i * 0.05); return { s: u <= 0 ? 0 : 1 - part(u, 0.7, 1), x: x * u ** 0.6, y: high * 4 * u * (0.55 - u), rx: 9 * u, rz: 7 * u, z: 0.35 * u }; }; return { all: { y: 0.14 * arc(part(t, 0.04, 0.34)), ...land(t, 0.34, 0.16), ry: 0.35 * ring(t, 0.04, 9, 3) * (1 - part(t, 1.2, 1.8)) }, c1: fly(0, -1.15, 1.6), c2: fly(1, -0.55, 2.1), c3: fly(2, 0.6, 2.1), c4: fly(3, 1.2, 1.6) }; },
  },
  crown: {
    colors: { main: "#ffbd20", ruby: "#ff4060", blue: "#3b9bff" }, size: 0.92, lift: -0.2, seconds: 1.6, pivots: { all: [0, -0.8, 0] },
    parts: [
      { color: "main", push: "M7 30Q6 25 11 28L30 46L47 14Q50 9 53 14L70 46L89 28Q94 25 93 30L86 78Q85 84 79 84L21 84Q15 84 14 78Z", deep: 0.22, round: 0.09 }, { color: "deep", box: [0.75, 0.1, 0.255], at: [0, -0.68, 0], round: 0.07 },
      { color: "main", ball: 0.12, at: [-0.88, 0.5, 0] }, { color: "main", ball: 0.14, at: [0, 0.82, 0] }, { color: "main", ball: 0.12, at: [0.88, 0.5, 0] },
      { color: "ruby", ball: 0.15, at: [0, -0.2, 0.2] }, { color: "blue", ball: 0.1, at: [-0.44, -0.28, 0.2] }, { color: "blue", ball: 0.1, at: [0.44, -0.28, 0.2] },
    ],
    move: (t) => ({ all: { y: 0.36 * arc(part(t, 0.06, 0.72)), rz: -0.38 * arc(part(t, 0.06, 0.72)) + 0.09 * ring(t, 0.72, 15, 5) * (1 - part(t, 1.2, 1.6)), ry: 0.5 * arc(part(t, 0.06, 0.9)), ...land(t, 0.72, 0.18) } }),
  },
  shield: {
    colors: { main: "#2f80ff", white: "#ffffff", bad: "#ff4d5e" }, size: 0.9, lift: 0.04, seconds: 1.6, pivots: { shield: [0, -0.6, 0], tick: [0, 0, 0.3], bad: [0.3, 0.2, 0.6] },
    parts: [
      { group: "shield", color: "main", push: "M46 4Q50 1 54 4C64 11 76 15 87 16Q91 17 91 21C92 54 82 82 53 97Q50 99 47 97C18 82 8 54 9 21Q9 17 13 16C24 15 36 11 46 4Z", deep: 0.14, puff: 0.12, round: 0.09 },
      { group: "tick", color: "white", ...line(-0.32, 0.06, -0.09, -0.2, 0.09, 0.28) }, { group: "tick", color: "white", ...line(-0.09, -0.2, 0.34, 0.32, 0.09, 0.28) },
      { group: "bad", color: "bad", ball: 0.17, at: [0.3, 0.2, 0.6] },
    ],
    move: (t) => { const near = part(t, 0.02, 0.32), off = part(t, 0.32, 0.85), hit = 0.3 * ring(t, 0.32, 13, 4) * (1 - part(t, 1.1, 1.6)); return { shield: { rx: -0.6 * hit, ry: hit }, tick: { rx: -0.6 * hit, ry: hit, s: 1 + 0.28 * arc(part(t, 0.4, 0.8)) }, bad: { s: t < 0.32 ? min(1, near * 3) : 1 - off, x: t < 0.32 ? 0.6 * (1 - near) : 0.6 * off, y: t < 0.32 ? 0.5 * (1 - near) : 0.5 * off - 1.4 * off * off, z: t < 0.32 ? 0.5 * (1 - near) : 0.4 * off } }; },
  },
  key: {
    colors: { main: "#ffb92b" }, lift: 0.02, seconds: 1.7, pivots: { all: [0, 0, 0] },
    parts: [
      { group: "key", color: "main", ring: [0.33, 0.13], at: [0, 0.52, 0] }, { group: "key", color: "main", ...line(0, 0.12, 0, -0.84, 0.11) }, { group: "key", color: "deep", ring: [0.12, 0.07], at: [0, 0.06, 0], turn: [PI / 2, 0, 0] },
      { group: "key", color: "main", box: [0.17, 0.085, 0.075], at: [0.2, -0.46, 0], round: 0.04 }, { group: "key", color: "main", box: [0.21, 0.085, 0.075], at: [0.24, -0.76, 0], round: 0.04 },
    ],
    move: (t) => { const inn = glide(part(t, 0, 0.35)) - glide(part(t, 1.05, 1.5)); return { all: { rz: 0.62, x: 0.14 * inn, y: -0.2 * inn }, key: { ry: 2 * PI * glide(part(t, 0.3, 1.1)) } }; },
  },
  user: {
    colors: { main: "#3b8cff", face: "#ffd3ae" }, seconds: 1.8, pivots: { head: [0, 0.05, 0], hand: [0.72, -0.5, 0.2] },
    parts: [
      { color: "main", spin: "M50 54C76 54 88 72 88 91Q88 99 80 99L20 99Q12 99 12 91C12 72 24 54 50 54Z" }, { group: "head", color: "face", ball: 0.46, at: [0, 0.44, 0] },
      { group: "hand", color: "main", ...line(0.72, -0.5, 0.82, 0.02, 0.13, 0.2) }, { group: "hand", color: "face", ball: 0.17, at: [0.84, 0.16, 0.2] },
    ],
    move: (t) => { const up = t < 1.2 ? spring(part(t, 0.02, 0.7)) : 1 - glide(part(t, 1.25, 1.6)); return { hand: { s: up, rz: 0.6 * sin((t - 0.3) * 15) * arc(part(t, 0.25, 1.35)) }, head: { rz: -0.16 * glide(part(t, 0.05, 0.4)) * (1 - glide(part(t, 1.2, 1.7))), y: 0.05 * arc(part(t, 0, 0.4)) } }; },
  },
  eye: {
    colors: { main: "#8b5cf6", white: "#ffffff", iris: "#2fa8ff", ink: "#161a2c" }, lift: -0.3, seconds: 1.7, pivots: { all: [0, 0, 0], iris: [0, 0, 0] },
    parts: [
      { color: "main", push: "M3 45C16 24 32 14 50 14C68 14 84 24 97 45Q100 50 97 55C84 76 68 86 50 86C32 86 16 76 3 55Q0 50 3 45Z", deep: 0.16, round: 0.1 },
      { color: "white", push: "M14 48C25 32 37 25 50 25C63 25 75 32 86 48Q87.5 50 86 52C75 68 63 75 50 75C37 75 25 68 14 52Q12.5 50 14 48Z", deep: 0.06, puff: 0.12, round: 0.05, at: [0, 0, 0.13] },
      { group: "iris", color: "iris", ball: 0.35, at: [0, 0, 0.12] }, { group: "iris", color: "ink", ball: 0.21, at: [0, 0, 0.3] }, { group: "iris", color: "white", ball: 0.065, at: [-0.1, 0.12, 0.47] },
    ],
    move: (t) => { const x = -0.26 * glide(part(t, 0, 0.3)) + 0.52 * glide(part(t, 0.45, 0.8)) - 0.26 * glide(part(t, 0.95, 1.2)); return { iris: { x }, all: { ry: x * 0.5, sy: 1 - 0.72 * arc(part(t, 1.15, 1.42)) } }; },
  },
  folder: {
    colors: { main: "#ffbe2e", paper: "#ffffff", ink: "#c5cbdc" }, lift: -0.1, seconds: 1.8, pivots: { front: [0, -0.86, 0.16], one: [0, 0, 0], two: [0, 0, 0] },
    parts: [
      { color: "deep", push: "M12 14L36 14Q40 14 43 18L48 25L88 25Q95 25 95 32L95 86Q95 93 88 93L12 93Q5 93 5 86L5 21Q5 14 12 14Z", deep: 0.05, round: 0.04, at: [0, 0, -0.2] },
      { group: "one", color: "ink", box: [0.72, 0.5, 0.02], at: [0, -0.18, -0.08], round: 0.02, matte: true }, { group: "two", color: "paper", box: [0.72, 0.5, 0.02], at: [0.04, -0.26, 0], round: 0.02, matte: true }, { group: "two", color: "main", ...line(-0.5, 0.1, 0.1, 0.1, 0.03, 0.02) },
      { group: "front", color: "main", push: rect(4, 36, 96, 93, 7), deep: 0.07, round: 0.05, at: [0, 0, 0.14] },
    ],
    move: (t) => { const open = t < 1.1 ? spring(part(t, 0, 0.7)) : 1 - part(t, 1.1, 1.42) ** 2, up = (a: number, b: number) => (t < 0.9 ? spring(part(t, a, 0.9)) : 1 - glide(part(t, b, 1.35))); return { front: { rx: 0.5 * open }, one: { y: 0.42 * up(0.12, 0.98) }, two: { y: 0.26 * up(0.2, 0.92) }, all: land(t, 1.42, 0.1) }; },
  },
  file: {
    colors: { main: "#ff9147", white: "#ffffff" }, seconds: 1.6, pivots: { a: [-0.38, 0.1, 0.1], b: [-0.38, -0.2, 0.1], c: [-0.38, -0.5, 0.1], fold: [0.44, 0.7, 0.06] },
    parts: [
      { color: "main", push: "M24 2L60 2L84 26L84 90Q84 98 76 98L24 98Q16 98 16 90L16 10Q16 2 24 2Z", deep: 0.12, round: 0.07 }, { group: "fold", color: "soft", push: "M60 3L83 26L67 26Q60 26 60 19Z", deep: 0.04, round: 0.03, at: [0, 0, 0.12] },
      { group: "a", color: "white", ...line(-0.38, 0.1, 0.38, 0.1, 0.055, 0.12) }, { group: "b", color: "white", ...line(-0.38, -0.2, 0.38, -0.2, 0.055, 0.12) }, { group: "c", color: "white", ...line(-0.38, -0.5, 0.1, -0.5, 0.055, 0.12) },
    ],
    move: (t) => ({ a: { s: pop(t, 0.12, 0.25, 0.95) }, b: { s: pop(t, 0.16, 0.4, 1.15) }, c: { s: pop(t, 0.2, 0.55, 1.35) }, fold: { rx: 0.5 * arc(part(t, 0, 0.5)) }, all: { ry: -0.3 * arc(part(t, 0, 0.9)), y: 0.1 * arc(part(t, 0, 0.5)), ...land(t, 0.5, 0.08) } }),
  },
  play: {
    colors: { main: "#ff6f91", white: "#ffffff" }, lift: 0.04, seconds: 1.4, pivots: { all: [0, 0, 0], arrow: [0.02, 0, 0.2] },
    parts: [{ color: "main", disc: [0.92, 0.22], round: 0.14 }, { color: "white", ring: [0.74, 0.035], at: [0, 0, 0.215] }, { group: "arrow", color: "white", push: "M39 33Q39 27 44.5 30L71 45.5Q78 50 71 54.5L44.5 70Q39 73 39 67Z", deep: 0.09, round: 0.06, at: [0, 0, 0.24] }],
    move: (t) => ({ all: { z: -0.3 * arc(part(t, 0, 0.3)), s: 1 - 0.09 * arc(part(t, 0, 0.3)) + 0.07 * arc(part(t, 0.3, 0.62)) }, arrow: { x: t < 0.42 ? 0.75 * part(t, 0.16, 0.42) ** 2 : -0.7 * (1 - spring(part(t, 0.42, 1.4))), s: t < 0.42 ? 1 - part(t, 0.28, 0.42) : min(1, part(t, 0.42, 0.56)) } }),
  },
  music: {
    colors: { main: "#b45cff" }, size: 0.92, seconds: 1.8, pivots: { all: [0, -0.9, 0] },
    parts: [
      { color: "main", ball: 0.29, at: [-0.5, -0.66, 0] }, { color: "main", ball: 0.29, at: [0.48, -0.46, 0] }, { color: "main", ...line(-0.3, -0.62, -0.3, 0.62, 0.085) }, { color: "main", ...line(0.68, -0.42, 0.68, 0.82, 0.085) },
      { color: "main", push: "M35 14L84 4L84 24L35 34Z", deep: 0.1, round: 0.06 },
    ],
    move: (t) => { const quiet = 1 - part(t, 1.35, 1.8), beat = (at: number) => arc(part(t, at, at + 0.36)); return { all: { rz: 0.16 * sin(t * 2 * PI * 1.36) * quiet * min(1, t * 8), y: 0.2 * (beat(0.02) + beat(0.4) + beat(0.78)) + 0.12 * beat(1.16), sy: 1 - 0.1 * (beat(0.3) + beat(0.68) + beat(1.06)), ry: 0.3 * sin(t * 2 * PI * 0.68) * quiet } }; },
  },
  mic: {
    colors: { main: "#ff5fa2", steel: "#e4e9f3", ink: "#2b3350" }, size: 0.94, seconds: 1.8, pivots: { head: [0, 0.3, 0], l1: [-0.78, 0.3, 0], l2: [-1, 0.3, 0], r1: [0.78, 0.3, 0], r2: [1, 0.3, 0] },
    parts: [
      { group: "head", color: "main", rod: [0.36, 0.28], at: [0, 0.34, 0], turn: [0, 0, PI / 2] }, ...[0.16, 0.36, 0.56].map((y) => ({ group: "head", color: "deep", ring: [0.352, 0.025], at: [0, y, 0], turn: [PI / 2, 0, 0] }) as const),
      { color: "steel", arch: [0.54, 0.065, 0.22], at: [0, 0.06, 0], turn: [0, 0, PI] }, { color: "steel", ...line(0, -0.48, 0, -0.86, 0.065) }, { color: "ink", disc: [0.44, 0.07], at: [0, -0.92, 0], turn: [PI / 2, 0, 0], round: 0.05 },
      ...([["l1", -0.78, 0.26], ["r1", 0.78, 0.26], ["l2", -1, 0.13], ["r2", 1, 0.13]] as const).map(([group, x, h]) => ({ group, color: "main", ...line(x, 0.3 - h, x, 0.3 + h, 0.06) }) as const),
    ],
    move: (t) => { const loud = arc(part(t, 0.05, 1.6)), wave = (k: number): Pose => { const s = loud * (0.75 + 0.45 * sin(t * 17 + k)); return { s: s < 0.05 ? 0 : s }; }; return { head: { s: 1 + 0.07 * loud * sin(t * 17), rz: 0.09 * loud * sin(t * 7) }, l1: wave(0), r1: wave(0), l2: wave(-1.4), r2: wave(-1.4) }; },
  },
  bolt: {
    colors: { main: "#ffb400" }, size: 0.94, lift: 0.02, seconds: 1.3, pivots: {},
    parts: [{ color: "main", push: "M56 3Q61 -2 61 5L58 36L79 36Q87 36 82 43L43 95Q38 101 39 93L43 61L21 61Q13 61 18 54Z", deep: 0.2, round: 0.1 }],
    move: (t) => { const up = glide(part(t, 0, 0.26)), hit = part(t, 0.28, 0.4) ** 2, quiet = 1 - part(t, 0.9, 1.3); return { all: { y: 0.24 * up * (1 - hit), rz: 0.14 * up * (1 - hit) + 0.13 * ring(t, 0.4, 34, 5) * quiet, ...land(t, 0.4, 0.26), x: 0.05 * ring(t, 0.4, 50, 5) * quiet } }; },
  },
  sun: {
    colors: { main: "#ffb31a" }, lift: 0.02, seconds: 1.8, pivots: { all: [0, 0, 0], rays: [0, 0, 0], ball: [0, 0, 0] },
    parts: [{ group: "ball", color: "main", ball: 0.54 }, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i * PI) / 4; return { group: "rays", color: "main", ...line(0.76 * cos(a), 0.76 * sin(a), 0.92 * cos(a), 0.92 * sin(a), 0.095) } as const; })],
    move: (t) => ({ rays: { rz: (-PI / 2) * spring(part(t, 0.02, 1.8)), s: 1 - 0.16 * arc(part(t, 0, 0.35)) + 0.12 * arc(part(t, 0.35, 0.9)) }, ball: { s: 1 + 0.14 * arc(part(t, 0.1, 0.7)), glow: 0.25 * arc(part(t, 0.1, 1.2)) } }),
  },
  moon: {
    colors: { main: "#8b9bff", star: "#ffd23f" }, size: 0.95, lift: 0.02, seconds: 2, pivots: { moon: [0, 0, 0], one: [0.42, 0.42, 0], two: [0.74, -0.06, 0] },
    parts: [
      { group: "moon", color: "main", push: "M54 4Q61 3 57 8C48 17 44 27 44 38C44 58 60 73 80 73Q90 73 86 79C78 91 65 98 50 98C24 98 5 77 5 51C5 27 26 7 54 4Z", deep: 0.14, puff: 0.16, round: 0.1 },
      { group: "one", color: "star", push: star(5, 13, 6.8, 0.34), deep: 0.06, round: 0.05, at: [0.42, 0.42, 0] }, { group: "two", color: "star", push: star(5, 13, 6.8, 0.34), deep: 0.06, round: 0.05, at: [0.74, -0.06, 0] },
    ],
    move: (t) => { const quiet = 1 - glide(part(t, 1.2, 2)), wink = (at: number): Pose => ({ s: 1 - arc(part(t, at, at + 0.36)) + 0.35 * arc(part(t, at + 0.34, at + 0.75)), rz: 2 * PI * glide(part(t, at, at + 0.75)) / 5 * 2 }); return { moon: { rz: 0.24 * sin(t * 4.6) * quiet }, one: wink(0.1), two: wink(0.45) }; },
  },
  cloud: {
    colors: { main: "#7cc8ff", white: "#ffffff" }, lift: -0.24, size: 0.96, seconds: 1.6, pivots: { arrow: [0.19, -0.08, 0.5], all: [0, -0.6, 0] },
    parts: [
      { color: "main", ball: 0.55, at: [0.02, 0.18, 0] }, { color: "main", ball: 0.4, at: [-0.52, -0.14, 0.02] }, { color: "main", ball: 0.43, at: [0.54, -0.1, 0.02] }, { color: "main", rod: [0.31, 0.5], at: [0, -0.27, 0.06] },
      { group: "arrow", color: "white", ...line(0.19, -0.3, 0.19, 0.18, 0.08, 0.56) }, { group: "arrow", color: "white", ...line(-0.02, -0.01, 0.19, 0.2, 0.08, 0.56) }, { group: "arrow", color: "white", ...line(0.4, -0.01, 0.19, 0.2, 0.08, 0.56) },
    ],
    move: (t) => { const away = part(t, 0.08, 0.42), back = part(t, 0.5, 1.5); return { arrow: { y: t < 0.46 ? 0.85 * away * away : -0.5 * (1 - spring(back)), s: t < 0.46 ? 1 - part(t, 0.26, 0.42) : min(1, part(t, 0.5, 0.64)) }, all: { sy: 1 - 0.1 * arc(part(t, 0, 0.2)) + 0.1 * arc(part(t, 0.24, 0.6)), sx: 1 + 0.06 * arc(part(t, 0, 0.2)) - 0.04 * arc(part(t, 0.24, 0.6)), y: 0.1 * arc(part(t, 0.24, 0.8)) } }; },
  },
  download: {
    colors: { main: "#3d7bff", ink: "#2b3350" }, size: 0.94, seconds: 1.5, pivots: { arrow: [0, 0.2, 0] },
    parts: [
      { color: "ink", push: "M10 58L18 58Q23 58 23 63L23 76Q23 78 25 78L75 78Q77 78 77 76L77 63Q77 58 82 58L90 58Q95 58 95 63L95 88Q95 97 86 97L14 97Q5 97 5 88L5 63Q5 58 10 58Z", deep: 0.28, round: 0.08 },
      { group: "arrow", color: "main", push: "M43 4L57 4Q63 4 63 10L63 34L74 34Q82 34 77 40L55 65Q50 70 45 65L23 40Q18 34 26 34L37 34L37 10Q37 4 43 4Z", deep: 0.17, round: 0.08 },
    ],
    move: (t) => ({ arrow: { y: 0.18 * glide(part(t, 0, 0.26)) * (1 - part(t, 0.28, 0.42) ** 2) - 0.13 * arc(part(t, 0.4, 0.62)) + 0.08 * arc(part(t, 0.62, 0.92)), sy: 1 + 0.12 * arc(part(t, 0.28, 0.44)) }, all: land(t, 0.42, 0.16) }),
  },
  fire: {
    colors: { main: "#ff5a1f", second: "#ffb21f", hot: "#fff0b0" }, seconds: 1.8, pivots: { in: [0, -0.9, 0], hot: [0, -0.9, 0], s1: [-0.3, 0.3, 0], s2: [0.35, 0.2, 0] },
    parts: [
      { color: "main", push: "M47 3Q51 -1 54 4C61 20 87 34 87 64C87 85 70 98 50 98C30 98 13 85 13 64C13 50 20 40 26 32Q30 28 32 33C34 40 38 43 42 42C47 34 45 16 47 3Z", deep: 0.16, puff: 0.2, round: 0.1 },
      { group: "in", color: "second", push: "M49 45Q51 43 53 46C58 55 70 62 70 77C70 89 61 96 50 96C39 96 30 89 30 77C30 65 43 58 49 45Z", deep: 0.08, puff: 0.12, round: 0.06, at: [0, 0, 0.26], glow: 0.1 },
      { group: "hot", color: "hot", push: "M49 66Q50 65 51.5 67C54 72 59 76 59 83C59 90 55 94 50 94C45 94 41 90 41 83C41 76 47 72 49 66Z", deep: 0.05, puff: 0.06, round: 0.04, at: [0, 0, 0.42], glow: 0.2 },
      { group: "s1", color: "second", ball: 0.075, at: [-0.3, 0.3, 0], glow: 0.4 }, { group: "s2", color: "main", ball: 0.09, at: [0.35, 0.2, 0], glow: 0.4 },
    ],
    move: (t) => { const k = arc(part(t, 0, 1.8)), wave = (fast: number, by: number, lag = 0) => { const w = by * k * sin(t * fast - lag); return { sy: 1 + w, sx: 1 - w * 0.6 }; }, spark = (at: number, x: number): Pose => { const u = part(t, at, at + 0.8); return { s: arc(u ** 0.7) * 1.1, y: 0.75 * u, x: x * u }; }; return { all: { ...wave(15, 0.09), rz: 0.05 * k * sin(t * 9) }, in: wave(19, 0.14, 1), hot: wave(23, 0.18, 2), s1: spark(0.15, -0.3), s2: spark(0.6, 0.3) }; },
  },
  coffee: {
    colors: { main: "#f2665b", drink: "#6b3f28", steam: "#ffffff", plate: "#ffe3df" }, size: 0.84, seconds: 2.2, pivots: { cup: [0, -0.8, 0], p1: [-0.2, 0.5, 0], p2: [0.16, 0.5, 0] },
    parts: [
      { group: "cup", color: "main", spin: "M17 28L83 28Q86 28 86 32C85 60 77 78 66 88L34 88C23 78 15 60 14 32Q14 28 17 28Z" }, { group: "cup", color: "drink", disc: [0.62, 0.012], at: [0, 0.442, 0], turn: [PI / 2, 0, 0], round: 0.01 }, { group: "cup", color: "main", ring: [0.24, 0.08], at: [0.78, 0.06, 0] },
      { color: "plate", disc: [0.86, 0.05], at: [0, -0.86, 0], turn: [PI / 2, 0, 0], round: 0.04 },
      { group: "p1", color: "steam", ball: 0.19, at: [-0.2, 0.5, 0], matte: true }, { group: "p2", color: "steam", ball: 0.22, at: [0.16, 0.5, 0], matte: true },
    ],
    move: (t) => { const puff = (at: number, x: number): Pose => { const u = part(t, at, at + 1.05); return { s: arc(u ** 0.7), y: 0.5 * u, x: x * sin(u * 5) }; }; return { cup: { rz: 0.09 * ring(t, 0, 13, 2.6) * (1 - part(t, 1.2, 1.8)) }, p1: puff(0.15, 0.09), p2: puff(0.7, -0.09) }; },
  },
  send: {
    colors: { main: "#2e9bff" }, lift: 0.1, size: 0.95, seconds: 1.7, pivots: { all: [0, 0, 0] },
    parts: [
      { color: "main", push: "M7 43L92 5Q98 3 96 9L66 92Q63 98 59 92L43 61L9 50Q3 47 7 43Z", deep: 0.075, round: 0.05 }, { color: "deep", push: "M43 61L95 5L48 86Q44 90 43.5 84Z", deep: 0.05, round: 0.03, at: [0, 0, -0.1] }, { color: "deep", ...line(-0.12, -0.2, 0.84, 0.86, 0.028, 0.075) },
    ],
    move: (t) => { const back = part(t, 0.1, 0.32), go = part(t, 0.32, 0.72), home = spring(part(t, 0.82, 1.7)), dip = glide(back) * (1 - go); return { all: t < 0.78 ? { x: -0.16 * dip + 2.6 * go * go, y: -0.16 * dip + 2.6 * go * go, rz: 0.1 * dip, s: 1 - 0.35 * go } : { x: -2.3 * (1 - home), y: -2.3 * (1 - home) + 0.12 * arc(part(t, 0.9, 1.5)), ry: 0.5 * (1 - home) } }; },
  },
  globe: {
    colors: { main: "#2f8dff", white: "#ffffff", gold: "#ffb92b" }, size: 0.94, seconds: 1.9, pivots: { ball: [0, 0.16, 0] },
    parts: [
      { group: "ball", color: "main", ball: 0.7, at: [0, 0.16, 0] }, ...[0, PI / 3, (2 * PI) / 3].map((a) => ({ group: "ball", color: "white", ring: [0.695, 0.024], at: [0, 0.16, 0], turn: [0, a, 0] }) as const),
      { group: "ball", color: "white", ring: [0.695, 0.024], at: [0, 0.16, 0], turn: [PI / 2, 0, 0] }, ...[-0.36, 0.36].map((y) => ({ group: "ball", color: "white", ring: [0.594, 0.022], at: [0, 0.16 + y, 0], turn: [PI / 2, 0, 0] }) as const),
      { color: "gold", ball: 0.09, at: [0, 0.96, 0] }, { color: "gold", ...line(0, -0.5, 0, -0.86, 0.07) }, { color: "gold", disc: [0.46, 0.065], at: [0, -0.92, 0], turn: [PI / 2, 0, 0], round: 0.05 },
    ],
    move: (t) => ({ ball: { ry: 2 * PI * (1 - (1 - part(t, 0, 1.9)) ** 3) }, all: { sy: 1 + 0.05 * arc(part(t, 0, 0.35)), rz: 0.05 * ring(t, 0, 10, 3) * (1 - part(t, 1.2, 1.9)) } }),
  },
  chart: {
    colors: { main: "#4f7cff", second: "#ff6b8a", third: "#ffc12e", plate: "#e3e8f4" }, seconds: 1.7, pivots: { a: [-0.58, -0.84, 0], b: [0, -0.84, 0], c: [0.58, -0.84, 0] },
    parts: [
      { color: "plate", box: [0.96, 0.075, 0.42], at: [0, -0.92, 0], round: 0.06 }, { group: "a", color: "third", box: [0.22, 0.34, 0.24], at: [-0.58, -0.5, 0], round: 0.08 }, { group: "b", color: "second", box: [0.22, 0.56, 0.24], at: [0, -0.28, 0], round: 0.08 }, { group: "c", color: "main", box: [0.22, 0.84, 0.24], at: [0.58, 0, 0], round: 0.08 },
    ],
    move: (t) => { const grow = (at: number) => ({ sy: t < 0.2 ? 1 - 0.8 * glide(part(t, 0, 0.2)) : 0.2 + 0.8 * spring(part(t, at, at + 1)) }); return { a: grow(0.2), b: grow(0.36), c: grow(0.52) }; },
  },
  bulb: {
    colors: { main: "#ffca2b", steel: "#8d97b3", ink: "#3a4260" }, size: 0.84, seconds: 1.8, pivots: { glass: [0, 0.2, 0], rays: [0, 0.3, 0], all: [0, -1, 0] },
    parts: [
      { group: "glass", color: "main", spin: "M50 4C75 4 89 21 89 41C89 58 76 64 70 78Q69 80 66 80L34 80Q31 80 30 78C24 64 11 58 11 41C11 21 25 4 50 4Z", glow: 0.1 },
      { color: "steel", disc: [0.39, 0.085], at: [0, -0.66, 0], turn: [PI / 2, 0, 0], round: 0.07 }, { color: "steel", disc: [0.36, 0.085], at: [0, -0.8, 0], turn: [PI / 2, 0, 0], round: 0.07 }, { color: "ink", ball: 0.22, at: [0, -0.84, 0] },
      ...[-1.25, -0.63, 0, 0.63, 1.25].map((a) => ({ group: "rays", color: "main", ...line(sin(a) * 1, 0.18 + cos(a) * 1, sin(a) * 1.14, 0.18 + cos(a) * 1.14, 0.055) }) as const),
    ],
    move: (t) => { const on = arc(part(t, 0.34, 1.5)), off = t < 0.34 ? (sin(t * 60) > 0 ? -0.45 : -0.1) * min(1, t * 12) : 0; return { glass: { glow: off + 0.4 * on }, rays: { s: t < 0.34 || t > 1.5 ? 0 : min(1.02, 1.6 * on) }, all: { ...land(t, 0.34, -0.12) } }; },
  },
  book: {
    colors: { main: "#e8534a", paper: "#fffaf0", gold: "#ffd15c", ink: "#c9cfdd" }, seconds: 1.9, pivots: { cover: [-0.64, 0, 0.1], leaf: [-0.62, 0, 0.12] }, size: 0.92,
    parts: [
      { color: "main", box: [0.72, 0.94, 0.05], at: [0.02, -0.04, -0.2], round: 0.05 }, { color: "paper", box: [0.65, 0.86, 0.15], at: [0.03, -0.04, 0], round: 0.03, matte: true }, { color: "main", box: [0.07, 0.94, 0.23], at: [-0.66, -0.04, 0], round: 0.06 },
      ...[0.34, 0.1, -0.14, -0.38].map((y) => ({ color: "ink", ...line(-0.36, y, y === -0.38 ? 0.1 : 0.44, y, 0.025, 0.15) }) as const),
      { group: "leaf", color: "paper", box: [0.62, 0.84, 0.008], at: [0.02, -0.04, 0.16], round: 0.008, matte: true },
      { group: "cover", color: "main", box: [0.72, 0.94, 0.05], at: [0.02, -0.04, 0.21], round: 0.05 }, { group: "cover", color: "gold", push: star(5, 15, 7.8, 0.32), deep: 0.03, round: 0.02, at: [0.06, 0.12, 0.26] }, { group: "cover", color: "gold", ...line(-0.24, -0.42, 0.36, -0.42, 0.04, 0.26) },
    ],
    move: (t) => { const turn = (a: number, b: number, c: number, d: number, far: number) => -far * (glide(part(t, a, b)) - glide(part(t, c, d))); return { cover: { ry: turn(0, 0.6, 1.15, 1.7, 1.75) }, leaf: { ry: turn(0.35, 0.85, 1, 1.5, 1.5) }, all: { x: 0.16 * (glide(part(t, 0, 0.6)) - glide(part(t, 1.15, 1.7))), ...land(t, 1.7, 0.06) } }; },
  },
  robot: {
    colors: { main: "#23c1b0", ink: "#1b2440", light: "#a8fff2", alert: "#ff6b5a", steel: "#dfe5f1" }, seconds: 1.9, pivots: { head: [0, -0.34, 0], eyes: [0, 0.14, 0], bulb: [0, 0.94, 0] },
    parts: [
      { color: "steel", box: [0.46, 0.27, 0.32], at: [0, -0.73, 0], round: 0.14 }, { color: "main", ball: 0.1, at: [0, -0.68, 0.3] }, { group: "head", color: "main", box: [0.76, 0.5, 0.46], at: [0, 0.12, 0], round: 0.22 }, { group: "head", color: "ink", box: [0.58, 0.32, 0.05], at: [0, 0.12, 0.45], round: 0.05 },
      { group: "head", color: "steel", disc: [0.2, 0.07], at: [-0.8, 0.12, 0], turn: [0, PI / 2, 0], round: 0.05 }, { group: "head", color: "steel", disc: [0.2, 0.07], at: [0.8, 0.12, 0], turn: [0, PI / 2, 0], round: 0.05 },
      { group: "eyes", color: "light", ...line(-0.24, 0.08, -0.24, 0.22, 0.09, 0.5), glow: 0.3 }, { group: "eyes", color: "light", ...line(0.24, 0.08, 0.24, 0.22, 0.09, 0.5), glow: 0.3 },
      { group: "head", color: "steel", ...line(0, 0.6, 0, 0.82, 0.045) }, { group: "bulb", color: "alert", ball: 0.13, at: [0, 0.9, 0] },
    ],
    move: (t) => { const ry = 0.55 * (-glide(part(t, 0.05, 0.4)) + 2 * glide(part(t, 0.55, 0.95)) - glide(part(t, 1.15, 1.5))), y = 0.07 * arc(part(t, 0.3, 0.8)), blink = arc(part(t, 0.42, 0.56)) + arc(part(t, 1.5, 1.66)); return { head: { ry, y }, bulb: { y, glow: 0.8 * arc(part(t, 0.05, 1.6)), s: 1 + 0.25 * arc(part(t, 0.05, 0.5)) }, eyes: { ry, y, sy: 1 - 0.75 * blink } }; },
  },
  target: {
    colors: { main: "#ff4456", white: "#ffffff", arrow: "#ffbe2e", ink: "#2b3350" }, size: 0.92, lift: 0.02, seconds: 1.6, pivots: { board: [0, 0, -0.2], arrow: [0, 0, 0.2] },
    parts: [
      { group: "board", color: "main", disc: [0.95, 0.12], round: 0.08 }, { group: "board", color: "white", disc: [0.72, 0.03], at: [0, 0, 0.115], round: 0.025 }, { group: "board", color: "main", disc: [0.49, 0.03], at: [0, 0, 0.145], round: 0.025 }, { group: "board", color: "white", disc: [0.26, 0.03], at: [0, 0, 0.175], round: 0.025 },
      { group: "arrow", color: "ink", rod: [0.045, 0.42], at: [-0.25, 0.225, 0.49], turn: [0, -2.257, 0.524] }, { group: "arrow", color: "arrow", box: [0.13, 0.1, 0.015], at: [-0.43, 0.39, 0.71], turn: [0, -2.257, 0.524], round: 0.015 }, { group: "arrow", color: "arrow", box: [0.13, 0.015, 0.1], at: [-0.43, 0.39, 0.71], turn: [0, -2.257, 0.524], round: 0.015 },
    ],
    move: (t) => { const u = part(t, 0.16, 0.4), far = t < 0.16 ? 0 : 1.25 * (1 - u * u), w = 0.3 * ring(t, 0.4, 17, 4) * (1 - part(t, 1.1, 1.6)); return { arrow: { s: t < 0.16 ? 1 - part(t, 0, 0.12) : min(1, 0.3 + u * 1.2), x: -0.55 * far, y: 0.5 * far, z: 0.67 * far, ry: w, rx: -w * 0.5 }, board: { ry: w, rx: -w * 0.5 } }; },
  },
  truck: {
    colors: { main: "#3b82ff", second: "#ffbe2e", glass: "#bfe9ff", ink: "#2b3350", steel: "#c5cbdc", smoke: "#ffffff" }, size: 0.94, lift: -0.1, seconds: 1.9, pivots: { body: [0, -0.6, 0], w1: [-0.52, -0.68, 0], w2: [0.6, -0.68, 0], p: [-0.95, -0.6, 0] },
    parts: [
      { group: "body", color: "main", box: [0.64, 0.52, 0.44], at: [-0.32, 0.06, 0], round: 0.09 }, { group: "body", color: "second", push: "M66 38L82 38Q86 38 88 42L96 58Q98 61 98 65L98 80Q98 84 94 84L66 84Z", deep: 0.4, round: 0.07 }, { group: "body", color: "glass", push: "M73 44L81 44Q83 44 84 46L90 58Q90.5 60 88 60L73 60Z", deep: 0.03, round: 0.02, at: [0, 0, 0.4] }, { group: "body", color: "ink", box: [0.92, 0.07, 0.36], at: [0, -0.56, 0], round: 0.05 },
      ...[0.36, -0.36].flatMap((z) => [{ group: "w1", color: "ink", disc: [0.22, 0.1], at: [-0.52, -0.68, z], round: 0.05 }, { group: "w2", color: "ink", disc: [0.22, 0.1], at: [0.6, -0.68, z], round: 0.05 }] as const),
      ...(["w1", "w2"] as const).flatMap((group, i) => [{ group, color: "steel", disc: [0.1, 0.03], at: [i ? 0.6 : -0.52, -0.68, 0.46], round: 0.02 }, { group, color: "ink", box: [0.085, 0.02, 0.01], at: [i ? 0.6 : -0.52, -0.68, 0.49], round: 0.01 }] as const),
      { group: "p", color: "smoke", ball: 0.17, at: [-0.95, -0.6, 0], matte: true },
    ],
    move: (t) => { const x = -0.14 * glide(part(t, 0, 0.3)) + 0.32 * glide(part(t, 0.3, 0.75)) - 0.18 * glide(part(t, 1.1, 1.65)), w = { rz: -x / 0.22 }, u = part(t, 0.3, 0.95); return { all: { x }, body: { rz: 0.07 * ring(t, 0.32, 11, 3.5) * (1 - part(t, 1.3, 1.9)), y: 0.025 * sin(t * 40) * arc(part(t, 0, 1.2)) }, w1: w, w2: w, p: { s: arc(u ** 0.7) * 1.1, x: -0.3 * u, y: 0.3 * u } }; },
  },
  box: {
    colors: { main: "#d79a5e", tape: "#ffe2b8", item: "#5b8cff" }, size: 0.88, seconds: 1.9, pivots: { left: [-0.78, 0.2, 0], right: [0.78, 0.2, 0], item: [0, 0, 0] },
    parts: [
      { color: "main", box: [0.8, 0.6, 0.66], at: [0, -0.4, 0], round: 0.05, matte: true }, { color: "deep", box: [0.72, 0.012, 0.58], at: [0, 0.205, 0], round: 0.01, matte: true }, { color: "tape", box: [0.13, 0.2, 0.01], at: [0, -0.02, 0.66], round: 0.01 }, { color: "deep", ...line(-0.6, -0.8, -0.36, -0.8, 0.02, 0.655) }, { color: "deep", ...line(-0.6, -0.7, -0.44, -0.7, 0.02, 0.655) },
      { group: "item", color: "item", ball: 0.3, at: [0, -0.12, 0] },
      { group: "left", color: "main", box: [0.395, 0.03, 0.66], at: [-0.4, 0.23, 0], round: 0.03, matte: true }, { group: "right", color: "main", box: [0.395, 0.03, 0.66], at: [0.4, 0.23, 0], round: 0.03, matte: true }, { group: "left", color: "tape", box: [0.13, 0.012, 0.665], at: [-0.13, 0.255, 0], round: 0.01 }, { group: "right", color: "tape", box: [0.13, 0.012, 0.665], at: [0.13, 0.255, 0], round: 0.01 },
    ],
    move: (t) => { const open = t < 1.1 ? spring(part(t, 0.08, 0.8)) : 1 - part(t, 1.1, 1.38) ** 2, up = part(t, 0.2, 1.08); return { left: { rz: 2.1 * open }, right: { rz: -2.1 * open }, item: { y: 0.95 * arc(up), rz: 5 * up, s: up > 0 && up < 1 ? 1 : 0 }, all: { sy: 1 - 0.1 * arc(part(t, 0, 0.2)), sx: 1 + 0.05 * arc(part(t, 0, 0.2)), ...(t > 1.38 ? land(t, 1.38, 0.12) : {}) } }; },
  },
} satisfies Record<string, Drawing>;
export type IconName = keyof typeof ICONS;
export const DRAWINGS: Record<IconName, Drawing> = ICONS;
