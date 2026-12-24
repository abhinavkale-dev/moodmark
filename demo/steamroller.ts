import type { Piece, V3 } from "./world";

const { sin, cos, PI, max } = Math, TAU = PI * 2;
const INK = "#1c2747", RED = "#f2452c", YEL = "#ffbf2e", TEAL = "#11a08f", WHITE = "#fff8ea", DARK = "#28304f", STEEL = "#c9d2e0";
/** The same shape on a canvas, for pages that block inline images. */
export function drawn(svg: string) {
  const [, w, h, d] = svg.match(/viewBox="0 0 (\S+) (\S+)".* d="([^"]+)"/)!, k = 512 / Math.max(+w!, +h!), canvas = Object.assign(document.createElement("canvas"), { width: Math.round(+w! * k), height: Math.round(+h! * k) }), g = canvas.getContext("2d")!;
  g.scale(k, k); g.fill(new Path2D(d), "evenodd"); return canvas;
}
const cutOut = (w: number, h: number, d: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path fill-rule="evenodd" d="${d}"/></svg>`;
const DISC = cutOut(100, 100, "M50 0a50 50 0 1 1 0 100a50 50 0 1 1 0-100z"), RING = cutOut(100, 100, "M50 0a50 50 0 1 1 0 100a50 50 0 1 1 0-100zM50 7a43 43 0 1 0 0 86a43 43 0 1 0 0-86z"), HOOD = cutOut(100, 60, "M0 0H78Q100 2 100 24V60H0z"), HAT = cutOut(100, 60, "M0 60Q0 0 42 0Q80 0 84 44L100 50V60z");
const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, more: Partial<Piece> = {}): Piece => ({ at: [x, y, z], box: [w, h, d], color, ...more });
const cut = (svg: string, x: number, y: number, tall: number, thick: number, color: string, more: Partial<Piece> = {}): Piece => ({ at: [x, y, 0], svg, tall, thick, color, ...more });
const disc = (x: number, y: number, z: number, r: number, thick: number, color: string): Piece => ({ at: [x, y, z], svg: DISC, tall: r * 2, thick, color, hub: true });
const ball = (x: number, y: number, z: number, r: number, color: string, more: Partial<Piece> = {}): Piece => ({ at: [x, y, z], ball: true, tall: r * 2, color, hub: true, ...more });

/** Where the drum touches the ground, ahead of the middle, and where its tail ends. */
export const DRUM = 2.35, TAIL = -3, HALF = 1.55;

/** The steamroller, in meters, facing `heading`. `gone` is how far it has driven. */
export function steamroller([x, z]: [number, number], heading: number, gone: number, t: number, speed: number): Piece[] {
  const turn = -gone / 1.25, wheel = -gone / 1.05, H = 0.05 + 0.035 * sin(t * 47) * speed, ring = (n: number, make: (angle: number) => Piece) => Array.from({ length: n }, (_, i) => make((i * TAU) / n));
  const parts = [
    disc(DRUM, 1.25, 0, 1.25, 2.7, STEEL), disc(DRUM, 1.25, 0, 1.02, 2.86, RED), disc(DRUM, 1.25, 0, 0.8, 2.94, STEEL), disc(DRUM, 1.25, 0, 0.3, 3.3, INK),
    ...ring(10, (a) => box(DRUM, 1.25, 0, 1.5, 0.17, 3, INK, { hub: true, roll: turn + a })).slice(0, 5), ...ring(8, (a) => box(DRUM + 1.235 * cos(turn + a), 1.25 + 1.235 * sin(turn + a), 0, 0.06, 0.34, 2.5, "#9fabc0", { hub: true, roll: turn + a })),
    ...[-1.6, 1.6].flatMap((s) => [box(1.55, 1.12 + H, s, 1.9, 0.26, 0.16, DARK), box(0.7, 1.12 + H, s, 0.26, 0.9, 0.16, DARK), box(3.4, 1.1, s, 0.9, 0.14, 0.12, DARK), box(3.75, 0.7, s * 0.94, 0.14, 0.55, 0.14, DARK)]), box(0.6, 1.75 + H, 0, 0.45, 0.4, 3.34, DARK), box(3.75, 0.5, 0, 0.12, 0.5, 2.7, YEL),
    ...[-1.25, 1.25].flatMap((s) => [disc(-1.75, 1.05, s, 1.05, 0.72, INK), disc(-1.75, 1.05, s, 0.66, 0.8, YEL), disc(-1.75, 1.05, s, 0.24, 0.92, RED), ...ring(6, (a) => box(-1.75, 1.05, s, 1.2, 0.13, 0.86, RED, { hub: true, roll: wheel + a })).slice(0, 3), ...ring(12, (a) => box(-1.75 + 1.05 * cos(wheel + a), 1.05 + 1.05 * sin(wheel + a), s, 0.12, 0.2, 0.74, DARK, { hub: true, roll: wheel + a }))]),
    box(-0.75, 0.85 + H, 0, 3.3, 0.5, 1.75, DARK), cut(HOOD, -0.02, 1.3 + H, 1.25, 1.6, RED, { sx: 1.05 }), box(0.05, 1.62 + H, 0, 2.05, 0.16, 1.66, WHITE), ...[0, 1, 2, 3].map((i) => box(-0.25 + i * 0.26, 2.05 + H, 0, 0.11, 0.3, 1.66, INK)), box(1.08, 1.5 + H, 0, 0.1, 0.72, 1.1, INK), ...[0, 1, 2].map((i) => box(1.12, 1.58 + i * 0.22 + H, 0, 0.1, 0.09, 1, "#8d97ac")),
    ...[-0.55, 0.55].map((s) => ball(1.12, 2.24 + H, s, 0.2, "#fff0b0", { glow: 0.9 })), box(-2, 1.3 + H, 0, 1.75, 0.95, 1.9, RED), box(-2, 1.62 + H, 0, 1.8, 0.16, 1.96, WHITE), box(-2.9, 1.35 + H, 0, 0.1, 0.5, 1.2, YEL),
    box(0.35, 2.5 + H, -0.35, 0.2, 1.1, 0.2, INK), box(0.35, 3.55 + H, -0.35, 0.32, 0.18, 0.32, YEL),
    ...[-1.25, -2.75].flatMap((px) => [-0.86, 0.86].map((s) => box(px, 2.2 + H, s, 0.1, 1.95, 0.1, INK))), box(-2, 4.12 + H, 0, 2.15, 0.2, 2.3, YEL), box(-2, 4.3 + H, 0, 1.75, 0.12, 1.9, RED), ball(-2, 4.55 + H, 0, 0.17, "#ff8a35", { glow: 0.5 + 1.4 * max(0, sin(t * 11)) }),
    box(-2.25, 2.2 + H, 0, 0.75, 0.75, 0.75, TEAL), ball(-2.2, 3.22 + H, 0, 0.36, "#f3b48c"), cut(HAT, -2.15, 3.32 + H, 0.36, 0.7, YEL), ...[-0.15, 0.15].map((s) => ball(-1.88, 3.26 + H, s, 0.05, INK)), box(-1.75, 2.62 + H, 0, 0.62, 0.15, 0.7, TEAL, { roll: 0.2 }), cut(RING, -1.42, 2.75 + H, 0.62, 0.1, INK, { hub: true, yaw: PI / 2 }),
  ];
  const c = cos(heading), s = sin(heading);
  return parts.map((p) => ({ ...p, inked: true, at: [x + p.at[0] * c - p.at[2] * s, p.at[1], z + p.at[0] * s + p.at[2] * c] as V3, yaw: (p.yaw ?? 0) - heading }));
}
/** Where its smoke comes out, ahead of the middle, to the side and up. */
export const STACK: V3 = [0.35, 4.3, -0.35];
