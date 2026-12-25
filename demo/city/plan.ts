// The city around the word: shops, streets, trees, people and traffic.
import { traffic, type Ride } from "./traffic";
import { FERN, MISO } from "../characters";
import { at, ball, block, box, can, figure, icon, moving, put, rounded, sign, slab } from "./kit";
import { breathe } from "../../src/worlds/shapes";

let seed = 7; export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const pick = <A,>(all: readonly A[]) => all[Math.floor(rnd() * all.length)]!; export const span = (a: number, b: number) => a + rnd() * (b - a);
const ROAD = "#454952", WALK = "#c9c6ba", LAWN = "#8fae62", GLASS = "#31506b", LEAF = ["#5b8a4a", "#6c9a52", "#4d7d49", "#84a85a", "#587f4c", "#7a9c4e"];
/** Rows of windows on the two walls the camera sees. */
function windows(w: number, h: number, d: number, y: number, glass: string, o: { step?: number; floor?: number; wide?: number; tall?: number; band?: boolean } = {}) {
  const step = o.step ?? 1.7, floor = o.floor ?? 2.3, tall = o.tall ?? 1.25, wide = o.wide ?? 0.95;
  for (let f = 0; f < Math.floor((h - 0.5) / floor); f++) { const at = y + 0.65 + f * floor; for (const [long, side] of [[w, 0], [d, 1]] as const) {
    if (o.band) { const l = long - 0.9; side ? box(w / 2, at, 0, 0.14, tall, l, glass, { rough: 0.25 }) : box(0, at, d / 2, l, tall, 0.14, glass, { rough: 0.25 }); continue; }
    const n = Math.max(1, Math.floor((long - 1) / step)); for (let i = 0; i < n; i++) { const p = (i - (n - 1) / 2) * step, c = rnd() < 0.09 ? "#f4d58a" : glass; side ? box(w / 2, at, p, 0.14, tall, wide, c, { rough: 0.25 }) : box(p, at, d / 2, wide, tall, 0.14, c, { rough: 0.25 }); }
  } }
}
function roof(w: number, d: number, y: number, kind: number) {
  if (kind === 9) { for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1]] as const) { const x = sx * (w / 2 - 1.7), z = sz * (d / 2 - 1.5); if (rnd() < 0.75) { block(x, y, z, 1.9, 1.1, 1.5, "#c9cccd", 0.15); can(x, y + 1.1, z, 0.5, 0.1, "#4c525b"); } can(x + sx * -2.1, y, z, 0.28, 0.9, "#a5abb2"); } return; }
  if (kind === 0) { for (let i = 0; i < Math.floor((w - 2) / 2.5); i++) for (let k = 0; k < Math.floor((d - 2) / 3); k++) box(-w / 2 + 2.2 + i * 2.5, y + 0.35, -d / 2 + 2.4 + k * 3, 2.1, 0.14, 2.3, "#27406b", { rx: -0.24, rough: 0.3 }); return; }
  if (kind === 1) { slab(`rg${w.toFixed(1)}${d.toFixed(1)}`, () => rounded(w - 2, d - 2, 0.6), 0, y, 0, 0.25, "#93ad66"); for (let i = 0; i < w * d / 9; i++) bush(span(-w / 2 + 1.6, w / 2 - 1.6), y + 0.2, span(-d / 2 + 1.6, d / 2 - 1.6), span(0.45, 0.95)); return; }
  if (kind === 2) { can(0, y, 0, Math.min(w, d) * 0.36, 0.3, "#5b626c"); can(0, y + 0.3, 0, Math.min(w, d) * 0.31, 0.04, "#e9e4d6"); can(0, y + 0.34, 0, Math.min(w, d) * 0.27, 0.03, "#5b626c"); box(-0.8, y + 0.37, 0, 0.4, 0.04, 2.8, "#e9e4d6"); box(0.8, y + 0.37, 0, 0.4, 0.04, 2.8, "#e9e4d6"); box(0, y + 0.37, 0, 1.4, 0.04, 0.4, "#e9e4d6"); return; }
  for (let i = 0; i < 2 + w * d / 45; i++) { const x = span(-w / 2 + 1.8, w / 2 - 1.8), z = span(-d / 2 + 1.8, d / 2 - 1.8); if (rnd() < 0.55) { block(x, y, z, 1.8, 1, 1.4, "#c3c6c8", 0.15); can(x, y + 1, z, 0.48, 0.1, "#4c525b"); } else if (rnd() < 0.5) can(x, y, z, 0.35, 1.4, "#a5abb2"); else block(x, y, z, 2.6, 1.7, 2, "#b6aa98", 0.12); }
}
/** A plain building, already moved to its place. */
function house(w: number, h: number, d: number, wall: string, glass = GLASS, kind = 3, o: Parameters<typeof windows>[5] = {}) {
  block(0, 0, 0, w, h, d, wall, 0.28); block(0, 0, 0, w + 0.35, 0.6, d + 0.35, "#8d8a83", 0.12); windows(w, h, d, 0.5, glass, o);
  slab(`edge${w.toFixed(1)},${d.toFixed(1)}`, () => rounded(w + 0.3, d + 0.3, 0.4, 0.55), 0, h - 0.1, 0, 0.75, wall); box(0, h, 0, w - 0.7, 0.08, d - 0.7, "#a9a69d"); roof(w - 0.8, d - 0.8, h + 0.08, kind);
}
export function tree(x: number, y: number, z: number, s = 1) { const c = pick(LEAF), t = span(0, 6); if (rnd() < 0.16) { can(x, y, z, 0.14 * s, 0.8 * s, "#6d5138"); for (const [h, r] of [[0.6, 1.05], [1.6, 0.82], [2.5, 0.56]] as const) can(x, y + h * s, z, r * s, 1.6 * s, "#47714f", { rough: 0.95 }, 0.02); return; } can(x, y, z, 0.16 * s, 1.3 * s, "#6d5138"); ball(x, y + 2.1 * s, z, 1.15 * s, c, { sy: 1.2 * s, rough: 0.95 }); ball(x + Math.cos(t) * 0.6 * s, y + 1.6 * s, z + Math.sin(t) * 0.6 * s, 0.8 * s, c, { rough: 0.95 }); ball(x - Math.cos(t) * 0.55 * s, y + 1.75 * s, z - Math.sin(t) * 0.55 * s, 0.75 * s, pick(LEAF), { rough: 0.95 }); }
export const bush = (x: number, y: number, z: number, s = 0.6) => ball(x, y + s * 0.35, z, s, pick(LEAF), { sy: s * 0.8, rough: 0.95 });
export const person = (x: number, y: number, z: number) => { can(x, y, z, 0.2, 0.75, pick(["#d94f3d", "#3a6ea5", "#f0b429", "#f3efe6", "#2f3a4a", "#5a9367", "#8d5a97"]), {}, 0.7); ball(x, y + 0.95, z, 0.2, pick(["#f0c8a0", "#8c5a3c", "#c98f62", "#5c3a28"])); };
const CARS = ["#e8e6df", "#d5493b", "#2f3944", "#4f7fb0", "#efb73e", "#9aa3ad", "#5f8f6b", "#f4f2ec"];
function wheels(long: number, wide: number, r = 0.36) { for (const x of [-long, long]) for (const z of [-wide, wide]) can(x, r, z - 0.12, r, 0.24, "#22252b", { rx: Math.PI / 2 }); }
export function car(x: number, y: number, z: number, ry: number, c = pick(CARS)) { at(x, y, z, () => { wheels(1.15, 0.8); block(0, 0.28, 0, 3.7, 0.75, 1.7, c, 0.28, { rough: 0.35 }); block(-0.2, 0.85, 0, 2, 0.72, 1.5, "#28333f", 0.28, { rough: 0.2 }); block(-0.2, 1.42, 0, 1.6, 0.18, 1.35, c, 0.08, { rough: 0.35 }); for (const s of [-0.55, 0.55]) { box(1.84, 0.6, s, 0.06, 0.2, 0.32, "#fff6d8"); box(-1.84, 0.6, s, 0.06, 0.2, 0.32, "#c42b2b"); } }, ry); }
export function van(x: number, y: number, z: number, ry: number, c = pick(["#f4f2ec", "#f08a3c", "#3d8f86", "#e8e6df"])) { at(x, y, z, () => { wheels(1.9, 0.95, 0.42); block(-0.75, 0.45, 0, 4.4, 2.5, 2.1, c, 0.2, { rough: 0.45 }); block(2.2, 0.45, 0, 1.6, 1.8, 2, pick(["#e8e6df", "#d5493b", "#2f6fb3"]), 0.3, { rough: 0.4 }); box(2.95, 1.35, 0, 0.14, 0.7, 1.6, "#28333f", { rough: 0.2 }); }, ry); }
export function bus(x: number, y: number, z: number, ry: number, c = pick(["#efb73e", "#d5493b", "#3f8fb0"])) { at(x, y, z, () => { wheels(2.7, 1, 0.45); block(0, 0.4, 0, 8.4, 2.6, 2.3, c, 0.35, { rough: 0.4 }); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) box(-3 + i * 1.5, 1.6, s * 1.13, 1.2, 0.85, 0.08, "#28333f", { rough: 0.2 }); box(4.18, 1.3, 0, 0.1, 1.2, 1.9, "#28333f", { rough: 0.2 }); block(-0.6, 2.95, 0, 3, 0.35, 1.4, "#f4f2ec", 0.12); }, ry); }
function lamp(x: number, y: number, z: number) { can(x, y, z, 0.07, 3.2, "#3a4049"); ball(x, y + 3.3, z, 0.24, "#fff1c4"); }
function lot(x: number, z: number, w: number, d: number, y: number) { box(x, y, z, w, 0.06, d, "#565b64"); const n = Math.floor(w / 2.5); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) box(x - (n * 2.5) / 2 + i * 2.5, y + 0.06, z + s * (d / 2 - 2.1), 0.12, 0.03, 4, "#e9e4d6"); for (let i = 0; i < n; i++) for (const s of [-1, 1]) if (rnd() < 0.72) car(x - (n * 2.5) / 2 + 1.25 + i * 2.5, y + 0.06, z + s * (d / 2 - 2.2), s * Math.PI / 2); }

// ---- the ground --------------------------------------------------------------
export const PAD = 0.35;
/** One city block: a pavement with a lawn or a paved yard inside. */
function pad(x: number, z: number, w: number, d: number, yard = LAWN, r = 3) { slab(`pad${w},${d},${r}`, () => rounded(w, d, r), x, 0, z, PAD, WALK); slab(`yard${w},${d},${r}`, () => rounded(w - 3, d - 3, Math.max(0.6, r - 1.5)), x, 0, z, PAD + 0.12, yard); }
/** Trees, lamps and people around the edge of a block. */
function edge(x: number, z: number, w: number, d: number, thick = 1) {
  for (const [long, ex] of [[w, 1], [d, 0]] as const) for (const s of [-1, 1]) for (let p = -long / 2 + 2.6; p < long / 2 - 2; p += 3.1) { const out = ((ex ? d : w) / 2 - 1.75) * s, px = x + (ex ? p : out), pz = z + (ex ? out : p); if (rnd() < 0.78 * thick) tree(px + span(-0.4, 0.4), PAD, pz + span(-0.2, 0.2), span(0.65, 1.15)); else bush(px, PAD, pz, span(0.5, 0.95)); if (rnd() < 0.5) bush(px + span(-1, 1) * (ex ? 1.4 : 0.2), PAD, pz + span(-1, 1) * (ex ? 0.2 : 1.4), span(0.35, 0.65)); const far = ((ex ? d : w) / 2 - 0.75) * s; if (rnd() < 0.42) { const at = (ex ? x : z), l = long / 2 - 3.2; walker(x + (ex ? p + 1.2 : far), PAD, z + (ex ? far : p + 1.2), ex ? "x" : "z", at - l, at + l); } if (rnd() < 0.2) lamp(x + (ex ? p - 1.3 : (w / 2 - 0.35) * s), PAD, z + (ex ? (d / 2 - 0.35) * s : p - 1.3)); }
}

// ---- places ------------------------------------------------------------------
const awning = (x: number, y: number, z: number, w: number, c: string) => { const n = Math.round(w / 0.8); for (let i = 0; i < n; i++) box(x - w / 2 + (i + 0.5) * (w / n), y, z, w / n, 0.16, 1.9, i % 2 ? "#f7f3ea" : c, { rx: 0.42 }); };
const PLACES: Record<string, () => void> = {
  shop() { house(18, 7.5, 14, "#efe6d6", GLASS, 9, { step: 2.4, wide: 1.5 }); awning(0, 3, 7.9, 17, "#e8553f"); box(0, 0.5, 7.02, 16, 2.4, 0.2, "#2c4155", { rough: 0.2 }); sign("SHOP", 0, 5, 7.3, 1.7, "#e8553f", "#fff"); icon("bag", 0, 7.6, 0, 4.9); for (const s of [-1, 1]) block(s * 6.6, 7.6, -3, 2.6, 1.3, 2, "#c3c6c8", 0.2); },
  cafe() { house(15, 6, 13, "#a9674a", "#2d3a44", 9, { step: 2.2 }); awning(0, 3, 7.4, 14, "#2f7a5f"); sign("COFFEE", 0, 4.4, 6.8, 1.5, "#2f7a5f", "#fff"); icon("coffee", 0, 6.1, 0, 4.1, 0, "#f3efe6"); for (let i = 0; i < 5; i++) { const x = -7 + i * 3.5; can(x, 0.1, 10.2, 0.08, 2.3, "#8d8a83"); can(x, 2, 10.2, 1.4, 0.7, i % 2 ? "#e8553f" : "#f7f3ea", {}, 0.05); can(x, 0.1, 10.2, 0.6, 0.8, "#f3efe6"); person(x + 1, 0.1, 10.2); } },
  rocket() { can(0, 0, 0, 8.6, 0.5, "#8d8f94"); can(0, 0.5, 0, 6.8, 0.5, "#6b7079"); for (let i = 0; i < 16; i++) box(Math.cos(i * 0.3927) * 7.7, 0.52, Math.sin(i * 0.3927) * 7.7, 1.5, 0.05, 0.7, "#efb73e", { ry: -i * 0.3927 }); icon("rocket", 0, 1.3, 0, 7.4, 0.55, undefined, (t) => Math.max(-9, t - stage.done) * 0.95); for (const s of [0.55, 1.85]) dust(0, 0.6, 0, () => stage.done + s, 6.5, 0.95, 26, "#f3eee2"); at(-6, 0, -4, () => mast(17, "#d5493b", 1.5)); for (const y of [6, 11]) box(-3.6, y, -2.6, 4.6, 0.35, 0.7, "#d5493b", { ry: -0.5 }); for (const [x, z] of [[8, -7.5], [4.6, -8.8]] as const) { can(x, 0, z, 1.5, 4, "#f3efe6"); ball(x, 4, z, 1.5, "#f3efe6"); } house2(8.2, 7.6, 5, 3, 4, "#e8e6df"); },
  bank() { block(0, 0, 0, 18, 1, 14, "#d8d2c2", 0.1); block(0, 1, 0, 16.6, 0.8, 12.6, "#e2dccd", 0.1); block(-0.4, 1.8, -0.5, 14, 6, 10, "#efe9db", 0.15); for (let i = 0; i < 7; i++) can(-7 + i * 2.33, 1.8, 5.2, 0.55, 6, "#f7f3ea"); for (let i = 0; i < 5; i++) can(7.6, 1.8, -5 + i * 2.33, 0.55, 6, "#f7f3ea"); block(0, 7.8, 0, 17, 1.6, 13, "#efe9db", 0.15); sign("BANK", 0, 7.9, 6.4, 1.1, "#efe9db", "#3a4049"); icon("coin", 0, 9.4, 0, 3.8); },
  robots() { house(18, 8, 14, "#3f7f78", "#cfe5e0", 9, { step: 3, wide: 2.2, floor: 3.4, tall: 1.7 }); for (const x of [-6.5, -3.4]) { can(x, 8, -4.4, 1, 6, "#e9e4d6"); can(x, 12, -4.4, 1.03, 0.9, "#d5493b"); } icon("robot", 3, 8.1, 0.4, 4.3); sign("ROBOTS", -1, 5.6, 7.2, 1.5, "#26514c", "#fff"); },
  cloud() { house(19, 9.5, 15, "#e6eaee", "#5f8fbf", 9, { band: true }); icon("cloud", 0, 9.6, 0, 5.2, 0.4); for (let i = 0; i < 7; i++) block(-7.6 + i * 2.5, 9.6, 5.4, 1.5, 2, 1.5, "#434b57", 0.12); sign("CLOUD", 2, 6.2, 7.8, 1.6, "#3f7fc0", "#fff"); },
  cinema() { house(19, 9, 14, "#7a2f3f", "#f4d58a", 9, { step: 3.2, wide: 0.5, tall: 1.9, floor: 3.2 }); block(0, 3.4, 8, 14, 1.8, 2.4, "#f7f3ea", 0.2); sign("NOW SHOWING", 0, 3.6, 9.1, 1.2, "#f7f3ea", "#b3263a"); icon("camera", 0, 9.1, 0, 4.7, 0.3); },
  gifts() { const c = "#e95f86"; block(0, 0, 0, 14, 10, 13, c, 0.5, { rough: 0.5 }); block(0, 8.6, 0, 15.2, 2.4, 14.2, c, 0.5, { rough: 0.5 }); block(0, 0.1, 0, 2.6, 11.2, 14.5, "#f8c33c", 0.2); block(0, 0.1, 0, 15.5, 11.2, 2.6, "#f8c33c", 0.2); for (const s of [-1, 1]) add2(s); ball(0, 12.2, 0, 1.3, "#f8c33c"); for (const x of [-4.2, 4.2]) block(x, 3.4, 6.5, 3, 3, 0.3, "#7fc1d8", 0.1); block(0, 0, 7.4, 2, 3.4, 0.4, "#31506b", 0.15); sign("TOYS", 0, 6.8, 7.2, 1.5, "#fff", "#e95f86"); },
  clock() { house(17, 6.5, 13, "#b9835d", GLASS, 1); at(0, 6, 0, () => { block(0, 0, 0, 5.4, 11, 5.4, "#c99871", 0.25); block(0, 10.8, 0, 6.2, 0.9, 6.2, "#efe6d6", 0.2); can(0, 11.7, 0, 4.1, 3.6, "#3f7f78", { ry: Math.PI / 4 }, 0.02); for (const r of [0, Math.PI / 2]) at(0, 7.6, 0, () => { can(0, 0, 2.6, 2.05, 0.4, "#3a4049", { rx: Math.PI / 2 }); can(0, 0, 2.72, 1.8, 0.4, "#f7f3ea", { rx: Math.PI / 2 }); for (const [long, wide, by] of [[1.45, 0.24, 1], [1, 0.3, 1 / 12]] as const) moving((t, m) => put(m, 0, 0, 0, 0, 1, 1, 1, -by * (3 + t * 0.1) * 2 * Math.PI), () => box(0, -0.12, 3.16, wide, long, 0.08, "#22252b")); }, r); }); sign("STATION", 0, 4.4, 6.8, 1.3, "#efe6d6", "#7a4a2f"); },
  phone() { block(0, 0, 0, 19, 4, 15, "#d8dde3", 0.3); windows(19, 4, 15, 0.5, GLASS); for (const x of [-7.4, 7.4]) for (const z of [-4.5, 0, 4.5]) { block(x, 4, z, 2.4, 1.1, 2.4, "#b9c0c8", 0.2); can(x, 5.1, z, 0.75, 0.12, "#4c525b"); } for (let i = 0; i < 6; i++) person(-4.5 + i * 1.8, 4, 5 + (i % 2)); block(0, 4, 0, 10.5, 19, 2.6, "#262c3b", 0.9, { rough: 0.35 }); block(0, 5, 1.2, 9.4, 17, 0.4, "#5b6cf0", 0.18, { rough: 0.3 }); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) block(-2.9 + c * 2.9, 6.2 + r * 3.1, 1.55, 2.1, 2.1, 0.5, ["#ff6b4a", "#ffc019", "#2fc56d", "#ffffff", "#ff5d92", "#4fc3f7"][(r * 3 + c * 2) % 6]!, 0.22, { rough: 0.4 }); block(0, 20.6, 1.5, 3, 0.6, 0.3, "#262c3b", 0.15); },
  charts() { block(0, 0, 0, 20, 3, 15, "#dfe3e8", 0.3); windows(20, 3, 15, 0.4, GLASS); ([[-6.4, 9, "#f5b22b"], [0, 14, "#f0506e"], [6.4, 20, "#3f73ea"]] as const).forEach(([x, h, c]) => at(x, 3, 0, () => { block(0, 0, 0, 5.2, h, 8, c, 0.5, { rough: 0.4 }); windows(5.2, h, 8, 0.6, "#fdf6e3", { step: 1.5, wide: 0.8, floor: 2 }); })); },
  hospital() { house(20, 10, 9, "#f3f1ec", "#7fb4cc", 2, { band: true }); at(-5, 0, 7, () => house(9, 5.6, 6, "#f3f1ec", "#7fb4cc", 9)); icon("heart", -5, 5.7, 7, 2.9, 0.3); sign("HOSPITAL", 4, 8.2, 4.7, 1.3, "#d5493b", "#fff"); },
  post() { house(18, 7, 13, "#d9a441", "#35505f", 0); icon("mail", 0, 7, 3, 3.4, 0.2); sign("POST", 0, 4.6, 6.7, 1.5, "#2f5fb3", "#fff"); },
  books() { ([[0, "#3f73ea", 0], [2.4, "#e8553f", 0.12], [4.8, "#efb73e", -0.09], [7.2, "#2f7a5f", 0.05]] as const).forEach(([y, c, r]) => at(0, y, 0, () => { block(0, 0.2, 0, 17, 2, 13, "#f7f1e1", 0.15); block(0, 0, 0, 17.8, 0.4, 13.8, c, 0.15); block(0, 2, 0, 17.8, 0.38, 13.8, c, 0.15); block(0, 0, 6.6, 17.8, 2.4, 0.6, c, 0.2); for (let i = 0; i < 6; i++) box(-6.5 + i * 2.6, 0.7, 6.95, 1.4, 1.05, 0.1, "#fdf6e3"); }, r)); icon("star", 0, 9.6, 0, 3.2, 0.4); },
  arena() { can(0, 0, 0, 9.4, 5.4, "#e6e2d8", {}, 1.06); for (let i = 0; i < 28; i++) { const a = i * 0.2244; box(Math.sin(a) * 9.75, 0.8, Math.cos(a) * 9.75, 0.95, 3.6, 0.25, i % 2 ? "#d5493b" : "#31506b", { ry: a }); } can(0, 5.4, 0, 9.8, 0.05, "#7f8894"); can(0, 5.45, 0, 7.4, 0.1, "#5a9a48"); can(0, 5.55, 0, 2, 0.05, "#e9e4d6"); can(0, 5.6, 0, 1.8, 0.05, "#5a9a48"); for (let i = 0; i < 70; i++) { const a = rnd() * 6.28, r = span(7.8, 9.3); person(Math.cos(a) * r, 5.45, Math.sin(a) * r); } icon("trophy", 0, 5.6, 0, 3.6, 0.5); },
  bulbs() { house(16, 12, 14, "#56606e", "#9ec9dd", 9); icon("bulb", 0, 12.1, 0, 4.6); sign("IDEAS", 0, 9.4, 7.2, 1.5, "#efb73e", "#22252b"); },
  globe() { house(18, 7, 14, "#d9d4c6", "#4f7f9a", 9, { band: true }); icon("globe", 0, 7.1, 0, 5); sign("TRAVEL", 0, 4.7, 7.2, 1.4, "#3a6ea5", "#fff"); },
  music() { house(18, 8, 13, "#6b4a86", "#f4d58a", 9, { step: 2.6 }); icon("music", 0, 8.1, 0, 4.5, 0.3, "#f3b13c"); sign("LIVE", 0, 5.4, 6.7, 1.6, "#22252b", "#f4d58a"); },
  vault() { house(17, 9, 14, "#c9ccd6", "#46597a", 9); icon("lock", 0, 9.1, 0, 4.2, 0.3); sign("SAFE", 0, 6.4, 7.2, 1.5, "#2f55b8", "#fff"); },
  chat() { house(18, 11, 14, "#dfe8e4", "#4f8f8a", 9, { band: true }); icon("chat", 0, 11.1, 0, 4.4, 0.4); },
  police() { house(18, 8, 14, "#8fa3bd", "#2d3f5c", 9); icon("shield", 0, 8.1, 0, 4, 0.4); sign("POLICE", 0, 5.6, 7.2, 1.4, "#24478f", "#fff"); },
  target() { house(17, 9, 14, "#ead9c9", GLASS, 1); icon("target", 0, 9, 0, 4.2, 0.4); },
  boxes() { house(20, 7, 16, "#8f9aa5", "#dfe6ea", 0, { step: 3.4, wide: 2.4 }); for (const [x, y, z, s, r] of [[-7, 0, 10, 1.3, 0.2], [-4, 0, 10.4, 1.1, -0.2], [-5.6, 2.4, 10.1, 1.1, 0.5], [4, 0, 10, 1.4, 0]] as const) icon("box", x, y, z, s, r); },
  fire() { house(17, 7, 13, "#c8402f", "#f3efe6", 9, { step: 2.4 }); for (const x of [-5, 0, 5]) block(x, 0, 6.6, 3.8, 4, 0.3, "#f3efe6", 0.1); icon("bell", 0, 7.1, 0, 3.7); sign("FIRE", 0, 4.8, 6.8, 1.4, "#f3efe6", "#c8402f"); van(5, 0, 10, -Math.PI / 2, "#d5493b"); },
  frog() { slab("frogpond", () => rounded(19, 15, 6.5), 0, 0, 0, 0.12, "#d9cfae"); slab("frogwater", () => rounded(17.4, 13.4, 5.9), 0, 0, 0, 0.2, "#6fb0c4", { rough: 0.12 }); for (const [x, z, s] of [[-6, 3, 1.3], [5.6, 4, 1.6], [6.4, -2.4, 1.1], [-3.6, 5, 0.9], [-6.6, -2, 1]] as const) can(x, 0.2, z, s, 0.1, "#6c9a52"); ball(5.6, 0.7, 4, 0.45, "#f3a6c0"); can(0, 0, -0.6, 5.2, 0.9, "#c9c6ba"); figure(FERN.svg, 0, 0.9, -0.6, 9, 4.6, 0.62); },
  cats() { house(18, 7, 14, "#efe0c6", GLASS, 9, { step: 2.3 }); awning(0, 3, 7.9, 16, "#e0913c"); figure(MISO.svg, 0, 7, 0, 7.4, 3.6, 0.5); sign("PETS", 0, 4.8, 7.3, 1.5, "#e0913c", "#fff"); },
  crown() { house(16, 15, 13, "#e9dcc3", "#54718a", 9, { step: 1.9 }); icon("crown", 0, 15.1, 0, 4); sign("HOTEL", 0, 12.4, 6.8, 1.5, "#3f3a5f", "#f4d58a"); },
};
function add2(s: number) { ball(s * 2.1, 12.4, 0, 1.9, "#f8c33c", { sx: 2.3, sy: 1.25, sz: 1.5, rz: s * 0.5 }); }
function house2(x: number, z: number, w: number, h: number, d: number, c: string) { at(x, 0, z, () => house(w, h, d, c, GLASS, 9)); }
export function mast(h: number, c: string, w = 1.1) { for (const x of [-1, 1]) for (const z of [-1, 1]) box((x * w) / 2, 0, (z * w) / 2, 0.16, h, 0.16, c); const n = Math.floor(h / w); for (let i = 0; i <= n; i++) { const y = i * w; for (const s of [-1, 1]) { box(0, y, (s * w) / 2, w, 0.1, 0.1, c); box((s * w) / 2, y, 0, 0.1, 0.1, w, c); if (i < n) { box((-w / 2) * (i % 2 ? 1 : -1), y, (s * w) / 2, 0.09, w * 1.414, 0.09, c, { rz: (i % 2 ? -1 : 1) * Math.PI / 4 }); } } } }
// ---- moving ------------------------------------------------------------------
/** When the word was finished, on the city's own clock. The rocket and the crowd wait for it. */
export const stage = { done: Infinity };
export const clamp = (v: number) => Math.min(1, Math.max(0, v)); export const soft = (t: number, a: number, b: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** 0 to 1 with a small bounce past the end. */
export const spring = (age: number, long = 0.45) => { const k = clamp(age / long) - 1; return age <= 0 ? 0 : 1 + 2.4 * k * k * k + 1.4 * k * k; };
export const kick = (age: number, speed = 24, fade = 8) => (age <= 0 ? 0 : Math.exp(-age * fade) * Math.sin(age * speed));
/** Runs `fn` with its own random numbers, so it can't change the rest of the city. */
export const aside = (own: number, fn: () => void) => { const was = seed; seed = own; fn(); seed = was; };
/** Someone who walks up and down a pavement. */
function walker(x: number, y: number, z: number, along: "x" | "z", from: number, to: number) { const p = along === "x" ? x : z, wide = to - from, h = Math.abs(Math.sin(x * 12.9 + z * 78.2)), speed = (0.9 + h) * (h > 0.45 ? 1 : -1); at(along === "x" ? 0 : x, y, along === "x" ? z : 0, () => moving((t, m) => { const u = ((((p - from + speed * t) % (2 * wide)) + 2 * wide) % (2 * wide)), v = from + (u < wide ? u : 2 * wide - u), hop = Math.abs(Math.sin(t * 7 * Math.abs(speed) + h * 9)) * 0.1; put(m, along === "x" ? v : 0, hop, along === "x" ? 0 : v, 0, 1, 1, 1, Math.sin(t * 7 * speed + h * 9) * 0.07); }, () => person(0, 0, 0))); }

/** A puff of dust that spreads out from a ring of points. */
export const dust = (x: number, y: number, z: number, when: number | (() => number), wide: number | [number, number], size: number, n: number, c: string) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + x, far = 0.75 + 0.5 * Math.abs(Math.sin(i * 7.3 + z)), big = size * (0.6 + 0.7 * Math.abs(Math.sin(i * 3.1 + x))); at(x, y, z, () => moving((t, m) => { const k = (t - (typeof when === "number" ? when : when())) / 0.75; if (k <= 0 || k >= 1) return m.makeScale(0, 0, 0); const o = 1 - (1 - k) ** 3, [rx, rz] = typeof wide === "number" ? [wide, wide] : wide, r = 0.72 + 0.5 * o * far; return put(m, Math.cos(a) * r * rx, o * 1.6 * far, Math.sin(a) * r * rz, 0, big * Math.sin(Math.min(1, k * 3.5) * 1.57) * (1 - k * k)); }, () => ball(0, 0, 0, 1, c, { rough: 1 }))); } };

/** People in the square. They jump when the word is finished. */
function crowd() { const stand = (x: number, z: number, i: number) => at(x, PAD + 0.16, z, () => moving((t, m) => { const h = Math.abs(Math.sin(i * 12.99)), age = t - stage.done; put(m, 0, Math.abs(Math.sin(t * 2.4 + i)) * 0.05 + (age > 0 && age < 3.4 ? Math.max(0, Math.sin(age * 9 + h * 6)) * 0.75 * (1 - soft(age, 2.2, 3.4)) : 0), 0); }, () => person(0, 0, 0))); for (let i = 0; i < 16; i++) stand(span(33, 39), span(12, 19), i); for (let i = 0; i < 14; i++) stand(span(-36, 34), span(18.6, 19.6), i + 16); }

// ---- the plan ----------------------------------------------------------------
const COLS = [-125, -94, -63, -31, 0, 31, 63, 94, 125], ROWS = [-137, -106, -75, -44, 44, 75, 106, 137], B = 24;
const WHERE: Record<string, string> = { "-31,44": "shop", "0,44": "cafe", "31,44": "rocket", "63,13.75": "frog", "63,-13.75": "robots", "-31,-44": "cloud", "0,-44": "crown", "31,-44": "cinema", "-63,13.75": "gifts", "-63,-13.75": "clock", "63,44": "bank", "63,-44": "music", "-63,44": "phone", "-63,-44": "charts", "0,75": "hospital", "31,75": "books", "-31,75": "post", "94,13.75": "vault", "94,-13.75": "bulbs", "-94,-13.75": "fire", "-94,13.75": "boxes", "94,-44": "cats", "63,75": "arena", "-31,-75": "target", "0,-75": "globe", "-63,-75": "police", "31,-75": "chat", "-94,-44": "arena", "-94,44": "police", "-63,75": "cats" };
export async function city(): Promise<{ step(): void; mix(k: number): void }> {
  let k = 1;
  box(0, -0.5, 0, 420, 0.5, 420, ROAD, { rough: 0.95 });
  // The word's own block, with the road curving around it.
  slab("park", () => rounded(88, 48, 12), 0, 0, 0, PAD, WALK); slab("park2", () => rounded(85.6, 45.6, 11), 0, 0, 0, PAD + 0.1, LAWN); seed = 1721649503;
  for (const [w, d] of [[88, 48]] as const) for (const [long, ex] of [[w, 1], [d, 0]] as const) for (const s of [-1, 1]) for (let p = -long / 2 + 12; p < long / 2 - 11; p += 2.7) { const o = (ex ? d : w) / 2 - 2.6; if (rnd() < 0.72) tree(ex ? p : o * s, PAD, ex ? o * s : p, span(0.7, 1)); else bush(ex ? p : o * s, PAD, ex ? o * s : p, 0.8); if (rnd() < 0.3) walker(ex ? p : (o + 1.8) * s, PAD, ex ? (o + 1.8) * s : p, ex ? "x" : "z", -long / 2 + 12, long / 2 - 12); }
  seed = 865043206; crowd();
  const seen = (x: number, z: number) => Math.abs(x - z) * 0.707 < 98 && Math.abs(x + z) * 0.375 < 66;
  const more = (x: number, z: number) => Math.abs(x - z) * 0.707 < 128 && Math.abs(x + z) * 0.375 < 84;
  const spots: [number, number, number, number][] = []; for (const x of COLS) { for (const z of ROWS) spots.push([x, z, B, B]); if (Math.abs(x) > 40) for (const z of [-13.75, 13.75]) spots.push([x, z, B, 20.5]); }
  for (const [x, z, w, d] of spots) {
    await breathe();
    const build = () => { const place = WHERE[`${x},${z}`]; pad(x, z, w, d, place && !["rocket", "arena"].includes(place) && rnd() < 0.35 ? "#bdb8aa" : LAWN); edge(x, z, w, d);
    if (place) { at(x, PAD + 0.12, z - 0.6, PLACES[place]!, 0, ["phone", "charts", "boxes", "hospital", "cinema", "cloud"].includes(place) ? 0.93 : d < 22 ? 0.97 : 1.02); return; }
    const kind = rnd(), wall = pick(["#d8d0bf", "#a86f55", "#c7ccd1", "#8c98a4", "#e6ddca", "#b98c6a", "#6f7c8b", "#cfc3ad"]);
    at(x, PAD + 0.12, z, () => {
      if (kind < 0.2) { can(0, 0, 0, 5.4, 0.1, "#c9b98f", { sz: 4 } as any); slab("pond", () => rounded(12, 8, 3.9), -1, 0, 1, 0.14, "#5fa8c4", { rough: 0.15 }); for (let i = 0; i < 34; i++) { const a = rnd() * 6.28, r = span(7, 9.4); tree(Math.cos(a) * r, 0, Math.sin(a) * r, span(0.8, 1.35)); } for (let i = 0; i < 9; i++) person(span(-8, 8), 0.1, pick([-6, 6.5])); }
      else if (kind < 0.42) { lot(0, 4.6, 18, 10.5, 0.02); at(0, 0, -5.4, () => house(18, span(5, 9), 7.6, wall, GLASS, pick([0, 1, 3]))); }
      else if (kind < 0.7) { at(-5, 0, -1, () => house(9, span(9, 17), 15, wall, GLASS, pick([0, 1, 3]))); at(5.4, 0, -3, () => house(9, span(5, 10), 11, pick(["#d8d0bf", "#c7ccd1", "#b98c6a"]), GLASS, pick([0, 1, 2]))); for (let i = 0; i < 7; i++) tree(span(2, 9), 0, span(4.5, 8.5), span(0.8, 1.2)); }
      else house(18, span(7, 15), 16, wall, pick([GLASS, "#5f8fa8"]), pick([0, 1, 2, 3]), rnd() < 0.4 ? { band: true } : {});
    });
    }; if (seen(x, z)) build(); else if (more(x, z)) aside(Math.round(9000 + x * 7 + z * 13), build);
  }
  // Lines, crossings and traffic.
  const lines = (long: number, x: number, z: number, along: boolean) => { for (let p = -long / 2; p < long / 2; p += 3.4) along ? box(x + p, 0, z, 1.7, 0.03, 0.18, "#e9e4d6") : box(x, 0, z + p, 0.18, 0.03, 1.7, "#e9e4d6"); };
  const X = [-109.5, -78.5, -47.5, 47.5, 78.5, 109.5], Z = [-121.5, -90.5, -59.5, -28, 28, 59.5, 90.5, 121.5];
  for (const z of Z) for (const x of COLS) lines(17, x, z, true);
  for (const x of [...X, -15.5, 15.5]) for (const z of [...ROWS, ...(Math.abs(x) > 20 ? [-13.75, 13.75] : [])]) lines(16, x, z, false);
  let roads!: ReturnType<typeof traffic>; const SORTS: [long: number, most: number, draw: () => void][] = [[3.7, 160, () => car(0, 0, 0, 0)], [6.1, 70, () => van(0, 0, 0, 0)], [8.4, 36, () => bus(0, 0, 0, 0)]];
  aside(777, () => { roads = traffic(X, [-15.5, 15.5], Z, 28, rnd, 210, SORTS); SORTS.forEach(([, most, draw], sort) => { for (let i = 0; i < most; i++) moving((_, m) => { const p: Ride | undefined = roads.at(sort, i, k); return p ? put(m, p.x, 0.02, p.z, p.a) : m.makeScale(0, 0, 0); }, draw); }); });
  for (const x of [...X, -15.5, 15.5]) for (const z of Z) { if (!more(x, z)) continue; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const o = -2.5 + i; if (Math.abs(x) > 20 || Math.abs(z) > 28.5 || s * z > 0) box(x + o, 0.01, z + s * 5.1, 0.52, 0.03, 1.8, "#e9e4d6"); if (!(Math.abs(z) === 28 && Math.abs(x) === 47.5 && s * x < 0)) box(x + s * 5.1, 0.01, z + o, 1.8, 0.03, 0.52, "#e9e4d6"); } }
  return { step: roads.step, mix: (v) => { k = v; } };
}
