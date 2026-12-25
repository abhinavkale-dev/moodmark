// Works out the soft light once. Spots are spread over every shape, light paths are followed from each until they reach the sky, and points in between blend the spots around them.
import * as T from "three";
import type { Piece } from "./shapes";

/** What the world around looks like, for soft light and for reflections. */
export const SKY = `uniform vec3 skyTop,skyLow,sunDir,SUN;vec3 sky(vec3 d){float up=d.y*.5+.5;vec3 c=mix(skyLow,skyTop,smoothstep(.3,.95,up));c+=skyTop*.9*smoothstep(.72,.93,dot(d,normalize(vec3(-.35,.75,.62))));return c;}`;

/** Spots on one shape: at most one per small box of space and side it faces. A box is known by its number, so spots can be found again on another computer. */
export class Spots {
  private table: Int32Array; readonly rgb: Float32Array; readonly way: Float32Array;
  constructor(readonly cell: number, readonly box: Uint32Array, readonly side: Uint8Array) {
    const n = box.length; let size = 16; while (size < n * 2.5) size *= 2; this.table = new Int32Array(size).fill(-1); this.rgb = new Float32Array(n * 3); this.way = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { let h = this.slot(box[i]!, side[i]!); while (this.table[h]! >= 0) h = (h + 1) & (size - 1); this.table[h] = i; }
  }
  private slot(box: number, side: number) { let h = Math.imul(box ^ (side * 0x9e3779b1), 0x85ebca6b); h ^= h >>> 15; return h & (this.table.length - 1); }
  find(box: number, side: number) { for (let h = this.slot(box, side); ; h = (h + 1) & (this.table.length - 1)) { const i = this.table[h]!; if (i < 0 || (this.box[i] === box && this.side[i] === side)) return i; } }
  /** Blends in the spots next door, which takes out the grain. */
  soften() { for (const d of [this.rgb, this.way]) { const was = d.slice(); for (let i = 0; i < this.box.length; i++) { let w = 2; const s = [was[i * 3]! * 2, was[i * 3 + 1]! * 2, was[i * 3 + 2]! * 2]; for (const o of [1, -1, 1024, -1024, 1048576, -1048576]) { const j = this.find((this.box[i]! + o) >>> 0, this.side[i]!); if (j < 0) continue; w++; for (let k = 0; k < 3; k++) s[k]! += was[j * 3 + k]!; } for (let k = 0; k < 3; k++) d[i * 3 + k] = s[k]! / w; } } }
  /** The light at every point of a shape, and how many points had no spot near them. */
  spread(p: Piece, all: boolean) {
    const n = p.pos.length / 3, light = new Float32Array(n * 3), way = new Float32Array(n * 3), { cell, rgb } = this; let lost = 0, last = 0;
    for (let v = 0; v < n; v++) {
      const x = p.pos[v * 3]! / cell + 511.5, y = p.pos[v * 3 + 1]! / cell + 511.5, z = p.pos[v * 3 + 2]! / cell + 511.5, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k, nx = p.nor[v * 3]!, ny = p.nor[v * 3 + 1]!, nz = p.nor[v * 3 + 2]!, sides = all ? [0, 1] : [nx > 0 ? 0 : 1, nx * nx, ny > 0 ? 2 : 3, ny * ny, nz > 0 ? 4 : 5, nz * nz]; let sum = 0;
      const add = (o: number, w: number) => { sum += w; for (let q = 0; q < 3; q++) { light[v * 3 + q]! += rgb[o * 3 + q]! * w; way[v * 3 + q]! += this.way[o * 3 + q]! * w; } };
      for (let q = 0; q < 8; q++) { const u = q & 1, t = (q >> 1) & 1, s = q >> 2, w = (u ? a : 1 - a) * (t ? b : 1 - b) * (s ? c : 1 - c); if (w < 0.004) continue; const box = (((i + u) << 20) | ((j + t) << 10) | (k + s)) >>> 0; for (let e = 0; e < sides.length; e += 2) { if (sides[e + 1]! < 0.03) continue; const o = this.find(box, sides[e]!); if (o >= 0) { add(o, w * sides[e + 1]!); last = o; } } }
      if (sum < 0.002) { let best = -1; for (let q = 0; q < 27 && best < 0; q++) for (let e = 0; e < 6 && best < 0; e++) best = this.find((((i + (q % 3)) << 20) | ((j + (((q / 3) | 0) % 3)) << 10) | (k + ((q / 9) | 0))) >>> 0, e); if (best < 0) { lost++; best = last; } add(best, 1); }
      for (let q = 0; q < 3; q++) { light[v * 3 + q]! /= sum; way[v * 3 + q]! /= sum; }
    }
    return { light, way, lost: lost / Math.max(1, n) };
  }
}
/** Chooses the spots of a shape, and where each one is traced from. */
export function spots(p: Piece, cell: number, all: boolean) {
  const seen = new Map<number, number>(), sum: number[] = [], n = p.pos.length / 3, who = new Int32Array(n);
  for (let v = 0; v < n; v++) { const g = (q: number) => Math.min(1023, Math.max(0, Math.floor(p.pos[v * 3 + q]! / cell + 512))), nx = p.nor[v * 3]!, ny = p.nor[v * 3 + 1]!, nz = p.nor[v * 3 + 2]!, X = Math.abs(nx), Y = Math.abs(ny), Z = Math.abs(nz), side = all ? 0 : X > Y && X > Z ? (nx > 0 ? 0 : 1) : Y > Z ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5, id = (((g(0) << 20) | (g(1) << 10) | g(2)) >>> 0) * 8 + side; let i = seen.get(id); if (i === undefined) { i = seen.size; seen.set(id, i); sum.push(0, 0, 0, 0, 0, 0, 0); } who[v] = i; const o = i * 7; sum[o]!++; for (let q = 0; q < 3; q++) { sum[o + 1 + q]! += p.pos[v * 3 + q]!; sum[o + 4 + q]! += p.nor[v * 3 + q]!; } }
  // The average of a round shape lies inside it, so the real point closest to the average is used.
  const m = seen.size, near = new Float32Array(m).fill(1e9), from = new Float32Array(m * 6); for (let v = 0; v < n; v++) { const i = who[v]!, o = i * 7, k = sum[o]!, d = (p.pos[v * 3]! - sum[o + 1]! / k) ** 2 + (p.pos[v * 3 + 1]! - sum[o + 2]! / k) ** 2 + (p.pos[v * 3 + 2]! - sum[o + 3]! / k) ** 2; if (d < near[i]!) { near[i] = d; for (let q = 0; q < 3; q++) from[i * 6 + q] = p.pos[v * 3 + q]!; } }
  for (let i = 0; i < m; i++) { const l = Math.hypot(sum[i * 7 + 4]!, sum[i * 7 + 5]!, sum[i * 7 + 6]!) || 1; for (let q = 0; q < 3; q++) from[i * 6 + 3 + q] = sum[i * 7 + 4 + q]! / l; }
  const ids = [...seen.keys()]; return { spots: new Spots(cell, Uint32Array.from(ids, (k) => Math.floor(k / 8)), Uint8Array.from(ids, (k) => k % 8)), from };
}

export interface Lit { piece: Piece; at: T.Matrix4; /** Its average color, for the light it throws on its neighbors. */ tint: [number, number, number]; thin: boolean; /** Whether it stands in the way of light. Things that move don't. */ blocks: boolean; /** How far apart its spots are. */ cell: number }

const VERSION = 1, through = async (d: BlobPart, s: ReadableWritablePair<any, any>) => new Response(new Blob([d]).stream().pipeThrough(s)).arrayBuffer();
/** Packs the light into a small file. `key` says which sun and sky it was made for. */
export async function pack(all: Spots[], key: string) {
  const head = new TextEncoder().encode(JSON.stringify({ version: VERSION, key, parts: all.map((s) => [s.box.length, s.cell]) })), n = all.reduce((s, a) => s + a.box.length, 0), start = Math.ceil((8 + head.length) / 4) * 4, out = new ArrayBuffer(start + n * 12), v = new DataView(out), bytes = new Uint8Array(out); v.setUint32(0, 0x4c4d4d57); v.setUint32(4, head.length); bytes.set(head, 8);
  // Each kind of number has its own stretch, sorted by box, which squeezes much better.
  let i = 0; for (const s of all) { const order = Uint32Array.from(s.box, (_, k) => k).sort((a, b) => s.box[a]! - s.box[b]! || s.side[a]! - s.side[b]!); let was = 0; for (const k of order) { v.setUint32(start + i * 4, s.box[k]! - was); was = s.box[k]!; const o = start + n * 4, big = Math.max(s.rgb[k * 3]!, s.rgb[k * 3 + 1]!, s.rgb[k * 3 + 2]!, 1e-5), e = Math.ceil(Math.log2(big)); for (let q = 0; q < 3; q++) { bytes[o + n * q + i] = Math.round((s.rgb[k * 3 + q]! / 2 ** e) * 255); bytes[o + n * (4 + q) + i] = Math.round(Math.max(-1, Math.min(1, s.way[k * 3 + q]!)) * 127) + 128; } bytes[o + n * 3 + i] = e + 128; bytes[o + n * 7 + i] = s.side[k]!; i++; } }
  return new Blob([await through(out, new CompressionStream("gzip"))], { type: "application/octet-stream" });
}
/** Opens a file made by `pack`. */
export async function unpack(file: ArrayBuffer, key: string) {
  const d = await through(file, new DecompressionStream("gzip")), v = new DataView(d), b = new Uint8Array(d); if (v.getUint32(0) !== 0x4c4d4d57) throw new Error("this isn't a file made by save()"); const long = v.getUint32(4), head = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + long))) as { version: number; key: string; parts: [number, number][] }; if (head.version !== VERSION) throw new Error("it was made by another version of moodmark"); if (head.key !== key) throw new Error("the world has changed since it was saved");
  const n = head.parts.reduce((s, p) => s + p[0], 0), start = Math.ceil((8 + long) / 4) * 4, o = start + n * 4; let i = 0; return head.parts.map(([m, cell]) => { const box = new Uint32Array(m); let was = 0; for (let k = 0; k < m; k++) box[k] = was += v.getUint32(start + (i + k) * 4); const s = new Spots(cell, box, b.slice(o + n * 7 + i, o + n * 7 + i + m)); for (let k = 0; k < m; k++) { const e = 2 ** (b[o + n * 3 + i + k]! - 128) / 255; for (let q = 0; q < 3; q++) { s.rgb[k * 3 + q] = b[o + n * q + i + k]! * e; s.way[k * 3 + q] = (b[o + n * (4 + q) + i + k]! - 128) / 127; } } i += m; return s; });
}
