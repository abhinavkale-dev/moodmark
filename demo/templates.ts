import { ease } from "../src/motion";
import { headline, type Actor, type Scene } from "./scene";
import type { Thing } from "./things";

export type Frame = "wide" | "square" | "tall";
export const FRAMES: Record<Frame, [string, number, number]> = { wide: ["Wide", 1920, 1080], square: ["Square", 1080, 1080], tall: ["Tall", 1080, 1920] };
/** Two backgrounds that take turns, each with the color of its words. */
export interface Palette { name: string; a: string; onA: string; b: string; onB: string; /** The one that shows up on anything. */ pop: string }
export const PALETTES: Palette[] = [
  { name: "Lagoon", a: "#0f4c5c", onA: "#ffd166", b: "#ffd166", onB: "#0f4c5c", pop: "#ffd166" },
  { name: "Tomato", a: "#ff5a3c", onA: "#fff4e0", b: "#ffe0d1", onB: "#c22f14", pop: "#ff5a3c" },
  { name: "Sky", a: "#bfe3ff", onA: "#1747d1", b: "#1747d1", onB: "#ffffff", pop: "#1747d1" },
  { name: "Mint", a: "#c4f0d2", onA: "#0b5d3b", b: "#0b5d3b", onB: "#d9ff8f", pop: "#12915d" },
  { name: "Grape", a: "#ecdcff", onA: "#5a1fa8", b: "#5a1fa8", onB: "#ffc9e6", pop: "#8a3fe0" },
  { name: "Night", a: "#17191f", onA: "#ffffff", b: "#f1f2f4", onB: "#17191f", pop: "#17191f" },
];

const { sin, cos, abs, exp, PI, max } = Math, TAU = PI * 2;

export const DANCES = { wave: "Wave", jump: "Jump", spin: "Spin", shout: "Shout" } as const;
export type Dance = keyof typeof DANCES;
/** A loop with nothing behind it. */
export function sticker({ thing, word, dance }: { thing?: Thing; word: string; dance: Dance }, _: Frame, p: Palette, bg?: string): Scene {
  const w = 1080, h = 1080, L = 2.4, set = headline(word, p.pop, { x: w / 2, y: thing ? h * 0.77 : h / 2, w: w * 0.86, h: thing ? h * 0.26 : h * 0.62 });
  const move = (u: number, i: number, big: number): Partial<Actor> & { up: number } => {
    const at = (u - i * 0.045 + 2) % 1, a = at * TAU;
    if (dance === "wave") return { up: max(0, sin(a)) * 0.2, pose: { yaw: 0.35 * cos(a), roll: 0.08 * sin(a) } };
    if (dance === "jump") { const air = at < 0.4 ? sin((at / 0.4) * PI) : 0, hit = at > 0.4 ? exp(-(at - 0.4) * 12) * cos((at - 0.4) * 34) * (1 - ease((at - 0.75) / 0.25)) : 0; return { up: air * 0.36, pose: { yaw: 0.25 * sin(a), sy: 1 + 0.08 * air - 0.2 * hit, sx: 1 - 0.05 * air + 0.13 * hit } }; }
    if (dance === "spin") return { up: 0, turn: TAU * ease(at / 0.62), pose: { pitch: 0.08 } };
    const beat = abs(sin(a * 2)) ** 3; return { up: 0, scale: 1 + 0.12 * beat * big, pose: { roll: 0.07 * sin(a * 2), yaw: 0.22 * sin(a), sy: 1 + 0.07 * beat } };
  };
  return { w, h, length: L, poster: 0.55, needs: [...(thing ? [thing.svg] : []), ...set.map((l) => l.svg)], at(t) {
    const u = (t / L) % 1, actors: Actor[] = set.map(({ i, text, font, ...letter }) => { const { up, ...rest } = move(u, i, 0.6); return { ...letter, flat: { text, font }, y: letter.y - up * font * 0.6, ...rest }; });
    if (thing) { const { up, ...rest } = move(u, 0, 1), size = word.trim() ? 480 : 700; actors.unshift({ svg: thing.svg, x: w / 2, y: (word.trim() ? h * 0.36 : h / 2) - up * size * 0.3, size, ...rest }); }
    return { bg, actors };
  } };
}
