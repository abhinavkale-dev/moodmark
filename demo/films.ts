import { ease } from "../src/motion";
import type { Scene } from "./scene";
import { FRAMES, type Frame, type Palette } from "./templates";
import type { Thing } from "./things";
import { along, birds, board, CARGO, confetti, DECK, frameOf, height, lineZ, on, person, rnd, sign, slope, solid, spot, tallOf, valley, WHEEL, type Livery, type Train } from "./valley";
import type { Piece, V3 } from "./world";

const { sin, cos, abs, exp, PI, min, max } = Math, TAU = PI * 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const pop = (t: number, speed = 13, calm = 7) => (t <= 0 ? 0 : 1 - exp(-calm * t) * cos(speed * t));
/** Squash that dies out, from the moment something lands. */
const settle = (t: number, size: number) => (t <= 0 ? 0 : size * exp(-6 * t) * cos(t * 22));
const jolt = (t: number, size: number) => (t <= 0 ? 0 : size * exp(-5 * t) * sin(t * 40));
const light = (c: string) => [1, 3, 5].reduce((sum, i, n) => sum + parseInt(c.slice(i, i + 2), 16) * [0.3, 0.6, 0.1][n]!, 0);
/** The train wears the darker color, the words the lighter one. */
export const livery = (p: Palette): Livery => (light(p.a) < light(p.onA) ? { a: p.a, b: p.onA } : { a: p.onA, b: p.a });
const TICK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="none" stroke="#000" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" d="m7 26 12 12 22-27"/></svg>';
const plinth = (x: number, z: number, tall: number, wide: number, color: string): Piece[] => [{ box: [wide, tall - 0.3, wide * 0.72], color, at: [x, height(x, z), z] }, { box: [wide + 0.5, 0.36, wide * 0.72 + 0.5], color: "#e6d8ba", at: [x, height(x, z) + tall - 0.36, z] }, { box: [wide + 0.7, 0.5, wide * 0.72 + 0.7], color: "#b7a487", at: [x, height(x, z), z] }];

export interface Launch { thing: Thing; name: string; picture: Thing; line: string; end: string; /** Turns the thing into a tick at the end. */ tick: boolean }
/** The thing arrives by train, its name shakes as it passes, and it leaps off to land on its last words. */
export function launch({ thing, name, picture, line, end, tick }: Launch, frame: Frame, p: Palette): Scene {
  const [, w, h] = FRAMES[frame], ratio = w / h, wide = ratio > 1.2, tall = ratio < 0.8, wear = livery(p), B = 1.6, C = 4.2, D = 6.5;
  const run = (x: number, t: number, speed: number, cargo?: Piece[]): Train => ({ s: along(x) + speed * t, speed, coaches: 2, livery: wear, cargo });
  const riding = (t: number) => [solid(thing.svg, 3.7, [0, 0, 0], { roll: 0.025 * sin(t * 9), sy: 1 + 0.012 * sin(t * 18) })];
  return { w, h, length: 10, poster: 9.4, needs: [thing.svg, picture.svg], at(t) {
    if (t < B) { // Riding along beside it
      const train = run(-41, t, 11, riding(t)), car = on(train.s - CARGO), k = t / B;
      return { world: valley({ t, train, reach: 24, sheep: 9, pieces: [], shot: { ...frameOf(ratio, [car.x + mix(0.9, 0.2, k), 2.75, car.z], 7.6, 5.4, mix(0.5, 0.2, k), 0.13, 0.013), roll: 0.012 * sin(t * 5) } }) };
    }
    if (t < C) { // Its name beside the line
      const s = t - B, x = -31, z = lineZ(x) + 4.6, train = run(-47, s, 14, riding(t)), k = ease(s / (C - B)), since = (at: number) => (train.s - along(at)) / train.speed;
      const words = sign(name, { x, y: height(x, z) + 0.35, z, yaw: 0, w: wide ? 21 : tall ? 9.5 : 14, h: wide ? 4.4 : tall ? 7.5 : 6, color: wear.b, stand: true, move: (i, at) => { const a = since(at); return { up: a > 0 ? 0.9 * exp(-2.4 * a) * abs(sin(a * 7)) : 0, roll: jolt(a * 0.5, i % 2 ? 0.2 : -0.2) }; } });
      return { world: valley({ t, train, sheep: 9, pieces: [...words.pieces, ...birds(x + 6, z - 9, s - 0.7), ...[-3.4, -2.3, 2.6, 3.8].flatMap((dx, i) => person(x + dx, height(x + dx, z + 2.4), z + 2.4 + (i % 2) * 0.8, i + 8, t, 0.8))], shot: frameOf(ratio, [x + mix(-0.6, 0.6, k), words.h * 0.5 + 1.2, z - 1], max(words.w + 3, wide ? 15 : 9), words.h + 4.2, mix(-0.32, 0.14, k), mix(0.36, 0.27, k)) }) };
    }
    if (t < D) { // The middle words on a board, with the picture beside them
      const s = t - C, x = -14, z = lineZ(x) + 5.4, y = height(x, z), train = run(-32, s, 13, riding(t)), k = ease(s / (D - C)), bx = wide ? x + 2.4 : x, bw = 7.6, bh = wide ? 4.2 : 3.8, by = y + 1, size = wide ? 4.6 : 4.1, px = wide ? x - 4.4 : x, hop = pop(s - 0.05, 11, 6);
      const shake = jolt(s - 0.75, 0.03), words = sign(line, { x: bx, y: 0, z: z + 0.06, yaw: 0.02, w: bw - 1.1, h: bh - 1, color: wear.b, thick: 0.34, move: (i) => ({ size: pop(s + 0.05 - i * 0.03) }) }), up = by + (bh - words.h) / 2;
      return { world: valley({ t, train, pieces: [...board(bx, by, z, 0.02, bw, bh, wear.a).map((q) => ({ ...q, roll: shake })), ...words.pieces.map((q) => ({ ...q, at: [q.at[0], q.at[1] + up, q.at[2]] as V3 })), solid(picture.svg, size, [px, (wide ? y : by + bh + 0.2) + (1 - hop) * 1.6, z - (wide ? 0 : 0.1)], { yaw: -0.32 + 0.4 * (1 - hop) + 0.12 * sin(s * 2), sy: 1 - settle(s - 0.16, 0.12) })],
        shot: frameOf(ratio, [x + (wide ? 0.1 : 0), wide ? 2.9 : by + bh * 0.95, z], wide ? 16 : 9.4, wide ? 6.6 : 10, mix(0.3, 0.08, k), mix(0.16, 0.12, k), 0.012) }) };
    }
    // It leaps off, lands, and the last words jump up in front of it
    const s = t - D, LEAP = 0.2, LAND = 1.35, x = -27, z = lineZ(x) + 7.4, ground = height(x, z), train = run(-22, s, 10, s < LEAP ? riding(t) : []), from = on(along(-22) + 10 * LEAP - CARGO), fly = min(1, max(0, (s - LEAP) / (LAND - LEAP))), a = s - LAND;
    const words = sign(end, { x, y: ground + 0.12, z: z + 3.1, yaw: 0, w: wide ? 10 : tall ? 7 : 8.4, h: tall ? 3 : 1.9, color: wear.b, move: (i) => { const u = a - 0.3 - i * 0.035; return { size: pop(u), up: u > 0 && u < 0.4 ? 1.1 * sin((u / 0.4) * PI) : 0 }; } });
    const stand = words.h + 0.9, size = 4.3, spin = tick ? (a - 1) / 0.5 : 0, turned = spin > 0.5, ends = turned ? { svg: TICK, color: wear.b, at: [0, 0, 0] as V3, tall: 3.6, thick: 1 } : solid(thing.svg, size, [0, 0, 0]);
    const arc: V3 = [mix(from.x, x, fly), mix(DECK + 0.1, ground + stand, fly) + 6.2 * 4 * fly * (1 - fly), mix(from.z, z, fly)];
    const hero: Piece = { ...ends, at: arc, yaw: fly < 1 ? TAU * ease(fly) : spin > 0 && spin < 1 ? (turned ? -1 : 1) * PI * (turned ? 1 - ease(spin) : ease(spin)) : 0.14 * sin(max(0, a) * 1.1), sy: 1 - settle(a, 0.24) + (fly > 0 && fly < 1 ? 0.08 : 0), sx: 1 + settle(a, 0.14) };
    const crowd = Array.from({ length: 10 }, (_, i) => { const side = i % 2 ? 1 : -1, px = x + side * (max(3, words.w / 2 + 0.9) + (i >> 1) * 0.95), pz = z + 1.2 + ((i * 7) % 3) * 0.7; return person(px, height(px, pz), pz, i + 3, t, a > 0 ? 0.35 + 0.65 * exp(-a * 0.8) : 0.12); }).flat();
    const tallest = stand + max(3.4, tallOf(thing.svg, size)), back = ease((s - 0.5) / 1.5), push = ease((s - 1.8) / 1.9);
    return { world: valley({ t, train, thuds: [{ x, z: z + 0.4, age: a, power: 1 }], pieces: [...(s < LEAP ? [] : [hero]), ...plinth(x, z, stand, 3.6, wear.a), ...words.pieces, ...crowd, ...birds(x + 9, z - 4, a)],
      shot: { ...frameOf(ratio, [x, mix(4.6, tallest * 0.5, back) + jolt(a, 0.16), z + 1], mix(1.25, 1, push) * max(words.w + (wide ? 6 : 1.6), wide ? 14 : 8), mix(1.35, 1, push) * (tallest + 2), mix(-0.3, 0.06, back), mix(0.2, 0.15, back), 0.011), roll: jolt(a, 0.012) } }) };
  } };
}

export const ACTS = { meet: "Meet", chase: "Chase", bump: "Knock over", grow: "Grow", win: "Win" } as const;
export type Act = keyof typeof ACTS;
export interface Part { a: Thing; b: Thing; act: Act; line: string }
const PART = 3, PLACES = [[-34, "gold"], [-19, "noon"], [-45, "dusk"], [-27, "gold"], [-40, "noon"]] as const, SIZE = 3;
/** Each scene is one meeting between two things, somewhere along the line. */
export function story({ parts }: { parts: Part[] }, frame: Frame): Scene {
  const [, w, h] = FRAMES[frame], ratio = w / h, wide = ratio > 1.2, tall = ratio < 0.8, coat: Livery = { a: "#1d5566", b: "#a8322a" };
  const hop = (t: number, pace: number) => abs(sin(t * pace * PI)), step = (t: number, pace: number) => ({ sy: 0.92 + 0.12 * hop(t, pace), sx: 1.05 - 0.08 * hop(t, pace) });
  return { w, h, length: parts.length * PART, poster: PART * min(2, parts.length) - 1.4, needs: parts.flatMap(({ a, b }) => [a.svg, b.svg]), at(t) {
    const n = min(parts.length - 1, (t / PART) | 0), s = t - n * PART, { a, b, act, line } = parts[n]!, [x, day] = PLACES[n % PLACES.length]!, z = lineZ(x) + 6.5, y = height(x, z), k = ease(s / PART);
    const at = (dx: number, up = 0, dz = 0): V3 => [x + dx, height(x + dx, z + dz) + up, z + dz], pieces: Piece[] = [], thuds: { x: number; z: number; age: number; power: number }[] = [];
    let aim: V3 = [x, y + 2.2, z], room = [wide ? 12.5 : 9, 6.6] as [number, number], turn = mix(-0.22, 0.1, k), lift = 0.17, train: Train | undefined, shake = 0;
    if (act === "meet") {
      const near = wide ? 4.6 : 3, go = 1 - ease(s / 1.15), late = 1 - ease((s - 0.2) / 1.15), nod = s > 1.6 ? max(0, sin((s - 1.6) * 9)) * exp(-(s - 1.6) * 1.2) : 0, jump = s > 1.45 && s < 1.8 ? sin(((s - 1.45) / 0.35) * PI) * 0.7 : 0;
      pieces.push(solid(a.svg, SIZE, at(-2.1 - go * near, (s < 1.1 ? hop(s, 3.3) * 0.6 : 0)), { yaw: 0.45, roll: -0.14 * nod, ...(s < 1.1 ? step(s, 3.3) : {}) }), solid(b.svg, SIZE, at(2.1 + late * near, (s < 1.35 ? hop(s, 3.3) * 0.6 : 0) + jump), { yaw: -0.45, roll: 0.14 * nod, ...(s < 1.35 ? step(s, 3.3) : {}) }), ...birds(x + 7, z - 3, s - 1.4));
    } else if (act === "chase") { // Neck and neck with the train
      const v = 9, run = -11 + v * s, gap = 4.6 - 0.9 * sin(s * 2);
      pieces.push(solid(b.svg, SIZE, at(run + 2, hop(s, 3.6) * 0.9), { yaw: 0.45, roll: -0.12, ...step(s, 3.6) }), solid(a.svg, SIZE, at(run + 2 - gap, hop(s + 0.1, 3) * 0.75), { yaw: 0.45, roll: -0.2, ...step(s + 0.1, 3) }));
      for (const [who, pace, lead] of [[2, 3.6, 0], [2 - gap, 3, 0.1]] as const) for (let hits = Math.floor((s + lead) * pace), q = 0; q < 4 * 6; q++) { const at_ = (hits - (q >> 2)) / pace - lead, age = s - at_, i = (hits - (q >> 2)) * 4 + q % 4, size = (0.35 + rnd(i) * 0.55) * Math.sqrt(min(1, age * 6)) * (1 - ease(age / 0.9)); if (at_ > -0.2 && size > 0.1) pieces.push({ ball: true, lump: 0.05, glow: -1, seed: i, color: "#e6d5b3", at: at(-11 + v * at_ + who + (rnd(i + 1) - 0.5) * (0.8 + age * 2), age * 0.5, (rnd(i + 2) - 0.5) * (0.8 + age * 2)), tall: size }); }
      train = { s: along(x - 8) + v * 1.06 * s, speed: v, coaches: 1, livery: coat }; aim = [x + run, y + 2.4, z - 1]; turn = 0.16 - 0.24 * k; room = [wide ? 13.5 : 10, 7];
    } else if (act === "bump") {
      const HIT = 0.75, u = s - HIT, fly = min(1, max(0, u / 0.95)), ax = u < 0 ? -0.6 - (1 - (s / HIT) ** 2) * 10 : -0.6 - 0.5 * pop(u, 7);
      pieces.push(solid(a.svg, SIZE, at(ax, u < 0 ? hop(s, 4) * 0.35 : 0), { yaw: 0.45, roll: u < 0 ? -0.22 : 0, sx: 1 - settle(u, 0.2), sy: 1 + settle(u, 0.16) }));
      pieces.push(solid(b.svg, SIZE, at(2.1 + fly * 5.4, 3 * 4 * fly * (1 - fly) + (fly ? tallOf(b.svg, SIZE) * 0.5 : 0) * (1 - 0.35 * fly)), fly ? { hub: true, yaw: -0.3, roll: -PI * 2.5 * ease(fly) - settle(u - 0.95, 0.12) } : { yaw: -0.4 + 0.1 * sin(s * 5) }));
      for (let i = 0; i < 12; i++) { const f = min(1.1, max(0, u - 0.03)), px = 4.3 + (i % 3) * 1.05 - ((i / 3) | 0) * 0.12, row = (i / 3) | 0, up = 3 + rnd(i) * 5, drop = max(0, row * 0.95 + up * f - 7 * f * f); pieces.push({ box: [0.95, 0.9, 0.95], color: ["#b98448", "#a87339", "#c79355"][i % 3], at: at(px + f * (2 + rnd(i + 4) * 5), f ? drop : row * 0.92, -1.3 + (rnd(i + 8) - 0.6) * f * 5), roll: drop > 0 ? -f * (3 + rnd(i) * 5) : 0, yaw: rnd(i) * 0.3 + f * 2 }); }
      thuds.push({ x: x + 0.6, z, age: u, power: 0.45 }, { x: x + 7.5, z, age: u - 0.95, power: 0.8 }); shake = jolt(u, 0.12) + jolt(u - 0.95, 0.15); aim = [x + mix(0.5, 3.8, ease(u / 1.1)), y + 2.6, z]; room = [wide ? 13.5 : 14.5, 7.4];
    } else if (act === "grow") {
      const u = s - 0.75, up = 0.8 + 2.4 * pop(u, 8, 4.5), back = ease(u / 0.9), big = SIZE * up;
      pieces.push(solid(b.svg, big, at(1.6 + back * 1.2, 0, -1), { yaw: -0.2 + 0.12 * sin(s * 2) }), solid(a.svg, SIZE * 0.9, at(-3.2 - back * 2, hop(s, 1.8) * 0.5, 1.4), { yaw: 0.5, ...step(s, 1.8) }));
      for (let i = 0; i < 7; i++) { const dx = -1.5 + i * 1.1, run = max(0, u - 0.1 - rnd(i) * 0.2) * (i < 3 ? -3.4 : 3.8); pieces.push(...person(x + dx + run, height(x + dx + run, z + 2.2), z + 2.2 + (i % 3) * 0.6, i, t, u > 0 ? 0.5 : 0.1)); }
      thuds.push({ x: x + 2.4, z: z - 0.5, age: u, power: 1.15 }); shake = jolt(u, 0.2); aim = [x + 0.8 * back, y + mix(2, 4.4, back), z]; room = [mix(wide ? 11 : 10, wide ? 17 : 15.5, back), mix(6, 11.4, back)]; lift = mix(0.17, 0.1, back); pieces.push(...birds(x + 8, z - 4, u));
    } else {
      const LAND = 0.8, u = s - LAND, base = 4.4, top = tallOf(b.svg, base) + 0.7, f = min(1, s / LAND);
      pieces.push(...plinth(x, z, 0.8, 4.6, "#a8322a"), solid(b.svg, base, at(0, 0.75), { sy: 1 - settle(u, 0.12), sx: 1 + settle(u, 0.07), yaw: 0.12 * sin(s * 1.5) }), solid(a.svg, 2.5, at(0, top * (1 - 0.06 * settle(u, 1)) + 11 * (1 - f * f) + (u > 0.5 ? hop(u - 0.5, 1.5) * 0.45 : 0)), { yaw: TAU * ease((u - 0.5) / 0.7), sy: 1 - settle(u, 0.22), sx: 1 + settle(u, 0.12) }));
      for (let i = 0; i < 14; i++) { const dx = (i % 2 ? 1 : -1) * (3.4 + (i >> 1) * 0.85); pieces.push(...person(x + dx, height(x + dx, z + 1), z + 0.5 + ((i * 5) % 3) * 0.8, i + 2, t, u > 0 ? 0.9 : 0.15)); }
      pieces.push(...confetti(x, z, u, ["#e8412f", "#ffc22e", "#2f6bff", "#fff6e0"])); shake = jolt(u, 0.12); aim = [x, y + (top + 2.6) / 2, z]; room = [wide ? 14 : 9, top + 5.6]; lift = 0.13;
    }
    const shot = frameOf(ratio, [aim[0], aim[1] + shake - (tall ? 0.6 : 0.35), aim[2]], ...room, turn, lift, 0.012);
    return { world: valley({ t, day, shot, train, thuds, pieces, reach: 28 }), captions: [{ text: line, x: w / 2, y: h * (tall ? 0.8 : 0.885), width: w * 0.86, size: wide ? 84 : 72, alpha: s / 0.15 }] };
  } };
}

export interface Stop { thing: Thing; name: string; line: string }
export interface Explain { title: string; carry: Thing; stops: Stop[]; /** The stop where it goes wrong, or -1. */ trouble: number }
const GAP = 10.5, FIRST = -44;
/** Where each stop is, along the line. */
export const stopX = (i: number) => FIRST + i * GAP;
/** One thing rides past every stop on a little cart, and each stop says what it does. */
export function explain({ title, carry, stops, trouble }: Explain, frame: Frame, p: Palette): Scene {
  const [, w, h] = FRAMES[frame], ratio = w / h, wide = ratio > 1.2, tall = ratio < 0.8, wear = livery(p), n = stops.length, LEG = 2.7, START = 2, stopAt = trouble < 0 ? n - 1 : trouble;
  return { w, h, length: START + (stopAt + 1) * LEG + 0.8, poster: START + LEG + 1.9, needs: [carry.svg, ...stops.map((s) => s.thing.svg)], at(t) {
    const s = max(0, t - START), leg = min(stopAt, (s / LEG) | 0), into = s - leg * LEG, go = ease(into / 1), here = into - 1, broke = leg === trouble ? max(0, here - 0.2) : 0, x = mix(stopX(leg) - (leg ? GAP : 7), stopX(leg), go) - 3.7;
    const opening = t < START, wideX = stopX((n - 1) / 2), k = ease(t / START);
    const signs = place(stops, wear, t, (i) => (!opening && i === leg ? here : -1), (i) => (i === trouble ? broke : 0));
    const shot = opening ? frameOf(ratio, [wideX - (1 - k) * 1.5, 2.6, lineZ(wideX)], GAP * (n - 1) + 8, 8, mix(-0.3, -0.12, k), 0.3) : frameOf(ratio, [x + 2.4 + mix(0.4, 0, go) + 0.2 * sin(t), 2 + jolt(broke, 0.12), lineZ(x + 2.4) - 0.8], wide ? 11.5 : 9.6, 7.6, 0.1 * sin(t * 0.5), 0.2, 0.012);
    return { world: valley({ t, shot, reach: 28, pieces: [...signs, ...(leg === n - 1 && !broke && here > 0 ? confetti(stopX(leg), lineZ(stopX(leg)) - 3, here, ["#e8412f", "#ffc22e", "#2f6bff", "#fff6e0"]) : []), ...cart(opening ? stopX(0) - 9 : x, carry.svg, wear, t, broke)], thuds: broke ? [{ x: x + 1.2, z: lineZ(x) + 1.4, age: broke, power: 0.5 }] : [] }),
      captions: [opening ? { text: title, x: w / 2, y: h * (tall ? 0.2 : 0.17), width: w * 0.86, size: wide ? 104 : 92, alpha: (START - t) / 0.12 } : { text: stops[leg]!.line, x: w / 2, y: h * (tall ? 0.8 : 0.885), width: w * 0.86, size: wide ? 80 : 70, alpha: into / 0.15 }] };
  } };
}
/** A flat cart with a driver. Once broken, it tips and drops what it carries. */
export function cart(x: number, svg: string | undefined, wear: Livery, t: number, broke = 0): Piece[] {
  const yaw = slope(x), o = spot(x, 0.12, lineZ(x), yaw), tip = -0.16 * pop(broke), fall = min(1, broke / 0.45), out: Piece[] = [{ box: [4, 0.28, 1.8], color: "#8a5f3f", at: o(0, 0.6, 0), yaw, roll: tip }, { box: [4.1, 0.14, 1.9], color: wear.b, at: o(0, 0.48, 0), yaw, roll: tip }];
  for (const [dx, side] of [[-1.3, 1], [-1.3, -1], [1.3, 1], [1.3, -1]] as const) out.push({ svg: WHEEL(wear.a), hub: true, at: o(dx, 0.42, side * 0.78), tall: 0.84, thick: 0.13, yaw, roll: -along(x) / 0.42 });
  if (svg) out.push(solid(svg, 2, o(0.55 + fall * 0.4, mix(0.88, 0, fall * fall), fall * 1.9), { yaw: yaw + 0.05 * sin(t * 3), roll: -1.2 * ease(fall) }));
  return [...out, ...person(...o(-1.4, 0.76, 0), 4, t, broke ? 0.9 : 0.1)];
}
/** The stops: each thing on its stone, with its name in front. `hello` and `broken` say how long ago each one hopped or fell over. */
export const place = (stops: { thing: Thing; name: string }[], wear: Livery, t: number, hello: (i: number) => number, broken: (i: number) => number): Piece[] => stops.flatMap(({ thing, name }, i) => {
  const x = stopX(i), z = lineZ(x) - 4.4, y = height(x, z), broke = broken(i), here = hello(i), sag = broke > 0 ? ease(broke / 0.4) : 0, up = here > 0 && !sag ? 0.9 * abs(sin(here * 7)) * exp(-here * 2.2) : 0, tall = tallOf(thing.svg, 3.6);
  const words = sign(name, { x, y: 0, z: z + 1.81, yaw: 0, w: 4.4, h: 0.86, color: wear.b, thick: 0.3 });
  const fumes: Piece[] = sag ? Array.from({ length: 34 }, (_, q) => { const f = (t * 0.55 + rnd(q)) % 1; return { ball: true, lump: 0.06, glow: -1, seed: q, color: q % 3 ? "#3a3634" : "#5a544f", at: [x + f * 1.6 + (rnd(q + 1) - 0.5) * (0.5 + f * 1.6), y + 1.6 + tall * 0.6 + f * 3.6, z - f + (rnd(q + 2) - 0.5) * f] as V3, tall: 0.02 + 1.9 * sag * Math.sqrt(f) * (1 - f) }; }) : [];
  return [...plinth(x, z, 2, 5, wear.a), solid(thing.svg, 3.4, [x, y + 2 + up, z], { yaw: 0.12 * sin(t * 1.3 + i), sy: 1 - 0.38 * sag, sx: 1 + 0.12 * sag, roll: 0.22 * sag + jolt(sag ? broke : 0, 0.08) }), ...words.pieces.map((q) => ({ ...q, at: [q.at[0], q.at[1] + y + 1.08 - words.h / 2, q.at[2]] as V3 })), ...fumes];
});
