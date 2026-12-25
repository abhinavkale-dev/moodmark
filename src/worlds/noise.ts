// One tile of noise that surfaces are worn with.
import * as T from "three";
import { aside, type Kit } from "../aside";

const SIZE = 512;
/** Red: soft patches. Green: fine grain. Blue: cracks. Alpha: a net of light. It travels to a worker as text, so it can't use anything from outside. */
function drawn(SIZE: number) {
  const hash = (x: number, y: number, k: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const value = (u: number, v: number, f: number, k: number) => { const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), at = (p: number, q: number) => hash(((p % f) + f) % f, ((q % f) + f) % f, k); return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t; };
  const layers = (u: number, v: number, f: number, n: number, k: number) => { let sum = 0, a = 0.5, all = 0; for (let i = 0; i < n; i++) { sum += a * value(u, v, f << i, k + i); all += a; a *= 0.52; } return sum / all; };
  /** How much further the second nearest of some scattered points is than the nearest: 0 on the lines between them. */
  const cells = (u: number, v: number, f: number, k: number) => { const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const c = (((i + p) % f) + f) % f, d = (((j + q) % f) + f) % f, r = Math.hypot(i + p + hash(c, d, k) - x, j + q + hash(c, d, k + 1) - y); if (r < a) { b = a; a = r; } else if (r < b) b = r; } return b - a; };
  const tile = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i += 4) { const u = x / SIZE, v = y / SIZE, r = layers(u, v, 4, 6, 1), g = layers(u, v, 16, 4, 20), wu = u + (r - 0.5) * 0.09, wv = v + (g - 0.5) * 0.05, net = cells(u + (r - 0.5) * 0.12, v + (r - 0.5) * 0.1, 7, 60); tile[i] = r * 255; tile[i + 1] = g * 255; tile[i + 2] = 255 * Math.max(0, 1 - cells(wu, wv, 9, 40) / 0.09) * Math.min(1, Math.max(0, (g - 0.32) * 5)); tile[i + 3] = 255 * Math.max(0, 1 - net / 0.42) ** 2; }
  return { tile };
}
let tile: Uint8Array | undefined, made: T.DataTexture | undefined;
const noise = () => (tile ??= drawn(SIZE).tile), work = aside((kit: Kit & { drawn: typeof drawn }, size: number) => kit.drawn(size), { drawn });
/** Draws the tile in the background, so `texture` has it at once. */
export const ready = async () => { tile ??= (await work(SIZE)).tile; };
/** The same noise on this side: channel `c` at `u`, `v`, from 0 to 1. */
export function wear(u: number, v: number, c: 0 | 1 | 2 | 3) { const n = noise(), x = (((Math.floor(u * SIZE) % SIZE) + SIZE) % SIZE), y = (((Math.floor(v * SIZE) % SIZE) + SIZE) % SIZE); return n[(y * SIZE + x) * 4 + c]! / 255; }
/** The tile as a picture. */
export const texture = () => { if (!made) { made = new T.DataTexture(noise(), SIZE, SIZE, T.RGBAFormat); made.wrapS = made.wrapT = T.RepeatWrapping; made.magFilter = T.LinearFilter; made.minFilter = T.LinearMipmapLinearFilter; made.generateMipmaps = true; made.anisotropy = 8; made.needsUpdate = true; } return made; };
