// The word in the middle: letters go up floor by floor, then cranes lower the roofs.
import * as T from "three";
import { GLYPHS } from "./glyphs";
import { at, block, box, can, moving, put, rounded, shapesOf, slab } from "./kit";
import { PAD, aside, bush, clamp, dust, kick, mast, person, rnd, soft, span, spring, tree } from "./plan";

type XZ = [number, number];
interface Letter { ch: string; x: number; z: number; w: number; d: number; lands: number; by: number; n: number }
interface Crane { at: XZ; h: number; arm: number; rest: number; drop: number; pick: XZ; leaves: boolean; jobs: Letter[] }
const FLOORS = 5, UP = 2.15, HIGH = 11.5, HOME = PAD + HIGH, FIRST = 4, GAP = 0.29, SPACE = 45, NEVER = 1e9, BETWEEN = 0.086;
/** Four cranes. `pick` is where a roof comes up from. Two of them stay when the word is done. */
const SPOTS: Omit<Crane, "jobs">[] = [
  { at: [-40.5, -14], h: 33, arm: 34, rest: -2.6, drop: 6, pick: [-27, -30], leaves: true },
  { at: [-40.5, 14], h: 25, arm: 34, rest: 0.35, drop: 7, pick: [-27, 30], leaves: false },
  { at: [41, -16], h: 29, arm: 34, rest: Math.PI + 0.45, drop: 9, pick: [26, -31], leaves: false },
  { at: [41, -2], h: 22, arm: 37, rest: 5.1, drop: 6, pick: [29, 31], leaves: true },
];
/** The most letters that fit in one of the two rows. */
export const MOST = 10;
/** Keeps what the city can build from what someone typed, in one or two rows. Empty if there is nothing. */
export function rowsOf(text: string): string[] {
  const words = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").replace(/[–—]/g, "-").replace(/❤\ufe0f?|♡/g, "♥").replace(/&/g, "+").toUpperCase().split(/\s+/).map((w) => [...w].filter((c) => GLYPHS[c]).join("")).filter(Boolean);
  if (words.length === 1) { const w = words[0]!.slice(0, 2 * MOST), half = Math.ceil(w.length / 2); return w.length <= MOST ? [w] : [w.slice(0, half), w.slice(half)]; }
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]).sort((a, b) => Math.max(a[0]!.length, a[1]!.length) - Math.max(b[0]!.length, b[1]!.length));
  return (splits[0] ?? []).map((r) => r.slice(0, MOST).trim());
}
const wideOf = (ch: string) => (ch === " " ? SPACE : GLYPHS[ch]![1]) / 100;

export interface Word { /** When the last roof has settled. */ ends: number; build(): void; /** Brings the word down, starting at t. */ leave(t: number): void }
/** Plans a word: where each letter stands, which crane roofs it and when. Only the first word finds the park here. */
export function word(rows: string[], first: boolean): Word {
  const units = (r: string) => [...r].reduce((a, c) => a + wideOf(c), 0) + (r.length - 1) * BETWEEN, one = rows.length === 1, unit = Math.min(one ? 26 : 17.4, 75.6 / Math.max(...rows.map(units))), d = one ? Math.min(30, unit * (unit < 14 ? 2.1 : 1.25)) : Math.min(17.4, unit * 1.7);
  const letters: Letter[] = rows.flatMap((row, r) => { let x = (-units(row) * unit) / 2; return [...row].flatMap((ch) => { const w = wideOf(ch) * unit, mid = x + w / 2; x += w + BETWEEN * unit; return ch === " " ? [] : [{ ch, x: mid, z: one ? 0 : (r - 0.5) * (d + 1.7), w, d, lands: 0, by: 0, n: 0 }]; }); });
  const cranes: Crane[] = SPOTS.map((s) => ({ ...s, jobs: [] })); let turn = 0;
  for (const it of [...letters].sort((a, b) => Math.abs(b.x) - Math.abs(a.x))) { const back = one ? turn++ % 4 > 1 : it.z < 0; it.by = it.x <= 0.01 ? (back ? 0 : 1) : back ? 2 : 3; cranes[it.by]!.jobs.push(it); }
  for (const c of cranes) c.arm = Math.max(c.arm, ...c.jobs.map((j) => Math.hypot(j.x - c.at[0], j.z - c.at[1]) + 1.5));
  // `v` hurries the cranes when they have many roofs each.
  const trip = Math.max(1, 1.72 - 0.24 * Math.max(0, Math.max(...cranes.map((c) => c.jobs.length)) - 2)), v = trip / 1.72, carry = 1.12 * v, landing = (k: number, j: number) => FIRST + k * GAP + j * trip + carry, last = (k: number) => landing(k, Math.max(0, cranes[k]!.jobs.length - 1));
  cranes.forEach((c, k) => c.jobs.forEach((it, j) => { it.lands = landing(k, j); })); [...letters].sort((a, b) => a.lands - b.lands).forEach((it, i) => { it.n = i; });
  const ends = Math.max(...letters.map((l) => l.lands)) + 2.2, dots = Math.min(36, Math.max(14, Math.round(280 / letters.length))), late = 0.4 / letters.length; let left = NEVER;

  /** Which way a crane points, how far out its hook is and how high the hook hangs. */
  function hook(k: number, t: number) {
    const c = cranes[k]!, top = PAD + c.h + 0.8, near = (a: number, to: number) => a + Math.atan2(Math.sin(to - a), Math.cos(to - a)), aim = ([x, z]: XZ, from: number) => ({ a: near(from, Math.atan2(-(z - c.at[1]), x - c.at[0])), r: Math.hypot(x - c.at[0], z - c.at[1]) });
    let a = c.rest, r = c.arm * 0.86, y = top - c.drop; const go = (A: { a: number; r: number }, Y: number, from: number, to: number) => { const q = soft(t, from, to); a += (A.a - a) * q; r += (A.r - r) * q; y += (Y - y) * q; }, over = HOME + 6.5;
    c.jobs.forEach((job, j) => { const t0 = FIRST + k * GAP + j * trip, p = aim(c.pick, a), from = j ? t0 - 0.5 * v : t0 - 0.8; if (t <= from) return; go(p, over, from, t0 - 0.08 * v); y += (7 - y) * soft(t, t0 - 0.22 * v, t0); if (t <= t0) return; y += (over - y) * soft(t, t0, t0 + 0.36 * v); go(aim([job.x, job.z], p.a), y, t0 + 0.1 * v, t0 + 0.86 * v); if (t > t0 + 0.76 * v) { const q = clamp((t - t0 - 0.76 * v) / (carry - 0.76 * v)); y += (HOME + 1.6 - y) * q * q; } if (t > t0 + carry + 0.06 * v) y += (over - y) * soft(t, t0 + carry + 0.06 * v, t0 + carry + 0.3 * v); });
    const done = last(k) + 0.15; go({ a: near(a, c.rest), r: c.arm * 0.86 }, top - c.drop, done, done + 1.3); return { a, r, y, x: c.at[0] + Math.cos(a) * r, z: c.at[1] - Math.sin(a) * r, top };
  }
  function crane(k: number) {
    const { at: [x, z], h, arm, leaves } = cranes[k]!, c = "#f0a92c", t0 = 1.55 + k * 0.13, gone = leaves ? last(k) + 0.35 : NEVER, off = () => Math.min(gone, left);
    const up = (t: number) => Math.min(spring(t - t0, 0.75), 1 - soft(t, off() + 0.25, off() + 0.85)), out = (t: number) => Math.min(spring(t - t0 - 0.55, 0.45), 1 - soft(t, off(), off() + 0.35)), low = (t: number) => (up(t) - 1) * (h + 8);
    const turn = new T.Matrix4(), rest = new T.Matrix4(), arms = (t: number, m: T.Matrix4, dx: number, dy: number, sx: number, sy: number) => { const o = out(t); if (o <= 0.01) return m.makeScale(0, 0, 0); return m.copy(put(turn, 0, low(t), 0, hook(k, t).a)).multiply(put(rest, dx * o, dy, 0, 0, sx * o, sy, 1)); };
    at(x, PAD, z, () => {
      moving((t, m) => put(m, 0, 0, 0, 0, Math.max(0, up(t))), () => block(0, 0, 0, 3.4, 0.8, 3.4, "#8d8a83", 0.1));
      moving((t, m) => (up(t) <= 0 ? m.makeScale(0, 0, 0) : put(m, 0, low(t), 0)), () => mast(h, c, 1.3));
      moving((t, m) => (up(t) <= 0 ? m.makeScale(0, 0, 0) : put(m, 0, low(t), 0, hook(k, t).a)), () => at(0, h, 0, () => { block(0, 0, 0, 1.9, 0.7, 1.9, "#5b626c", 0.15); block(1.3, 0.7, 0.9, 1.5, 1.6, 1.2, "#f3efe6", 0.2); box(1.7, 1.2, 1.52, 0.8, 0.7, 0.06, "#28333f"); box(0, 0.8, 0, 0.3, 4.4, 0.3, c); }));
      moving((t, m) => arms(t, m, 0, 0, 1, 1), () => at(0, h + 0.8, 0, () => { for (const s of [-1, 1]) box(arm / 2 - 3, 0, s * 0.5, arm + 6, 0.16, 0.16, c); box(arm / 2, 1.1, 0, arm, 0.16, 0.16, c); for (let i = 0; i < arm; i++) box(i + 0.5, 0, 0, 0.09, 1.45, 0.09, c, { rz: (i % 2 ? 1 : -1) * 0.7 }); for (let i = -5; i < arm; i++) box(i, 0, 0, 0.09, 0.09, 1, c); block(-5, -1.4, 0, 2.2, 1.9, 1.5, "#8d8a83", 0.12); const L = Math.hypot(arm * 0.8, 3.2); box(arm * 0.4, 2.7, 0, L, 0.07, 0.07, "#3a4049", { rz: -Math.atan2(3.2, arm * 0.8) }); }));
      moving((t, m) => { const g = hook(k, t); arms(t, m, g.r, h + 0.8, 1, 1); }, () => block(0, -0.35, 0, 1.3, 0.35, 1.3, "#5b626c", 0.1));
      moving((t, m) => { const g = hook(k, t), long = g.top - g.y; arms(t, m, g.r, h + 0.8 - long, 1, long); }, () => { for (const s of [-0.25, 0.25]) box(s, 0, 0, 0.07, 1, 0.07, "#3a4049"); });
      moving((t, m) => { const g = hook(k, t); arms(t, m, g.r, h + 0.8 - (g.top - g.y) - 0.6, 1, 1); }, () => block(0, 0, 0, 0.9, 0.7, 0.7, c, 0.15));
    });
  }
  /** A letter as a building: it goes up a floor at a time, then a crane lowers its roof. */
  function letter({ ch, x, z, w, d, lands, by, n }: Letter) {
    const wide = GLYPHS[ch]![1], key = `${ch}${w.toFixed(2)},${d.toFixed(2)}`, starts = 2.35 + n * Math.min(0.15, 1.3 / letters.length);
    const scaled = (fine = 5) => shapesOf(GLYPHS[ch]![0]).map((s) => { const v2 = (p: T.Vector2) => new T.Vector2((p.x / wide - 0.5) * w, (0.5 - p.y / 100) * d), out = new T.Shape(s.getPoints(fine).map(v2)); out.holes.push(...s.holes.map((h) => new T.Path(h.getPoints(fine).map(v2)))); return out; });
    const fall = (t: number) => { const q = clamp((t - left - n * late) / 0.42); return 1 - q * q; };
    const parts: (() => void)[][] = Array.from({ length: FLOORS }, () => []);
    for (const shape of scaled()) for (const [ring, hole] of [[shape.getPoints(), false] as const, ...shape.holes.map((h) => [h.getPoints(), true] as const)]) for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!, b = ring[(i + 1) % ring.length]!, long = a.distanceTo(b); const ax = a.x, az = -a.y, bx = b.x, bz = -b.y, dx = (bx - ax) / long, dz = (bz - az) / long, inside = (T.ShapeUtils.isClockWise(ring) ? -1 : 1) * (hole ? -1 : 1), nx = -dz * inside, nz = dx * inside;
      if (nx + nz < 0.05) continue; const n = Math.max(1, Math.floor((long - 0.25) / 1.28)), ry = Math.atan2(nx, nz);
      for (let f = 0; f < FLOORS; f++) { const list = parts[f]!; if (long > 0.9) for (let j = 0; j < n; j++) { const q = (j + 0.5) / n, lit = rnd() < 0.08 ? "#f4d58a" : "#4a6274"; list.push(() => box(ax + (bx - ax) * q + nx * 0.02, 0.6, az + (bz - az) * q + nz * 0.02, 0.72, 1.25, 0.16, lit, { ry, rough: 0.25 })); } list.push(() => box((ax + bx) / 2 + nx * 0.04, 2.05, (az + bz) / 2 + nz * 0.04, long, 0.2, 0.22, "#d8d3c5", { ry })); }
    }
    const press = (t: number) => 1 - 0.055 * kick(t - lands);
    parts.forEach((list, f) => at(x, PAD + f * UP, z, () => moving((t, m) => { const g = spring(t - starts - f * 0.27, 0.42) * fall(t); return g <= 0 ? m.makeScale(0, 0, 0) : put(m, 0, f * UP * (press(t) * fall(t) - 1), 0, 0, 1, g * press(t), 1); }, () => { const tall = f === FLOORS - 1 ? HIGH - f * UP : UP; slab(`L:${key}`, scaled, 0, 0, 0, tall, "#b9b4a7"); list.forEach((p) => p()); })));
    at(x, HOME + 0.01, z, () => moving((t, m) => { const up = t - (lands - carry); if (up <= 0) return m.makeScale(0, 0, 0); if (t >= lands) return fall(t) <= 0 ? m.makeScale(0, 0, 0) : put(m, 0, (press(t) * fall(t) - 1) * HIGH, 0); const g = hook(by, t), s = 0.12 + 0.88 * spring(up, 0.5 * v), swing = kick(up - 0.3, 9, 2.5) * 0.09; return put(m, g.x - x, g.y - 1.6 - HOME, g.z - z, 0, s, s, s, swing); }, () => slab(`F:${key}`, () => scaled(12), 0, 0, 0, 1.15, "#e2412f", { rough: 0.55 }, 0.22)));
    dust(x, PAD, z, starts, [w * 0.6, d * 0.6], 0.85, dots, "#d9d2c0"); dust(x, HOME - 0.2, z, lands, [w * 0.6, d * 0.6], 0.5, dots, "#f3eee2"); dust(x, PAD, z, () => left + n * late + 0.18, [w * 0.6, d * 0.6], 1, dots, "#d9d2c0");
  }
  function park() {
    const leave = (x: number, z: number, build: () => void, first = 1.35) => { const t0 = first + 0.5 * clamp(Math.hypot(x / 38, z / 19) / 1.3) + rnd() * 0.12; at(x, PAD + 0.1, z, () => moving((t, m) => { const k = clamp((t - t0) / 0.3), s = k >= 1 ? 0 : (1 + 1.7 * k) * (1 - k) ** 1.4; return put(m, 0, 0, 0, 0, s, s * (1 + 0.25 * Math.sin(k * 3.1)), s); }, build)); };
    leave(3, 1, () => { slab("lakeside", () => rounded(35, 17, 8), 0, 0, 0, 0.1, "#d8cfa9"); slab("lake", () => rounded(32.5, 14.5, 7), 0, 0, 0, 0.17, "#6fb0c4", { rough: 0.12 }); for (const [x, z, s] of [[-9, 3, 1.5], [-6, 4.6, 1], [10, -3, 1.4], [12, -0.4, 1]] as const) can(x, 0.17, z, s, 0.1, "#6c9a52"); });
    for (const [x, z, r] of [[2, 2, 0.4], [-4, -1, -0.5]] as const) leave(x + 3, z + 1, () => at(0, 0.1, 0, () => { block(0, 0, 0, 2.6, 0.55, 1.3, "#c9743f", 0.25); person(-0.4, 0.35, 0); person(0.5, 0.35, 0); }, r), 0.98);
    for (const [w, d, x, z] of [[72, 1.8, 0, -14.6], [72, 1.8, 0, 15.6], [1.8, 30, -20, 0.5], [1.8, 30, 26, 0.5]] as const) leave(x, z, () => slab(`path${w}${d}`, () => rounded(w, d, 0.85), 0, 0, 0, 0.08, "#d9cfae"));
    for (const [x, z, c] of [[-28, 5, "#e8553f"], [-32, -4, "#3f8fb0"], [31, -5, "#efb73e"], [32, 7, "#e95f86"], [-13, 11.8, "#8d5a97"]] as const) leave(x, z, () => { box(0, 0, 0, 3, 0.08, 2.2, c, { ry: 0.4 }); box(0, 0.02, 0, 3, 0.08, 0.5, "#f7f3ea", { ry: 0.4 }); person(-0.7, 0.05, 0.3); person(0.7, 0.05, -0.3); can(1.9, 0, -1, 0.07, 2.2, "#8d8a83"); can(1.9, 1.9, -1, 1.5, 0.7, c, {}, 0.05); });
    const spots: XZ[] = []; for (let i = 0; i < 900 && spots.length < 62; i++) { const x = span(-38, 38), z = span(-18.5, 18.5); if ((Math.abs(x - 3) < 19.5 && Math.abs(z - 1) < 10.5) || Math.abs(z + 14.6) < 2 || Math.abs(z - 15.6) < 2 || Math.abs(x + 20) < 2 || Math.abs(x - 26) < 2 || [[-28, 5], [-32, -4], [31, -5], [32, 7], [-13, 11.8]].some(([a, b]) => Math.hypot(a! - x, b! - z) < 3.6) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < 2.5)) continue; spots.push([x, z]); leave(x, z, () => (rnd() < 0.8 ? tree(0, 0, 0, span(0.8, 1.35)) : bush(0, 0, 0, span(0.6, 1)))); }
  }
  /** Planters and benches in the square in front. */
  function plaza() { for (const [x, z, s] of [[40.6, 3, 1.1], [41, 7.4, 0.9], [40.4, 12, 1.15]] as const) at(x, PAD + 0.16, z, () => moving((t, m) => put(m, 0, 0, 0, 0, first ? spring(t - ends + 2 - z * 0.02, 0.5) : 1), () => { block(0, 0, 0, 2, 0.55, 2, "#d8d3c5", 0.15); tree(0, 0.44, 0, s); box(-2, 0, 2.1, 0.6, 0.5, 1.7, "#a97b50"); })); }
  return { ends, leave(t) { left = t; }, build() {
    aside(4242, () => { moving((t, m) => { const s = first ? soft(t, 1.9, 2.6) : 1; put(m, 0, 0, 0, 0, s, 1, s); }, () => slab("yard", () => rounded(78, 40, 6), 0, 0, 0, PAD + 0.16, "#bdb8aa")); if (first) park(); plaza(); });
    aside(letters.length * 97 + rows[0]!.charCodeAt(0), () => letters.forEach(letter)); cranes.forEach((c, k) => { if (c.jobs.length || !c.leaves) crane(k); });
  } };
}
