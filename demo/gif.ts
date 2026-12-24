import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { render, supported, type Finish } from "../src/renderer";
import type { Shape } from "../src/shape";
import { poseAt, type Move } from "./moves";

export interface Look { shape: Shape; move: Move; /** CSS colour, or undefined for see-through. */ background?: string; /** Colour the soft edges blend into when see-through. */ edge: string; finish?: Finish; /** Rays across a pixel, then across one on the outline. */ samples?: readonly [number, number] }
interface Crop { x: number; y: number; side: number }

const PROBE = 128, MARGIN = 0.05, MOST = 1024, VIEW = 2.6; // wide enough that no move leaves the frame; frame() then crops to fit
const work = document.createElement("canvas");

function draw({ shape, move, background, finish, samples }: Look, u: number, size: number) {
  if (work.width !== size) work.width = work.height = size;
  const { pose, turn } = poseAt(move, u, shape.wide);
  if (!supported(() => {}) || !render(work, shape, { pose, turn, clock: u * move.length, shadow: !!background, samples: samples ?? (size > 600 ? [2, 2] : [3, 3]), finish, view: VIEW })) throw new Error("This browser can’t draw 3D here. Try the latest Chrome, Safari or Firefox.");
  return work;
}

/** The smallest square that holds the logo in every frame of every look. */
export function frame(...looks: Look[]): Crop {
  let left = PROBE, top = PROBE, right = 0, bottom = 0;
  for (const look of looks) for (let i = 0; i < 24; i++) {
    const { data } = draw(look, i / 24, PROBE).getContext("2d")!.getImageData(0, 0, PROBE, PROBE);
    for (let at = 3; at < data.length; at += 4) if (data[at]! > 10) { const p = at >> 2, x = p % PROBE, y = (p / PROBE) | 0; left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
  }
  if (!right) throw new Error("This SVG drew nothing. Check that its shapes have a fill or a stroke.");
  const side = Math.max(right - left, bottom - top) / PROBE + 2 * MARGIN;
  return { x: (left + right) / 2 / PROBE - side / 2, y: (top + bottom) / 2 / PROBE - side / 2, side };
}

export function paint(g: CanvasRenderingContext2D, look: Look, crop: Crop, u: number) {
  const size = g.canvas.width, full = Math.min(MOST, Math.round(size / crop.side)), source = draw(look, u, full);
  g.clearRect(0, 0, size, size);
  if (look.background) { g.fillStyle = look.background; g.fillRect(0, 0, size, size); }
  g.imageSmoothingQuality = "high";
  g.drawImage(source, crop.x * full, crop.y * full, crop.side * full, crop.side * full, 0, 0, size, size);
}

const channels = (color: string) => { const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d")!; g.fillStyle = color; g.fillRect(0, 0, 1, 1); return g.getImageData(0, 0, 1, 1).data; };

/** Encodes one perfect loop. With `limit`, uses fewer colours until the file fits. Returns undefined once `stale` says so. */
export async function makeGif(look: Look, { size, fps, limit, stale, onProgress }: { size: number; fps: number; limit?: number; stale(): boolean; onProgress(part: number): void }): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d", { willReadFrequently: true })!, crop = frame(look), count = Math.round(look.move.length * fps), frames: Uint8ClampedArray[] = [];
  for (let i = 0; i < count; i++) {
    paint(g, look, crop, i / count);
    frames.push(g.getImageData(0, 0, size, size).data);
    onProgress((i + 1) / count);
    if (i % 3 === 2) { await new Promise((next) => setTimeout(next)); if (stale()) return; }
  }
  return encodeGif(frames, { width: size, height: size, fps, limit, edge: look.background ? undefined : look.edge, stale });
}

/** `edge` is the page colour that soft edges blend into, and makes the GIF see-through. Changes `frames`. */
export async function encodeGif(frames: Uint8ClampedArray[], { width, height, fps, limit, edge, stale }: { width: number; height: number; fps: number; limit?: number; edge?: string; stale(): boolean }): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const clear = edge !== undefined, total = width * height;
  // GIF pixels are fully on or off, so soft edges are blended into the page colour first.
  if (clear) { const page = channels(edge); for (const data of frames) for (let at = 0; at < data.length; at += 4) { const a = data[at + 3]! / 255; if (a < 0.5) data[at + 3] = 0; else { for (let c = 0; c < 3; c++) data[at + c] = data[at + c]! * a + page[c]! * (1 - a); data[at + 3] = 255; } } }

  // One palette for every frame, so colours never flicker.
  const seen: number[] = [], gap = Math.max(1, Math.round((frames.length * total) / 160000));
  frames.forEach((data, f) => { for (let p = f % gap; p < total; p += gap) if (data[p * 4 + 3]) seen.push(data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!, 255); });
  for (const colors of [255, 128, 64, 32, 16]) {
    const palette = quantize(new Uint8Array(seen), colors), gif = GIFEncoder(), hole = palette.length;
    if (clear) palette.push([0, 0, 0]);
    frames.forEach((data, i) => {
      const index = applyPalette(data, clear ? palette.slice(0, hole) : palette);
      if (clear) for (let p = 0; p < index.length; p++) if (!data[p * 4 + 3]) index[p] = hole;
      gif.writeFrame(index, width, height, { palette: i ? undefined : palette, delay: 1000 / fps, transparent: clear, transparentIndex: hole, dispose: clear ? 2 : 1 });
    });
    gif.finish();
    const bytes = gif.bytes();
    if (!limit || bytes.length <= limit || colors === 16) return bytes;
    await new Promise((next) => setTimeout(next));
    if (stale()) return;
  }
}
