// Whatever is alive: little people with any SVG for a head, birds, fish, a boat, and flags in the wind.
import * as T from "three";
import type { IconName } from "../icon-set";
import type { Look } from "./film";
import { hue, iconPieces, type Part, type Put, type Spot, type Stage } from "./parts";
import { clamp, ease, join, lerp, move, piece, rnd, sheet, skin, solid, span, turned, type Piece } from "./shapes";

/** What someone is busy with. */
export type Does = "stand" | "walk" | "wave" | "dig" | "fish" | "sit" | "sleep" | "dance" | "cheer" | "push" | "run";
export interface Person extends Spot {
  /** Their height. */ tall?: number;
  /** The color of their clothes. */ wears?: string;
  /** What they do. It can follow the number: `(value) => (value > 0.9 ? "cheer" : "dig")`. */ does?: Does | ((value: number, time: number) => Does);
  /** Corners of the round they walk, over and over. */ path?: [x: number, z: number][];
  /** One of moodmark's icons, held up high. */ holds?: IconName;
  /** They turn up once the number gets here. */ joins?: number;
}

// Every number a pose can change, as a share of the person's height or in radians.
const REST = { hop: 0, turn: 0, lean: 0, tilt: 0, flat: 0, look: 0, nod: 0, cock: 0, armA: 0, armB: 0, sideA: 0.2, sideB: 0.2, legA: 0, legB: 0 };
type Bones = typeof REST;
const BONES = Object.keys(REST) as (keyof Bones)[], TAU = Math.PI * 2;
/** Goes 0 to 1 once in every `every` seconds, taking `long` seconds. */
const now = (t: number, every: number, long: number) => clamp((t - Math.floor(t / every) * every) / long);
const POSES: Record<Does | "swim", (t: number) => Partial<Bones>> = {
  stand: (t) => ({ flat: Math.sin(t * 2.2) * 0.012, look: Math.sin(t * 0.5) * Math.sin(t * 0.31 + 1) * 1.1, cock: Math.sin(t * 0.7) * 0.07 }),
  walk: (t) => { const s = Math.sin(t * 8.5); return { legA: s * 0.8, legB: -s * 0.8, armA: -s * 0.65, armB: s * 0.65, hop: Math.abs(Math.cos(t * 8.5)) * 0.035, tilt: s * 0.05, lean: 0.07, cock: -s * 0.05 }; },
  wave: (t) => ({ sideA: 2.05 + Math.sin(t * 11) * 0.4, armA: 0.15, tilt: 0.06, cock: -0.12, flat: Math.sin(t * 5.5) * 0.015 }),
  dig: (t) => { const u = now(t, 1.7, 1.7), down = ease(0.05, 0.3, u) * ease(0.62, 0.42, u), up = ease(0.45, 0.62, u) * ease(1, 0.75, u); return { lean: 0.22 + down * 0.38 - up * 0.2, armA: 1 - down * 0.5 + up * 0.5, armB: 0.8 - down * 0.4 + up * 0.6, sideA: 0, sideB: 0, turn: up * 0.6, legA: 0.25, legB: -0.25, nod: 0.2 }; },
  fish: (t) => { const tug = Math.sin(now(t, 5.3, 0.9) * Math.PI) ** 2; return { hop: -0.13, legA: 1.45 + Math.sin(t * 2.4) * 0.12, legB: 1.45 - Math.sin(t * 2.4) * 0.12, armA: 1.05 + tug * 0.5, armB: 1.05 + tug * 0.5, sideA: -0.2, sideB: -0.2, lean: -tug * 0.3, nod: 0.1 - tug * 0.2, look: Math.sin(t * 0.6) * 0.25 }; },
  sit: (t) => ({ hop: -0.13, legA: 1.45 + Math.sin(t * 2.7) * 0.2, legB: 1.45 - Math.sin(t * 2.7) * 0.2, sideA: 0.45, sideB: 0.45, armA: -0.3, armB: -0.3, look: Math.sin(t * 0.55) * 0.6, cock: Math.sin(t * 0.9) * 0.08 }),
  sleep: (t) => ({ lean: -1.5, hop: 0.13, sideA: 1.1, sideB: 0.6, legA: 0.05, legB: 0.18, flat: Math.sin(t * 1.5) * 0.045, cock: 0.22 }),
  dance: (t) => { const s = Math.sin(t * 5.2); return { hop: Math.abs(s) * 0.07, turn: Math.sin(t * 2.6) * 0.6, tilt: s * 0.14, cock: -s * 0.2, sideA: 1.5 + s * 1.1, sideB: 1.5 - s * 1.1, legA: s * 0.35, legB: -s * 0.35, flat: -Math.abs(Math.cos(t * 5.2)) * 0.05 }; },
  cheer: (t) => { const u = Math.abs(Math.sin(t * 5)); return { hop: u * 0.17, sideA: 2.15 + Math.sin(t * 15) * 0.25, sideB: 2.15 - Math.sin(t * 15) * 0.25, legA: u * 0.3, legB: -u * 0.3, flat: u < 0.25 ? -0.1 * (1 - u * 4) : 0.03, nod: -0.2 }; },
  push: (t) => { const s = Math.sin(t * 7); return { legA: s * 0.75 - 0.2, legB: -s * 0.75 - 0.2, armA: 1.5, armB: 1.5, sideA: -0.05, sideB: -0.05, lean: 0.42 + Math.abs(s) * 0.05, nod: -0.25, hop: Math.abs(Math.cos(t * 7)) * 0.02 }; },
  run: (t) => { const s = Math.sin(t * 15); return { legA: s * 1.15, legB: -s * 1.15, armA: -s * 1.1 + 0.3, armB: s * 1.1 + 0.3, sideA: 0.3, sideB: 0.3, hop: Math.abs(Math.cos(t * 15)) * 0.09, lean: 0.24, tilt: s * 0.06, flat: Math.cos(t * 30) * 0.03, nod: -0.12 }; },
  swim: (t) => ({ lean: 0.35, armA: 1.5 + Math.sin(t * 4) * 0.9, armB: 1.5 + Math.sin(t * 4 + 2.6) * 0.9, legA: Math.sin(t * 9) * 0.4, legB: -Math.sin(t * 9) * 0.4, nod: -0.35, hop: Math.sin(t * 2) * 0.02 }),
};
const CLOTHES = ["#2f6bff", "#f2b33d", "#ef5b4c", "#19a37b", "#f1ece0", "#8a5cf0"], SOIL = { mud: "#b7a68b", sand: "#dcc59b", snow: "#eef3fb", red: "#c0603c" };
const heads = new WeakMap<Stage, Map<string, ReturnType<typeof solid>>>();
/** Every head is sculpted once, this tall, and shared by everyone who wears it. */
const HEAD = 0.67;
/** Lifted off zero, because the paint on toys gets dusty close to the ground. */
const UP = 0.8, clean = (p: Piece): Piece => ({ ...p, pos: p.pos.map((v, i) => (i % 3 === 1 ? v + UP : v)) }), DOWN = move(0, -UP, 0);
const flesh = (color: string, rough = 0.5): Look => ({ kind: "plain", color, rough });
const limb = (long: number, r: number, end: number) => turned([[0, 0.02], [r * 0.8, 0.012], [r, -0.01], [r, -long * 0.72], [end, -long * 0.8], [end, -long * 0.96], [end * 0.6, -long - end * 0.35], [0, -long - end * 0.45]], 14);

/** Someone small, with your SVG for a head. Tap them and they jump. */
export const folk = (svg: string, o: Person = {}): Part => ({ build: (s) => person(s, svg, o) });
async function person(s: Stage, svg: string, o: Person, seat?: { at: T.Matrix4; spot: T.Matrix4 }) {
  const H = o.tall ?? 1.2, does = o.does ?? (o.path ? "walk" : "stand"), task = typeof does === "function" ? does : () => does, all = new Set([0, 0.25, 0.5, 0.75, 1].map((v) => task(v, 0))); for (const d of all) if (!(d in POSES)) throw new Error(`moodmark: nobody can "${d}". Use ${Object.keys(POSES).filter((k) => k !== "swim").join(", ")}.`); if (all.has("walk") && (o.path?.length ?? 0) < 2) throw new Error("moodmark: someone who walks needs a `path` with at least two corners.");
  let mine = heads.get(s); if (!mine) heads.set(s, (mine = new Map())); const made = mine.get(svg) ?? solid(svg, HEAD, { fat: 0.85, raise: 0.012, cells: Math.round(34 * Math.max(1, s.fine)) }); mine.set(svg, made); const { piece: head, map, main } = await made, /** The drawing is only on the front. */ face = { ...head, pos: head.pos.map((v) => (v * H * 0.56) / HEAD), uv: head.uv.map((v, i) => (i % 3 === 2 && head.nor[i]! < 0 ? 0 : v)) };
  const phase = rnd() * 20, wears = o.wears ?? CLOTHES[Math.floor(rnd() * CLOTHES.length)]!, pants = "#2b3040", parts: { at: T.Matrix4; from: () => T.Matrix4 }[] = [], b: Bones = { ...REST }, root = new T.Matrix4(), body = new T.Matrix4();
  // The round they walk: along each side, then a short rest at the corner.
  const corners = o.path ?? [], legs = corners.map((a, i) => { const c = corners[(i + 1) % corners.length]!, long = Math.hypot(c[0] - a[0], c[1] - a[1]); return { a, c, go: long / (H * 0.8), rest: span(0.2, 1.6) }; }), round = legs.reduce((n, l) => n + l.go + l.rest, 0);
  const start = o.at ?? corners[0] ?? [0, 0]; let last = 0, walked = rnd() * round, dir = o.turn ?? 0.6, tapped = -9, near = false, here = 0, speed = 0, digging = 0;
  const step = (v: number, t: number, level: number, still = false) => {
    const dt = clamp(t - last, 0, 0.1), snap = still || t <= last, soft = snap ? 1 : 1 - Math.exp(-dt * 9); last = t; const time = t + phase; let act: Does | "swim" = task(v, t), [x, z] = start, aim = o.turn ?? 0.6;
    if (corners.length) { if (act === "walk") walked = (walked + dt) % round; let u = walked; for (const l of legs) { if (u < l.go + l.rest) { const k = Math.min(1, u / l.go); x = lerp(l.a[0], l.c[0], k); z = lerp(l.a[1], l.c[1], k); aim = Math.atan2(l.c[0] - l.a[0], l.c[1] - l.a[1]); if (k === 1 && act === "walk") act = "stand"; break; } u -= l.go + l.rest; } if (task(v, t) !== "walk") aim = o.turn ?? 0.6; }
    const own = o.moves?.(v, t); x += own?.x ?? 0; z += own?.z ?? 0; aim += own?.turn ?? 0;
    let y = s.top(x, z) + (o.lift ?? 0) + (own?.y ?? 0); const deep = level - y; if (!seat && deep > H * 0.4) { y = level - H * 0.4; act = "swim"; }
    if (near && act !== "sleep" && t - tapped > 1.1) act = "wave";
    const p: Bones = { ...REST, ...POSES[act](time) }; if (o.holds) { p.sideA = 2.3; p.sideB = 2.3; p.armA = p.armB = 0; }
    for (const k of BONES) b[k] += (p[k] - b[k]) * soft; dir += Math.atan2(Math.sin(aim - dir), Math.cos(aim - dir)) * (snap ? 1 : 1 - Math.exp(-dt * 6)); digging = act === "dig" ? 1 : 0;
    // A tap: up, once around, and a soft landing.
    const j = clamp((t - tapped) / 0.75), jump = 4 * j * (1 - j), land = Math.sin(clamp((t - tapped - 0.72) / 0.3) * Math.PI), wide = 1 - b.flat * 0.6 + land * 0.12;
    // They turn up with a little bounce.
    const wanted = v >= (o.joins ?? 0) ? 1 : 0; if (snap) { here = wanted; speed = 0; } else { speed += ((wanted - here) * 170 - speed * 15) * dt; here = Math.max(0, here + speed * dt); }
    const size = Math.max(1e-4, here * (o.size ?? 1)); if (seat) root.copy(seat.at).multiply(seat.spot); else root.copy(move(x, y, z, dir)); root.multiply(move(0, (b.hop + jump * 0.62) * H, 0, b.turn + ease(0, 1, j) * TAU, size, b.lean + (o.lean ?? 0), b.tilt + (o.tilt ?? 0)));
    body.copy(root).multiply(new T.Matrix4().makeScale(wide, 1 + b.flat - land * 0.16, wide)); for (const q of parts) q.at.copy(body).multiply(q.from()); if (tapping) { tapping.at.set(0, H * 0.55, 0).applyMatrix4(root); tapping.r = H * 0.5 * here; }
  };
  const tapping = { at: new T.Vector3(), r: H * 0.5, hit: () => { tapped = last; }, near: (on: boolean) => { near = on; } }, up = () => clamp((last - tapped) / 0.75) < 1 && last > tapped;
  const add = (p: Piece, look: Look, tint: Put["tint"], from: () => T.Matrix4) => { const at = new T.Matrix4(); parts.push({ at, from }); puts.push([p, { look, tint, at, moving: !o.rests, cell: 0.14 }]); }, puts: [Piece, Put][] = [], cloth = hue(wears), dark = hue(pants);
  add(clean(face), { kind: "toy", map, wear: s.surface("rock") }, main.toArray() as Put["tint"], () => move(0, H * 0.42, 0, b.look, 1, b.nod, b.cock).multiply(DOWN));
  add(turned([[0, 0.17], [0.09, 0.17], [0.135, 0.2], [0.145, 0.27], [0.12, 0.38], [0.075, 0.45], [0, 0.46]].map(([r, y]) => [r! * H, y! * H]), 20), flesh(wears), cloth, () => new T.Matrix4());
  for (const n of [1, -1] as const) {
    add(limb(0.27 * H, 0.038 * H, 0.058 * H), flesh(wears), cloth, () => { const a = up() ? 0 : n > 0 ? b.armA : b.armB, out = up() ? 2.15 : n > 0 ? b.sideA : b.sideB; return move(n * 0.115 * H, 0.39 * H, 0, 0, 1, -a, n * out); });
    const leg = limb(0.19 * H, 0.052 * H, 0.056 * H); join(leg, turned([[0, 0.05], [0.045, 0.04], [0.062, 0.012], [0.058, -0.015], [0, -0.018]].map(([r, y]) => [r! * H, y! * H]), 14), new T.Matrix4().makeTranslation(0, -0.195 * H, 0.03 * H).multiply(new T.Matrix4().makeScale(1, 1, 1.45))); add(leg, flesh(pants), dark, () => move(n * 0.068 * H, 0.21 * H, 0, 0, 1, up() ? 0.5 * n : -(n > 0 ? b.legA : b.legB)));
  }
  if (all.has("dig")) {
    const spade = piece(); join(spade, turned([[0, 0.42], [0.05, 0.42], [0.05, 0.4], [0.016, 0.39], [0.016, -0.2], [0, -0.2]].map(([r, y]) => [r! * H, y! * H]), 10)); join(spade, turned([[0, 0.02], [0.075, 0], [0.08, -0.1], [0.05, -0.17], [0, -0.2]].map(([r, y]) => [r! * H, y! * H]), 16), move(0, -0.18 * H, 0).multiply(new T.Matrix4().makeScale(1, 1, 0.25)));
    add(spade, { kind: "plain", color: "#8b9099", rough: 0.35, metal: 0.4 }, [0.3, 0.3, 0.32], () => move(0, (0.27 - b.lean * 0.1) * H, 0.2 * H, 0, digging ? 1 : 1e-4, 0.75 - b.armA * 0.75));
    const soil = piece(); for (let i = 0; i < 7; i++) join(soil, turned([[0, 0.03], [0.026, 0.012], [0.028, -0.012], [0, -0.03]], 6), move(span(-0.1, 0.1), span(-0.08, 0.08), span(-0.1, 0.1), 0, span(0.6, 1.5))); add(soil, flesh(SOIL[s.ground], 0.9), hue(SOIL[s.ground]), () => { const u = now(last + phase, 1.7, 1.7), k = clamp((u - 0.5) / 0.38); return move((0.1 + k * 0.75) * H, (0.25 + 2.3 * k * (1 - k) - 0.25 * k) * H, (0.4 - k * 0.2) * H, k * 5, digging && k > 0 && k < 1 ? 1 : 1e-4); });
  }
  if (all.has("fish")) { const rod = piece(), tip = [0, 0.62 * H, 0.85 * H], tube = (a: number[], c: number[], r: number) => { const A = new T.Vector3(...a), C = new T.Vector3(...c), l = A.distanceTo(C); join(rod, turned([[0, 0], [r, 0], [r * 0.6, l], [0, l]], 6), new T.Matrix4().compose(A, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), C.sub(A).normalize()), new T.Vector3(1, 1, 1))); }; tube([0, 0, 0], tip, 0.016 * H); tube([0, tip[1]! - 1.05 * H, tip[2]!], tip, 0.005 * H); add(rod, flesh("#7a5230"), [0.2, 0.09, 0.03], () => move(0, 0.34 * H, 0.17 * H, 0, 1, (1.05 - b.armA) * 0.8)); }
  if (o.holds) for (const { piece: p, color, rough } of iconPieces(o.holds, H * 0.42)) add(p, flesh(color, rough), hue(color), () => move(0, H * 1.02, 0, 0, 1, -b.nod, -b.tilt));
  step(1, 0, -99, true); for (const [p, q] of puts) s.put(p, q); step(1, 0, -99, true); s.taps.push(tapping); s.every((v, t, film) => { step(v, t, film.level); film.moved = true; }, true);
}

/** Cloth with your drawing on it. It hangs from its left edge, and the wind does the rest. */
async function cloth(svg: string | undefined, color: string, w: number, h: number, sway: number): Promise<{ piece: Piece; look: (s: Stage) => Look }> {
  const c = document.createElement("canvas"); c.width = 640; c.height = Math.round((640 * h) / w); const g = c.getContext("2d")!; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  if (svg) { const img = new Image(); img.src = `data:image/svg+xml,${encodeURIComponent(svg.replace(/<svg([^>]*)>/, (_, a: string) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, "")} width="640" height="640">`))}`; await img.decode(); const k = Math.min(c.width, c.height) * 0.76; g.drawImage(img, (c.width - k) / 2, (c.height - k) / 2, k, k); }
  const map = new T.CanvasTexture(c); map.colorSpace = T.NoColorSpace; map.anisotropy = 8; const p = clean(sheet(30, 12, (u, v) => [u * w, v * h, 0], (u, v) => [u, v])); for (let i = 2; i < p.uv.length; i += 3) p.uv[i] = 1; return { piece: p, look: (s) => ({ kind: "toy", map, wear: s.surface("rock"), sway }) };
}
/** A flag on a pole, with your SVG on it. */
export const flag = (svg: string, o: Omit<Spot, "moves"> & { tall?: number; color?: string; /** How high it hangs, from 0 to 1. */ raised?: (value: number) => number } = {}): Part => ({ async build(s) {
  const tall = o.tall ?? 2.6, color = o.color ?? "#ffffff", [x, z] = o.at ?? [0, 0], y = s.top(x, z) + (o.lift ?? 0) - 0.05, w = tall * 0.42, h = w * 0.64, pole = turned([[0, 0], [0.05, 0], [0.03, 0.06], [0.024, tall], [0.045, tall + 0.02], [0.045, tall + 0.07], [0, tall + 0.1]], 14), home = move(x, y, z, o.turn ?? 0.6, 1, o.lean ?? 0, o.tilt ?? 0), at = new T.Matrix4(), hang = (v: number) => at.copy(home).multiply(move(0.02, lerp(tall * 0.3, tall - h - 0.04, clamp(o.raised?.(v) ?? 1)), 0)).multiply(DOWN), { piece: p, look } = await cloth(svg, color, w, h, 1);
  s.put(pole, { look: { kind: "plain", color: "#e9e4d8", rough: 0.4 }, tint: [0.7, 0.68, 0.6], at: home }); hang(1); s.put(p, { look: look(s), tint: hue(color), at, moving: true, blocks: false }); s.every((v, _, film) => { hang(v); film.moved = true; }, true);
} });

/** A small sailing boat. It follows the water, and rests on the ground when there is none. */
export const boat = (o: { at?: [x: number, z: number]; /** Corners of the round it sails. */ path?: [x: number, z: number][]; turn?: number; long?: number; color?: string; /** An SVG for the sail. */ sail?: string; /** An SVG for the head of everyone aboard, two at most. */ crew?: string[] } = {}): Part => ({ async build(s) {
  const L = (o.long ?? 2) / 2, at = new T.Matrix4(), deck = 0.3 * L, side = (x: number, y: number, z: number) => { const k = 0.44 + 0.02 * y; return (Math.hypot(x / k, (y - 0.42) / 0.5, z / (1.02 - 0.12 * (0.42 - y))) - 1) * 0.42; }, hull = skin((X, Y, Z) => { const x = X / L, y = Y / L - 0.06 * (Z / L) ** 2, z = Z / L, out = side(x, y, z), shell = Math.max(out, -(out + 0.055), y - 0.42), seat = Math.max(out, Math.abs(y - 0.24) - 0.025, Math.min(Math.abs(z - 0.42) - 0.13, Math.abs(z + 0.45) - 0.13)); return Math.min(shell, seat) * L; }, [-0.5 * L, -0.14 * L, -1.1 * L], [0.5 * L, 0.56 * L, 1.1 * L], 0.034 * L), color = o.color ?? "#e2563f";
  const mast = turned([[0, 0.02], [0.035, 0.02], [0.022, 1.75], [0, 1.77]].map(([r, y]) => [r! * L, y! * L]), 12), points = o.path ?? [o.at ?? [0, 0]], curve = points.length > 2 ? new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), true) : undefined, long = curve?.getLength() ?? 1, sail = await cloth(o.sail, "#fff8ea", 0.95 * L, 1.15 * L, 0.35), spread = new T.Matrix4();
  const go = (t: number, level: number) => { const u = curve ? ((t * 0.28) / long) % 1 : 0, p = curve ? curve.getPointAt(u) : new T.Vector3(points[0]![0], 0, points[0]![1]), d = curve?.getTangentAt(u), bed = s.top(p.x, p.z) + 0.1 * L, y = level - 0.1 * L, floats = ease(0, 0.12, y - bed); at.copy(move(p.x, Math.max(bed, y) + Math.sin(t * 1.4) * 0.03 * floats, p.z, d ? Math.atan2(d.x, d.z) : (o.turn ?? 0.6) + Math.sin(t * 0.4) * 0.08 * floats, 1, Math.sin(t * 1.15) * 0.045 * floats, lerp(0.22, Math.sin(t * 0.95) * 0.07, floats))); spread.copy(at).multiply(move(0.03 * L, 0.56 * L, 0.06 * L, 1.25 + Math.sin(t * 0.6) * 0.1 - Math.PI)).multiply(DOWN); };
  go(0, s.level); s.put(hull, { look: { kind: "plain", color, rough: 0.5 }, tint: hue(color), at, moving: true, blocks: false }); s.put(mast, { look: { kind: "plain", color: "#8c6239", rough: 0.6 }, tint: [0.26, 0.12, 0.04], at, moving: true, blocks: false }); s.put(sail.piece, { look: sail.look(s), tint: [0.9, 0.85, 0.75], at: spread, moving: true, blocks: false });
  s.every((_, t, film) => { go(t, film.level); film.moved = true; }, true); for (const [i, svg] of (o.crew ?? []).slice(0, 2).entries()) await person(s, svg, { does: i ? "wave" : "sit", tall: 0.8 * L }, { at, spot: move(0, deck - 0.02 * L, (i ? -0.45 : 0.42) * L, i ? 0.4 : 0) });
} });

/** Birds that glide in circles overhead. */
export const birds = (o: { count?: number; /** How high above the middle. */ high?: number; wide?: number; color?: string } = {}): Part => ({ build(s) {
  const color = o.color ?? "#fbfaf6", n = o.count ?? 3, body = piece(); join(body, turned([[0, -0.24], [0.02, -0.2], [0.055, -0.08], [0.06, 0.04], [0.045, 0.13], [0.035, 0.18], [0, 0.23]], 14), new T.Matrix4().makeRotationX(Math.PI / 2));
  for (let i = 0; i < n; i++) { const wide = (o.wide ?? 3.4) * span(0.65, 1.1), high = (o.high ?? 3.2) + span(-0.4, 0.6), ph = span(0, 20), pace = span(0.2, 0.3), at = new T.Matrix4(), wings = [1, -1].map((e) => ({ e, at: new T.Matrix4(), piece: sheet(8, 3, (u, v) => [e * u * 0.46, Math.sin(u * 2.4) * 0.035, (v - 0.5) * 0.17 * (1 - u ** 2 * 0.85) - u * u * 0.12], (u, v) => [u, v]) }));
    const fly = (t: number) => { const a = (t + ph) * pace, glide = ease(0.1, 0.6, Math.sin((t + ph) * 0.55)), flap = Math.sin((t + ph) * 11) * 0.6 * glide + 0.16; at.copy(move(Math.cos(a) * wide, high + Math.sin((t + ph) * 0.7) * 0.25, -Math.sin(a) * wide * 0.8 - 0.6, a + Math.PI, 1, 0, 0.28)); for (const w of wings) w.at.copy(at).multiply(move(w.e * 0.03, 0.02, 0.03, 0, 1, 0, w.e * flap)); }; fly(0);
    const put = { look: flesh(color, 0.6), tint: hue(color), moving: true, blocks: false, free: true }; s.put(body, { ...put, at }); for (const w of wings) s.put(w.piece, { ...put, at: w.at }); s.every((_, t, film) => { fly(t); film.moved = true; }, true); }
} });

/** Fish that swim around a spot, and jump now and then. They hide when the water is gone. */
export const fish = (o: { at?: [x: number, z: number]; count?: number; wide?: number; color?: string } = {}): Part => ({ build(s) {
  const [cx, cz] = o.at ?? [0, 0], color = o.color ?? "#ff8a3c", p = skin((x, y, z) => { const main = (Math.hypot(x / 0.055, y / 0.085, (z - 0.02) / 0.17) - 1) * 0.055, tail = Math.max(Math.abs(x) - 0.012, Math.abs(y) - 0.03 - (-z - 0.13) * 0.7, z + 0.12, -z - 0.25), fin = Math.max(Math.abs(x) - 0.01, y - 0.13 + Math.abs(z) * 0.6, -y, Math.abs(z) - 0.07); return Math.min(main, tail, fin); }, [-0.08, -0.14, -0.28], [0.08, 0.16, 0.22], 0.016);
  for (let i = 0; i < (o.count ?? 3); i++) { const at = new T.Matrix4(), wide = (o.wide ?? 0.8) * span(0.6, 1.1), ph = span(0, 30), every = span(6, 11), way = i % 2 ? 1 : -1; const go = (t: number, level: number) => { const q = t + ph, a = q * 0.75 * way, j = now(q, every, 0.95), leap = j > 0 && j < 1 ? 4 * j * (1 - j) : 0, x = cx + Math.cos(a) * wide, z = cz + Math.sin(a) * wide, room = level - s.top(x, z); at.copy(move(x, level - Math.min(0.2, room * 0.5) + leap * 0.75, z, (way > 0 ? -a : -a + Math.PI) + Math.sin(q * 9) * 0.22, room > 0.22 ? 1 : 1e-4, leap ? (j - 0.5) * 2.2 : 0)); }; go(0, s.level);
    s.put(p, { look: flesh(color, 0.3), tint: hue(color), at, moving: true, blocks: false, free: true }); s.every((_, t, film) => { go(t, film.level); film.moved = true; }, true); }
} });

/** Crabs that scuttle about, stop, and snap their claws. Tap one and it hops. */
export const crabs = (...spots: [x: number, z: number, size?: number][]): Part => ({ build(s) {
  const color = "#e5482f", shell = piece(), eyes = piece(), claw = piece(), leg = piece(), ball = (r: number, y = 0) => turned(Array.from({ length: 9 }, (_, i) => [Math.sin((i / 8) * Math.PI) * r, y + Math.cos((i / 8) * Math.PI) * r]), 14);
  join(shell, ball(0.13), new T.Matrix4().makeTranslation(0, 0.1, 0).multiply(new T.Matrix4().makeScale(1.15, 0.6, 0.85))); for (const e of [-1, 1]) { join(shell, turned([[0, 0.12], [0.014, 0.12], [0.014, 0], [0, 0]], 8), move(e * 0.05, 0.14, 0.07)); join(eyes, ball(0.027), move(e * 0.05, 0.27, 0.075)); }
  join(claw, turned([[0, 0.1], [0.022, 0.1], [0.022, 0], [0, 0]], 8), move(0, 0, 0, 0, 1, 0.7)); for (const e of [-1, 1]) join(claw, ball(0.045), new T.Matrix4().makeTranslation(e * 0.022, 0.11 + (e > 0 ? 0.02 : 0), 0.08).multiply(new T.Matrix4().makeScale(0.6, 1.15, 0.7))); join(leg, turned([[0, 0.02], [0.013, 0], [0.007, -0.13], [0, -0.14]], 6));
  for (const [x0, z0, size = 1] of spots) {
    const ph = span(0, 30), dir = span(0, 6), at = new T.Matrix4(), limbs = [-1, 1].flatMap((e) => [0, 1, 2].map((i) => ({ e, i, at: new T.Matrix4() }))), claws = [-1, 1].map((e) => ({ e, at: new T.Matrix4() })), tap = { at: new T.Vector3(), r: 0.3 * size, hit: () => { hit = last; }, near: () => {} }; let hit = -9, last = 0;
    // Out, a rest, back, a rest.
    const go = (t: number, level: number) => { last = t; const q = ((t + ph) % 7) / 7, k = q < 0.5 ? ease(0.05, 0.25, q) : 1 - ease(0.55, 0.75, q), runs = (q > 0.05 && q < 0.25) || (q > 0.55 && q < 0.75), j = clamp((t - hit) / 0.5), jump = 4 * j * (1 - j), off = (k - 0.5) * 1.1, x = x0 + Math.cos(dir) * off, z = z0 - Math.sin(dir) * off, y = s.top(x, z); at.copy(move(x, y + jump * 0.4 + (runs ? Math.abs(Math.sin(t * 24)) * 0.015 : 0), z, dir, y < level - 0.1 ? 1e-4 : size)); for (const l of limbs) l.at.copy(at).multiply(move(l.e * 0.12, 0.11, (l.i - 1) * 0.06, 0, 1, 0, l.e * (0.75 + (runs ? Math.sin(t * 26 + l.i * 2.1) * 0.4 : 0)))); for (const c of claws) c.at.copy(at).multiply(move(c.e * 0.13, 0.1 + (runs ? 0 : Math.max(0, Math.sin(t * 5 + c.e)) * 0.05) + jump * 0.08, 0.07, c.e * 0.3, 1)); tap.at.set(0, 0.12, 0).applyMatrix4(at); };
    go(0, -99); s.taps.push(tap); const put = { look: flesh(color, 0.35), tint: hue(color), moving: true, blocks: false, cell: 0.1 }; s.put(shell, { ...put, at }); s.put(eyes, { ...put, look: flesh("#17161c", 0.15), at }); for (const c of claws) s.put(claw, { ...put, at: c.at }); for (const l of limbs) s.put(leg, { ...put, at: l.at }); s.every((_, t, film) => { go(t, film.level); film.moved = true; }, true);
  }
} });

/** Snow that keeps falling over the whole world. */
export const snowfall = (o: { count?: number; /** Where it starts to fall. */ high?: number } = {}): Part => ({ build(s) {
  const p = piece(), high = o.high ?? 6.5, e = s.half - 0.15; for (let i = 0; i < (o.count ?? 260); i++) { const r = span(0.014, 0.032), flake = turned([[0, r], [r, 0], [0, -r]], 5), a = rnd(), b = rnd(); for (let k = 0; k < flake.uv.length; k += 3) { flake.uv[k] = a; flake.uv[k + 1] = b; } join(p, flake, move(span(-e, e), 0, span(-e, e))); }
  s.put(p, { look: { kind: "glow", color: "#dfe8ff", power: { value: 0.85 }, falls: high }, tint: [0.8, 0.85, 1], at: move(0, high, 0), moving: true, blocks: false, free: true }); s.every(() => {}, true);
} });
