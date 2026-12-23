import type { Moodmark, Move } from "moodmark";
import { ICONS } from "./characters";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const { exp, sin, cos } = Math, bump = (t: number) => (t > 0 && t < 0.3 ? sin((t / 0.3) * Math.PI) : 0);
/** How a squashed thing settles after something lands in it at `at` seconds. */
const land = (s: number, at: number, hard: number) => { const u = s - at, w = u < 0 ? 0 : hard * exp(-u * 6) * cos(u * 20); return { sy: 1 - w, sx: 1 + w * 0.7 }; };
export type React = { icon: keyof typeof ICONS; name: string; says: string; seconds: number; move: Move; drops?: boolean; flies?: boolean; bg: string };
export const REACT: React[] = [
  { icon: "bell", name: "Notify me", says: "Ring", seconds: 1.8, bg: "#fff0c9", move: (s) => ({ roll: 0.55 * exp(-s * 2.1) * sin(s * 21), yaw: 0.3 * exp(-s * 2) * sin(s * 10) }) },
  { icon: "cart", name: "Add to bag", says: "Caught it", seconds: 1.3, bg: "#dbe6ff", drops: true, move: (s) => ({ ...land(s, 0.36, 0.3), roll: s > 0.36 ? -0.16 * exp(-(s - 0.36) * 5) * sin((s - 0.36) * 16) : 0 }) },
  { icon: "heart", name: "Like", says: "Liked", seconds: 1.1, bg: "#ffdbe4", move: (s) => { const b = bump(s) + 0.7 * bump(s - 0.32); return { sx: 1 + 0.24 * b, sy: 1 + 0.24 * b, melt: 0.12 * b }; } },
  { icon: "rocket", name: "Upload", says: "Sent", seconds: 1.5, bg: "#cdf3e7", flies: true, move: (s) => (s < 0.22 ? { sy: 0.66, sx: 1.2, y: -0.16 } : s < 0.7 ? { sy: 1.25, sx: 0.84 } : land(s, 0.95, 0.24)) },
  { icon: "bin", name: "Delete", says: "Gulp", seconds: 1.6, bg: "#e6e9ef", drops: true, move: (s) => (s < 0.36 ? { sy: 1.08 } : s < 0.62 ? { sx: 1.26, sy: 0.84, melt: 0.1 } : land(s, 0.62, -0.16)) },
];

/** Plays an icon's move, with the thing that falls into it or its flight. */
export function perform({ seconds, move, drops, flies }: Pick<React, "seconds" | "move" | "drops" | "flies">, mark: Moodmark, canvas: HTMLCanvasElement, item: HTMLElement | null) {
  mark.play(move, seconds);
  if (calm.matches) return;
  if (drops) item!.animate([{ transform: "translateY(-90px)", opacity: 1, easing: "cubic-bezier(.6,0,1,.7)" }, { transform: "translateY(20px) scale(.75)", opacity: 1, offset: 0.92 }, { transform: "translateY(26px) scale(.3)", opacity: 0 }], 400);
  if (flies) canvas.animate([{ transform: "none", offset: 0.15, easing: "cubic-bezier(.6,0,1,.6)" }, { transform: "translateY(-130%)", offset: 0.42 }, { transform: "translateY(130%)", offset: 0.421, easing: "cubic-bezier(.1,.8,.3,1)" }, { transform: "none", offset: 0.7 }, { transform: "none" }], 1500);
}
