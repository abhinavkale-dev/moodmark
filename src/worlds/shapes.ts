// Shapes made by code. Everything ends up as plain triangles, so light can be traced through it.
// The dice are shared: throw them only between a `reseed` and the next `await`.
import * as T from "three";

export interface Piece { pos: number[]; nor: number[]; /** Where it is in its paint. The third says which side of an SVG solid it is on. */ uv: number[]; ix: number[] }
export const piece = (): Piece => ({ pos: [], nor: [], uv: [], ix: [] });
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a: number, b: number, k: number) => a + (b - a) * k, ease = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
let seed = 1; export const reseed = (n: number) => { seed = n; }, rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, span = (a: number, b: number) => a + rnd() * (b - a);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), any = () => V(span(-1, 1), span(-1, 1), span(-1, 1)).normalize();
/** Lets the page catch up between two heavy steps. */
export const breathe = () => new Promise<void>((go) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); go(); }; c.port2.postMessage(0); });

// ---- smooth noise on this side ------------------------------------------------------------
const mix = (h: number) => { h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Written out flat, because a world asks for it millions of times.
export function noise(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w);
  const X = Math.imul(i, 374761393), X1 = Math.imul(i + 1, 374761393), Y = Math.imul(j, 668265263), Y1 = Math.imul(j + 1, 668265263), Z = Math.imul(k, 1274126177), Z1 = Math.imul(k + 1, 1274126177);
  let p = mix(X ^ Y ^ Z), q = mix(X ^ Y1 ^ Z); p += (mix(X1 ^ Y ^ Z) - p) * a; q += (mix(X1 ^ Y1 ^ Z) - q) * a; const near = p + (q - p) * b;
  p = mix(X ^ Y ^ Z1); q = mix(X ^ Y1 ^ Z1); p += (mix(X1 ^ Y ^ Z1) - p) * a; q += (mix(X1 ^ Y1 ^ Z1) - q) * a; return near + (p + (q - p) * b - near) * c;
}
export const fbm = (x: number, y: number, z: number, n = 4) => { let s = 0, a = 0.5, w = 0; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); w += a; a *= 0.5; x = x * 2.03 + 5.1; y = y * 2.03 + 1.7; z = z * 2.03 + 9.2; } return s / w; };

/** Adds `p` moved by `m`. */
export function join(to: Piece, p: Piece, m = new T.Matrix4()) { const b = to.pos.length / 3, v = V(), n = new T.Matrix3().getNormalMatrix(m); for (let i = 0; i < p.pos.length; i += 3) { v.fromArray(p.pos, i).applyMatrix4(m); to.pos.push(v.x, v.y, v.z); v.fromArray(p.nor, i).applyMatrix3(n).normalize(); to.nor.push(v.x, v.y, v.z); } for (const u of p.uv) to.uv.push(u); for (const i of p.ix) to.ix.push(i + b); return to; }
export const move = (x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), V(s, s, s));
/** Normals from the triangles. */
export function smooth(p: Piece) { const n = new Float32Array(p.pos.length), a = V(), b = V(), c = V(); for (let i = 0; i < p.ix.length; i += 3) { const [x, y, z] = [p.ix[i]! * 3, p.ix[i + 1]! * 3, p.ix[i + 2]! * 3]; a.fromArray(p.pos, x); b.fromArray(p.pos, y).sub(a); c.fromArray(p.pos, z).sub(a); b.cross(c); for (const k of [x, y, z]) { n[k]! += b.x; n[k + 1]! += b.y; n[k + 2]! += b.z; } } p.nor = []; for (let i = 0; i < n.length; i += 3) { a.fromArray(n, i).normalize(); p.nor.push(a.x, a.y, a.z); } return p; }
/** A sheet of n × m squares. `at` places each corner. */
export function sheet(n: number, m: number, at: (u: number, v: number) => [number, number, number], uv: (u: number, v: number) => [number, number], keep: (u: number, v: number) => boolean = () => true) { const p = piece(); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { p.pos.push(...at(i / n, j / m)); p.uv.push(...uv(i / n, j / m), 0); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { if (!keep((i + 0.5) / n, (j + 0.5) / m)) continue; const a = j * (n + 1) + i; p.ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } return smooth(p); }
/** Turned on a lathe: points are [radius, height]. */
export function turned(pts: [number, number][], n = 40) { return sheet(n, pts.length - 1, (u, v) => { const [r, y] = pts[Math.round(v * (pts.length - 1))]!, a = -u * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, (u, v) => [u, v]); }

// ---- solids from a formula ----------------------------------------------------------------
/** The skin of everything where `f` is below zero. */
function* sculpt(f: (x: number, y: number, z: number) => number, lo: [number, number, number], hi: [number, number, number], step: number, exact = false): Generator<undefined, Piece> {
  const N = lo.map((a, i) => Math.ceil((hi[i]! - a) / step) + 1) as [number, number, number], [X, Y, Z] = N, d = new Float32Array(X * Y * Z), id = (i: number, j: number, k: number) => (k * Y + j) * X + i, p = piece(), at = new Int32Array(X * Y * Z).fill(-1);
  // Look at the middle of every block of cells first. Far from the skin, that settles the whole block.
  const B = 5, reach = B * step * 1.5; for (let c = 0; c < Z; c += B, yield) for (let b = 0; b < Y; b += B) for (let a = 0; a < X; a += B) { const m = f(lo[0] + (a + 2) * step, lo[1] + (b + 2) * step, lo[2] + (c + 2) * step), far = Math.abs(m) > reach; for (let k = c; k < Math.min(Z, c + B); k++) for (let j = b; j < Math.min(Y, b + B); j++) for (let i = a; i < Math.min(X, a + B); i++) d[id(i, j, k)] = far ? m : f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step); }
  const e = step * 0.3, wide = step * 0.9, g = V(), q = V();
  for (let k = 0; k < Z - 1; k++, yield) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const I = (k * Y + j) * X + i, U = I + X, K = I + X * Y, W = K + X, m = d[I]! < 0;
    if (m === d[I + 1]! < 0 && m === d[U]! < 0 && m === d[U + 1]! < 0 && m === d[K]! < 0 && m === d[K + 1]! < 0 && m === d[W]! < 0 && m === d[W + 1]! < 0) continue; // the skin doesn't pass here
    let n = 0, sx = 0, sy = 0, sz = 0; for (let c = 0; c < 12; c++) { const ax = c >> 2, s = c & 1, t = (c >> 1) & 1, o = [0, 0, 0]; o[(ax + 1) % 3] = s; o[(ax + 2) % 3] = t; const a = d[id(i + o[0]!, j + o[1]!, k + o[2]!)]!; const w = [...o]; w[ax] = 1; const b = d[id(i + w[0]!, j + w[1]!, k + w[2]!)]!; if (a < 0 === b < 0) continue; const u = a / (a - b); o[ax] = u; sx += o[0]!; sy += o[1]!; sz += o[2]!; n++; }
    if (!n) continue; q.set(lo[0] + (i + sx / n) * step, lo[1] + (j + sy / n) * step, lo[2] + (k + sz / n) * step);
    // Two steps down the slope put the point right on the surface.
    if (exact) for (let r = 0; r < 3; r++) { const v = f(q.x, q.y, q.z), h = r < 2 ? e : wide; g.set(f(q.x + h, q.y, q.z) - f(q.x - h, q.y, q.z), f(q.x, q.y + h, q.z) - f(q.x, q.y - h, q.z), f(q.x, q.y, q.z + h) - f(q.x, q.y, q.z - h)).divideScalar(2 * h); if (r < 2) q.addScaledVector(g, -clamp(v / Math.max(g.lengthSq(), 0.05), -step * 0.5, step * 0.5)); }
    g.normalize(); at[id(i, j, k)] = p.pos.length / 3; p.pos.push(q.x, q.y, q.z); p.nor.push(g.x, g.y, g.z); p.uv.push(0, 0, 0);
  }
  const quad = (a: number, b: number, c: number, e2: number, flip: boolean) => { if (flip) p.ix.push(a, c, b, a, e2, c); else p.ix.push(a, b, c, a, c, e2); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const a = d[id(i, j, k)]! < 0; if (a !== d[id(i + 1, j, k)]! < 0) quad(at[id(i, j - 1, k - 1)]!, at[id(i, j, k - 1)]!, at[id(i, j, k)]!, at[id(i, j - 1, k)]!, !a); if (a !== d[id(i, j + 1, k)]! < 0) quad(at[id(i - 1, j, k - 1)]!, at[id(i - 1, j, k)]!, at[id(i, j, k)]!, at[id(i, j, k - 1)]!, !a); if (a !== d[id(i, j, k + 1)]! < 0) quad(at[id(i - 1, j - 1, k)]!, at[id(i, j - 1, k)]!, at[id(i, j, k)]!, at[id(i - 1, j, k)]!, !a); }
  return exact ? p : smooth(p);
}
export const skin = (...how: Parameters<typeof sculpt>): Piece => { const work = sculpt(...how); for (;;) { const { done, value } = work.next(); if (done) return value; } };
/** The same, with room for the page to draw in between. For big pieces. */
export async function slowly(...how: Parameters<typeof sculpt>): Promise<Piece> { const work = sculpt(...how); for (let since = performance.now(); ; ) { const { done, value } = work.next(); if (done) return value; if (performance.now() - since > 6) { await breathe(); since = performance.now(); } } }
export const blend = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Distance to a stick from a to b, r thick at a and q at b. */
export const stick = (x: number, y: number, z: number, a: number[], b: number[], r: number, q = r) => { const bx = b[0]! - a[0]!, by = b[1]! - a[1]!, bz = b[2]! - a[2]!, px = x - a[0]!, py = y - a[1]!, pz = z - a[2]!, h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(r, q, h); };

/** For every k, the smallest value(i) + (k - i)², found in one sweep. */
const NV = new Int32Array(1024), NZ = new Float64Array(1025), NF = new Float64Array(1024);
function nearest(n: number, value: (k: number) => number, put: (k: number, v: number) => void) { let k = 0; for (let i = 0; i < n; i++) NF[i] = value(i); NV[0] = 0; NZ[0] = -Infinity; NZ[1] = Infinity; for (let q = 1; q < n; q++) { let s: number; do { const v = NV[k]!; s = (NF[q]! + q * q - NF[v]! - v * v) / (2 * q - 2 * v); } while (s <= NZ[k]! && --k >= 0); NV[++k] = q; NZ[k] = s; NZ[k + 1] = Infinity; } for (let q = 0, i = 0; q < n; q++) { while (NZ[i + 1]! < q) i++; put(q, NF[NV[i]!]! + (q - NV[i]!) ** 2); } }

const S = 220;
/** An SVG as a small picture, and how far every pixel is inside its outline. */
export async function outline(svg: string) {
  if (!/<svg[\s>]/.test(svg)) throw new Error("moodmark: this isn't SVG markup. Pass the text of the file, starting with <svg.");
  const img = new Image(); img.src = `data:image/svg+xml,${encodeURIComponent(svg.replace(/<svg([^>]*)>/, (_, a: string) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, "")} width="1024" height="1024">`))}`; await img.decode(); return { img, ...inked(img) };
}
/** The same for any picture. */
export function inked(img: CanvasImageSource) {
  const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(img, 0, 0, S, S); const px = g.getImageData(0, 0, S, S).data;
  let lo = S, hi = 0, left = S, right = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (px[(j * S + i) * 4 + 3]! > 127) { lo = Math.min(lo, j); hi = Math.max(hi, j); left = Math.min(left, i); right = Math.max(right, i); } if (hi < lo) throw new Error("moodmark: this SVG draws nothing.");
  const field = (inside: (i: number) => boolean) => { const far = (want: boolean) => { const f = new Float32Array(S * S).fill(1e9); for (let i = 0; i < S * S; i++) if (inside(i) === want) f[i] = 0; const pass = (at: (k: number) => number) => nearest(S, (k) => f[at(k)]!, (k, v) => { f[at(k)] = v; }); for (let i = 0; i < S; i++) pass((k) => k * S + i); for (let j = 0; j < S; j++) pass((k) => j * S + k); return f; }, a = far(false), b = far(true), d = new Float32Array(S * S); for (let i = 0; i < S * S; i++) d[i] = a[i]! ? Math.sqrt(a[i]!) - 0.5 : 0.5 - Math.sqrt(b[i]!); return d; };
  const soften = (d: Float32Array, n: number) => { for (let k = 0; k < n; k++) for (const s of [1, S]) { const w = d.slice(); for (let j = 1; j < S - 1; j++) for (let i = 1; i < S - 1; i++) { const q = j * S + i; d[q] = (w[q - s]! + 2 * w[q]! + w[q + s]!) / 4; } } return d; };
  /** Reads a field between its pixels. */
  const read = (f: Float32Array, x: number, y: number) => { const u = clamp(x, 0, S - 1.001), v = clamp(y, 0, S - 1.001), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, q = j * S + i; return (f[q]! * (1 - s) + f[q + 1]! * s) * (1 - t) + (f[q + S]! * (1 - s) + f[q + S + 1]! * s) * t; };
  return { px, size: S, lo, hi, left, right, field, soften, read };
}

/** Any SVG as a plump solid: its outline is blown up like a cushion, and every shape drawn on top is raised a little. `tall` is its height; it stands on y 0. */
export async function solid(svg: string, tall: number, o: { fat?: number; raise?: number; more?: (x: number, y: number, z: number, d: number) => number; room?: number; /** How many steps high it is sculpted. */ cells?: number } = {}) { await breathe();
  const { img, px, lo, hi, field, soften, read: at } = await outline(svg), unit = tall / (hi - lo + 1);
  // The color that covers most is the body.
  const count = new Map<number, number>(); for (let i = 0; i < px.length; i += 4) if (px[i + 3]! > 250) { const k = (px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!; count.set(k, (count.get(k) ?? 0) + 1); } const main = [...count].sort((a, b) => b[1] - a[1])[0]?.[0]; if (main === undefined) throw new Error("moodmark: this SVG has no solid color to make a shape from.");
  const inUnits = (d: Float32Array) => d.map((v) => v * unit), body = inUnits(soften(field((i) => px[i * 4 + 3]! > 127), 40)), extra = inUnits(soften(field((i) => px[i * 4 + 3]! > 127 && ((px[i * 4]! << 16) | (px[i * 4 + 1]! << 8) | px[i * 4 + 2]!) !== main), 4)), read = (f: Float32Array, x: number, y: number) => at(f, x / unit + S / 2 - 0.5, hi + 1 - y / unit - 0.5);
  let R = 0; for (const v of body) R = Math.max(R, v); const fat = (o.fat ?? 0.8) / 1, raise = o.raise ?? 0.03, w = o.room ?? 0.1, half = (S / 2) * unit;
  const f = (x: number, y: number, z: number) => { const out = Math.max(0, Math.abs(x) - half + unit, y - tall * 1.04, -y - 0.02), d = read(body, x, y); let v = Math.hypot(Math.max(0, R - d), z / fat) - R + out; if (z > 0) v -= raise * ease(-0.015, 0.035, read(extra, x, y)); return o.more ? o.more(x, y, z, v) : v; };
  const p = await slowly(f, [-half - w, -w - 0.12, -R * fat - w - 0.25], [half + w, tall + w, R * fat + w + 0.35], tall / (o.cells ?? 66), true);
  for (let i = 0; i < p.pos.length / 3; i++) { const x = p.pos[i * 3]!, y = p.pos[i * 3 + 1]!, z = p.pos[i * 3 + 2]!; p.uv[i * 3] = (x / unit + S / 2) / S; p.uv[i * 3 + 1] = 1 - (hi + 1 - y / unit) / S; p.uv[i * 3 + 2] = !o.more || z > 0.12 && read(body, x, y) > 0.03 && Math.abs(Math.hypot(Math.max(0, R - read(body, x, y)), z / fat) - R) < raise + 0.05 ? 1 : 0; }
  const big = document.createElement("canvas"); big.width = big.height = 1024; const h = big.getContext("2d")!; h.fillStyle = `#${main.toString(16).padStart(6, "0")}`; h.drawImage(img, 0, 0, 1024, 1024);
  // Every color runs a little past its edge, so the rounded sides match the front. The corner keeps the main color.
  h.globalCompositeOperation = "destination-over"; for (let r = 2; r < 80; r *= 1.35) for (let a = 0; a < 12; a++) h.drawImage(img, Math.cos(a * 0.5236) * r, Math.sin(a * 0.5236) * r, 1024, 1024); h.fillRect(0, 0, 1024, 1024); h.globalCompositeOperation = "source-over"; h.fillRect(0, 1000, 24, 24); const map = new T.CanvasTexture(big); map.colorSpace = T.NoColorSpace; map.anisotropy = 8; return { piece: p, map, main: new T.Color(main) };
}
/** A stone about 2 × s wide, with flat broken faces. */
export function stone(s: number, k: number, flat = 0.7, square = 0): Piece { const cut = Array.from({ length: 11 }, () => ({ n: any(), d: span(0.62, 0.95) })); return skin((x, y, z) => { const X = x / s, Y = y / s / flat, Z = z / s; let v = square ? Math.max(Math.abs(X), Math.abs(Y), Math.abs(Z)) * 1.12 - 0.93 : Math.hypot(X, Y, Z) - 1; for (const c of cut) v = -blend(-v, -(X * c.n.x + Y * c.n.y + Z * c.n.z - c.d), 0.1); return (v + (fbm(X * 1.7 + k * 9, Y * 1.7, Z * 1.7, 4) - 0.5) * 0.22 + (fbm(X * 7 + k, Y * 7, Z * 7, 3) - 0.5) * 0.07) * s * flat; }, [-s * 1.2, -s * flat * 1.2, -s * 1.2], [s * 1.2, s * flat * 1.2, s * 1.2], s / 17); }
/** A cut block of w × h × d with chipped edges, centered. */
export function hewn(w: number, h: number, d: number, k: number, rough = 1): Piece { const step = clamp(Math.min(w, h, d) / 9, 0.022, 0.05); return skin((x, y, z) => { const r = 0.035, qx = Math.abs(x) - w / 2 + r, qy = Math.abs(y) - h / 2 + r, qz = Math.abs(z) - d / 2 + r, b = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r, edge = ease(-0.12, 0.02, (qx + qy + qz - Math.min(qx, qy, qz)) / 2); return b + rough * ((fbm(x * 3 + k * 7, y * 3, z * 3, 4) - 0.5) * 0.06 + (fbm(x * 13 + k, y * 13, z * 13, 2) - 0.5) * 0.022 + edge * Math.max(0, fbm(x * 5 + k * 3, y * 5, z * 5, 3) - 0.52) * 0.35); }, [-w / 2 - 0.1, -h / 2 - 0.1, -d / 2 - 0.1], [w / 2 + 0.1, h / 2 + 0.1, d / 2 + 0.1], step); }

// ---- plants -------------------------------------------------------------------------------
interface Bud { at: T.Vector3; up: number; kids: number; r: number; dir: T.Vector3 }
/** Grows wood towards the light: every point of light pulls the nearest twig until it is reached. */
export function grow(o: { tall: number; crowns: [x: number, y: number, z: number, r: number, flat?: number][]; trunks: [number, number, number][][]; lights: number; step: number; reach: number; kill: number; thin: number; thick: number; gnarl: number; leaf: number; leaves: number; bare?: number }) {
  const wood = piece(), leaves = piece(), buds: Bud[] = [], add = (at: T.Vector3, up: number, dir: T.Vector3) => { buds.push({ at, up, kids: 0, r: 0, dir }); if (up >= 0) buds[up]!.kids++; return buds.length - 1; };
  for (const pts of o.trunks) { const c = new T.CatmullRomCurve3(pts.map((p) => V(...p))), n = Math.ceil(c.getLength() / o.step); let up = -1, i0 = 0; /* A trunk that starts on another one grows out of it. */ buds.forEach((b, i) => { if (b.at.y > 0.05 && b.at.distanceTo(c.getPoint(0)) < o.step * 0.75) { up = i; i0 = 1; } }); for (let i = i0; i <= n; i++) up = add(c.getPoint(i / n), up, c.getTangent(i / n)); }
  const per = o.crowns.map((c) => c[3] ** 2), all = per.reduce((a, b) => a + b, 0), light: T.Vector3[] = []; o.crowns.forEach(([x, y, z, r, flat = 0.7], i) => { for (let k = 0; k < (o.lights * per[i]!) / all; k++) { const d = any(), q = r * Math.cbrt(span(0.12, 1)); const p = V(x + d.x * q, y + d.y * q * flat, z + d.z * q); if (fbm(p.x * 1.5 / r + 7, p.y * 1.9 / r, p.z * 1.5 / r, 3) > 0.40 + 0.22 * (q / r - 0.55)) light.push(p); } });
  // Each light remembers its nearest twig, so only new twigs have to be measured.
  const n = light.length, near = new Int32Array(n).fill(-1), gap = new Float32Array(n).fill(1e9), gone = new Uint8Array(n); let from = 0, left = n;
  for (let turn = 0; turn < 170 && left; turn++) {
    const to = buds.length, pull = new Map<number, T.Vector3>(); for (let k = 0; k < n; k++) { if (gone[k]) continue; const p = light[k]!; for (let i = from; i < to; i++) { const q = buds[i]!.at, x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, d = x * x + y * y + z * z; if (d < gap[k]!) { gap[k] = d; near[k] = i; } } if (gap[k]! < o.kill ** 2) { gone[k] = 1; left--; continue; } if (gap[k]! > o.reach ** 2 && turn > 25) continue; const i = near[k]!, v = pull.get(i) ?? V(); v.add(p.clone().sub(buds[i]!.at).normalize()); pull.set(i, v); }
    from = to; if (!pull.size) break; for (const [i, v] of pull) { if (buds[i]!.kids > 3) continue; const dir = v.normalize().add(any().multiplyScalar(o.gnarl)).addScaledVector(buds[i]!.dir, 0.55).normalize(); add(buds[i]!.at.clone().addScaledVector(dir, o.step), i, dir); }
    if (buds.length === to) break;
  }
  // A branch is as thick as everything it carries.
  for (let i = buds.length - 1; i >= 0; i--) { const b = buds[i]!; b.r = Math.max(o.thin, b.r ** (1 / 2.35)); if (b.up >= 0) buds[b.up]!.r += b.r ** 2.35; } const big = Math.max(...buds.map((b) => b.r)); for (const b of buds) b.r = o.thin + (b.r - o.thin) * ((o.thick - o.thin) / (big - o.thin));
  const main = new Int32Array(buds.length).fill(-1); buds.forEach((b, i) => { if (b.up >= 0 && (main[b.up]! < 0 || buds[main[b.up]!]!.r < b.r)) main[b.up] = i; });
  buds.forEach((b, i) => { if (b.up >= 0 && main[b.up] === i) return; const line = b.up >= 0 ? [buds[b.up]!, b] : [b]; for (let k = main[i]!; k >= 0; k = main[k]!) line.push(buds[k]!); if (line.length < 2) return; const low = b.up < 0 && b.at.y < 0.05, root = line[0]!, first = line[1]!.r, thick = Math.max(first, b.up < 0 ? root.r : 0), n = thick > 0.09 ? 16 : thick > 0.03 ? 8 : 4, base = wood.pos.length / 3, t = V(), s = V(0.3, 0.1, 1).normalize(), u = V(); let long = 0;
    line.forEach((q, j) => { const a = line[Math.max(0, j - 1)]!.at, c = line[Math.min(line.length - 1, j + 1)]!.at; t.subVectors(c, a).normalize(); s.addScaledVector(t, -s.dot(t)).normalize(); u.crossVectors(t, s); if (j) long += q.at.distanceTo(line[j - 1]!.at); const r0 = j ? q.r : Math.min(q.r, first), flare = low ? 1 + 0.55 * Math.exp(-long * 5) : 1; for (let k = 0; k <= n; k++) { const w = (k / n) * Math.PI * 2, twist = w + long * 0.9, lump = r0 > 0.03 ? 1 + 0.2 * Math.sin(twist * 3 + long * 1.1) + 0.13 * Math.sin(twist * 5 - long * 2.1) + (noise(Math.cos(w) * 2 + i, Math.sin(w) * 2, long * 5) - 0.5) * 0.3 : 1, r = r0 * lump * (1 + (flare - 1) * (0.6 + 0.8 * Math.max(0, Math.sin(w * 3 + 1)))), x = Math.cos(w), y = Math.sin(w); wood.pos.push(q.at.x + (s.x * x + u.x * y) * r, q.at.y + (s.y * x + u.y * y) * r, q.at.z + (s.z * x + u.z * y) * r); wood.uv.push((w / 6.2832) * 2 * Math.max(1, Math.round(thick * 5)), long * 0.62 + i * 0.37, 0); } if (j) for (let k = 0; k < n; k++) { const A = base + (j - 1) * (n + 1) + k; wood.ix.push(A, A + 1, A + n + 1, A + 1, A + n + 2, A + n + 1); } });
    // Close the thick end, for wood that lies about.
    if (b.up < 0) { const c = wood.pos.length / 3; wood.pos.push(root.at.x, root.at.y, root.at.z); wood.uv.push(0.5, i, 0); for (let k = 0; k < n; k++) wood.ix.push(c, base + k + 1, base + k); } });
  smooth(wood); const mid = V(); for (const c of o.crowns) mid.add(V(c[0], c[1], c[2])); mid.divideScalar(o.crowns.length);
  // Small leaves sit in turns along the youngest twigs.
  for (const b of buds) { if (b.up < 0 || b.r > o.thin * 2.3 || rnd() < (o.bare ?? 0)) continue; const crown = o.crowns.reduce((m, c) => (b.at.distanceTo(V(c[0], c[1], c[2])) / c[3] < b.at.distanceTo(V(m[0], m[1], m[2])) / m[3] ? c : m)), out = b.at.clone().sub(V(crown[0], crown[1] - crown[3] * 0.35, crown[2])).normalize(), many = b.kids ? o.leaves : o.leaves * 2; for (let k = 0; k < many; k++) { const side = any(); side.addScaledVector(b.dir, -side.dot(b.dir) * 0.6).normalize(); blade(leaves, b.at.clone().addScaledVector(b.dir, -o.step * rnd()), side.multiplyScalar(0.8).addScaledVector(b.dir, 0.55).add(V(0, 0.18, 0)).normalize(), out, o.leaf * span(0.65, 1.25)); } }
  return { wood, leaves };
}
/** One oval leaf with a fold along its middle. */
function blade(to: Piece, p: T.Vector3, d: T.Vector3, out: T.Vector3, size: number) { const s = d.clone().cross(any()).normalize(), f = s.clone().cross(d).normalize(); if (f.dot(out) < 0) f.negate(); const b = to.pos.length / 3, tint = rnd(), q = V(), n = V(), put = (a: number, w: number, h: number, side: number) => { q.copy(p).addScaledVector(d, a * size).addScaledVector(s, w * size).addScaledVector(f, h * size); n.copy(f).addScaledVector(s, side * 0.5).normalize().lerp(out, 0.4).normalize(); to.pos.push(q.x, q.y, q.z); to.nor.push(n.x, n.y, n.z); to.uv.push(a, tint, 0); }; put(0, 0, 0, 0); put(0.38, 0.21, 0.07, -1); put(0.42, 0, 0, 0); put(0.38, -0.21, 0.07, 1); put(0.75, 0.15, 0.02, -1); put(0.75, -0.15, 0.02, 1); put(1, 0, -0.09, 0); to.ix.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 1, b + 4, b + 2, b + 2, b + 4, b + 6, b + 2, b + 6, b + 5, b + 2, b + 5, b + 3); }
/** Thin blades of grass around a spot. */
export function tuft(to: Piece, x: number, y: number, z: number, s: number, n: number) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * s * 0.35, tint = rnd(), h = s * span(0.45, 1.1), lean = span(0.1, 0.6) * h, w = s * 0.028, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, dx = Math.cos(a + 0.6), dz = Math.sin(a + 0.6), b = to.pos.length / 3; for (let k = 0; k < 4; k++) { const u = k / 3, q = u * u * lean, W = w * (1 - u) + 0.0015; for (const e of [-1, 1]) { to.pos.push(px + dx * q - dz * W * e, y + h * (u - 0.12 * u * u), pz + dz * q + dx * W * e); to.nor.push(dx * 0.45, 0.85, dz * 0.45); to.uv.push(u, tint, 1); } if (k < 3) { const c = b + k * 2; to.ix.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } } } }
