import { REST, type Pose } from "../src/motion";
import { release, render, supported } from "../src/renderer";
import { N, type Shape } from "../src/shape";
import { FACE, glyph, isEmoji, letters, shape, shaped } from "./things";
import { drawWorld, outlined, type World } from "./world";

/** One solid thing in one frame. `x`, `y` is its middle and `size` its longest side, in scene units. */
export interface Actor { svg: string; tint?: string; x: number; y: number; size: number; scale?: number; turn?: number; pose?: Partial<Pose>; /** Drawn flat until the solid is ready. */ flat?: { text: string; font: number } }
export interface Caption { text: string; x: number; y: number; width: number; size: number; alpha?: number }
/** Either loose things over a flat color, or a whole world with words on top. */
export interface Look { bg?: string; actors?: Actor[]; world?: World; captions?: Caption[] }
export interface Scene { w: number; h: number; length: number; /** Its best moment, for a still. */ poster: number; /** What people picked, and the letters of a sticker. */ needs: string[]; at(t: number): Look }

/** Shapes everything a scene will show, scenery included. */
export async function prepare(scene: Scene) {
  await Promise.all(scene.needs.map(shape));
  const seen: World[] = []; for (let t = 0; t < scene.length; t += 0.25) { const { world } = scene.at(t); if (world) seen.push(world); }
  if (seen.length) await outlined([...seen[0]!.fixed, ...seen.flatMap((world) => world.pieces)]);
}

const TILE = 2.25, REACH = 0.782, MOST = 1400; // how much of the world one tile sees, and how large a world unit looks in it
const work = document.createElement("canvas"), layer = document.createElement("canvas");

const spans = new WeakMap<Shape, number>();
/** Longest side of a shape, in world units. */
function span(shape: Shape): number {
  let known = spans.get(shape);
  if (!known) {
    let x0 = N, x1 = 0, y0 = N, y1 = 0;
    shape.distance.forEach((d, i) => { if (d < 0) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
    spans.set(shape, (known = (Math.max(x1 - x0, y1 - y0) + 1) * (2.5 / N)));
  }
  return known;
}

const tints = new Map<string, Shape>();
/** The same solid in another color, without shaping it again. */
function tinted(svg: string, shape: Shape, color: string): Shape {
  const key = color + svg;
  let made = tints.get(key);
  if (!made) {
    if (tints.size > 90) { tints.forEach(release); tints.clear(); }
    const ink = rgb(color), paint = new Uint8Array(N * N * 3);
    for (let i = 0; i < paint.length; i++) paint[i] = ink[i % 3]!;
    tints.set(key, (made = { ...shape, color: paint, ink: ink.map((v) => v / 255) as Shape["ink"] }));
  }
  return made;
}
const rgb = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));

/** How large a live view can be on this computer. A slower one gets a smaller picture instead of a jerky one. */
export function pace(side = 960) {
  let last = 0, slow = 0;
  return { side: () => side, tick(time: number) { slow = last && !document.hidden ? Math.max(0, slow + (time - last > 45 ? 1 : -1)) : 0; last = time; if (slow > 25 && side > 540) { side *= 0.75; slow = 0; } } };
}

/** Draws one moment. The same `t` always gives the same picture. False while parts of it are still being shaped. */
export function drawScene(g: CanvasRenderingContext2D, scene: Scene, t: number, fine: boolean): boolean {
  const { width, height } = g.canvas, unit = width / scene.w, { bg, actors, world, captions } = scene.at(t);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  g.clearRect(0, 0, width, height);
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, width, height); }
  const whole = world ? drawWorld(g, world, fine) : true;
  if (actors) drawActors(g, actors, unit, t, fine);

  g.setTransform(unit, 0, 0, unit, 0, 0); g.textAlign = "center"; g.textBaseline = "middle";
  for (const { text, x, y, width: room, size, alpha = 1 } of captions ?? []) {
    const { lines, size: fit } = fold(g, text, room, size);
    g.globalAlpha = Math.max(0, Math.min(1, alpha)); g.fillStyle = "#fffdf6"; g.font = CAPTION(fit);
    g.shadowColor = "rgba(20,14,8,.75)"; g.shadowOffsetY = fit * 0.05 * unit;
    for (const blur of [0.5, 0.12]) { g.shadowBlur = fit * blur * unit; lines.forEach((line, i) => g.fillText(line, x, y + (i - (lines.length - 1) / 2) * fit * 1.12)); }
    g.shadowColor = "transparent"; g.shadowBlur = g.shadowOffsetY = 0;
  }
  g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0);
  return whole;
}

function drawActors(g: CanvasRenderingContext2D, actors: Actor[], unit: number, t: number, fine: boolean) {
  const { width, height } = g.canvas;
  if (!supported(() => {})) throw new Error("This browser can’t draw 3D here. Try the latest Chrome, Safari or Firefox.");
  if (layer.width !== width || layer.height !== height) { layer.width = width; layer.height = height; }
  const l = layer.getContext("2d")!;
  l.setTransform(1, 0, 0, 1, 0, 0); l.imageSmoothingQuality = "high"; l.clearRect(0, 0, width, height);
  for (const { svg, tint, x, y, size, scale = 1, turn = 0, pose, flat } of actors) {
    if (scale <= 0.01) continue;
    const base = shaped(svg);
    if (!base) {
      if (flat) { l.setTransform(unit * scale, 0, 0, unit * scale, x * unit, y * unit); l.fillStyle = tint ?? "#16181d"; l.font = FACE(flat.font); l.textAlign = "center"; const m = l.measureText(flat.text); l.fillText(flat.text, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); l.setTransform(1, 0, 0, 1, 0, 0); }
      continue;
    }
    const wide = (size * unit * TILE) / (span(base) * REACH), side = Math.max(2, Math.min(MOST, Math.ceil(wide * Math.min(1.5, Math.max(1, scale)))));
    if (work.width !== side) work.width = work.height = side;
    if (!render(work, tint ? tinted(svg, base, tint) : base, { pose: { ...REST, ...pose }, turn, clock: t, shadow: false, samples: fine ? [1, 3] : [1, 2], view: TILE })) throw new Error("The 3D view was lost. Try again.");
    const out = wide * scale;
    l.drawImage(work, x * unit - out / 2, y * unit - out / 2, out, out);
  }
  g.drawImage(layer, 0, 0);
}

const CAPTION = (size: number) => `700 ${size}px Inter, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
/** Wraps a caption over at most two lines, shrinking it when it must. */
function fold(g: CanvasRenderingContext2D, text: string, room: number, size: number) {
  for (; ; size *= 0.94) {
    g.font = CAPTION(size);
    if (g.measureText(text).width <= room) return { lines: [text], size };
    const parts = text.split(/\s+/);
    let best: string[] = [], widest = Infinity;
    for (let cut = 1; cut < parts.length; cut++) { const pair = [parts.slice(0, cut).join(" "), parts.slice(cut).join(" ")], w = Math.max(...pair.map((line) => g.measureText(line).width)); if (w < widest) { widest = w; best = pair; } }
    if (widest <= room) return { lines: best, size };
    if (size < 14) return { lines: best.length ? best : [text], size };
  }
}

export interface Letter { svg: string; tint?: string; text: string; font: number; x: number; y: number; size: number; i: number }
/** Sets a headline as large as it goes inside a box, over as many lines as suits it. */
export function headline(text: string, color: string, box: { x: number; y: number; w: number; h: number }): Letter[] {
  const words = text.trim().split(/\s+/).filter(Boolean).map((word) => letters(word).map((letter) => ({ letter, ink: glyph(letter, "#000000")! })));
  if (!words.length) return [];
  const GAP = 0.03, SPACE = 0.3, LEAD = 0.98, CAP = 0.73, wide = (word: (typeof words)[number]) => word.reduce((sum, { ink }) => sum + ink.next + GAP, -GAP), widths = words.map(wide);
  const wrap = (font: number) => { const lines: number[][] = [[]]; let used = 0; widths.forEach((w, i) => { const line = lines.at(-1)!; if (line.length && used + SPACE + w > box.w / font) { lines.push([i]); used = w; } else { used += (line.length ? SPACE : 0) + w; line.push(i); } }); return lines; };
  let low = 8, high = box.h / CAP;
  for (let n = 0; n < 18; n++) { const font = (low + high) / 2, lines = wrap(font); if (widths.every((w) => w * font <= box.w) && (CAP + (lines.length - 1) * LEAD) * font <= box.h) low = font; else high = font; }
  // Narrow the box until one more step would add a line, so no word is left alone.
  const font = low, count = wrap(font).length;
  let lines = wrap(font);
  for (const full = box.w; box.w > full * 0.4; ) { box = { ...box, w: box.w * 0.97 }; const next = wrap(font); if (next.length > count || widths.some((w) => w * font > box.w)) break; lines = next; }
  const out: Letter[] = [], top = box.y - ((lines.length - 1) * LEAD * font) / 2 + (CAP * font) / 2;
  lines.forEach((line, row) => {
    let pen = box.x - ((line.reduce((sum, i) => sum + widths[i]!, 0) + SPACE * (line.length - 1)) * font) / 2;
    for (const i of line) {
      for (const { letter, ink } of words[i]!) {
        out.push({ svg: ink.svg, tint: isEmoji(letter) ? undefined : color, text: letter, font, x: pen + (ink.left + ink.w / 2) * font, y: top + row * LEAD * font + (ink.top + ink.h / 2) * font, size: Math.max(ink.w, ink.h) * font, i: out.length });
        pen += (ink.next + GAP) * font;
      }
      pen += (SPACE - GAP) * font;
    }
  });
  return out;
}
