import { N } from "./shape.js";

/** Meters in one cell of an outline. */
export const UNIT = 2.5 / N;
/** Squared distance to the nearest seed (Felzenszwalb). */
export function spread(field: Float64Array, nearest?: Int32Array) {
  const f = new Float64Array(N), who = new Int32Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  for (const [to, along] of [[1, N], [N, 1]] as const) for (let line = 0; line < N; line++) {
    for (let q = 0; q < N; q++) { f[q] = field[line * to + q * along]!; if (nearest) who[q] = nearest[line * to + q * along]!; }
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < N; q++) { let s: number; do { const r = v[k]!; s = (f[q]! + q * q - f[r]! - r * r) / (2 * (q - r)); } while (s <= z[k]! && --k > -1); v[++k] = q; z[k] = s; z[k + 1] = Infinity; }
    k = 0; for (let q = 0; q < N; q++) { while (z[k + 1]! < q) k++; field[line * to + q * along] = (q - v[k]!) ** 2 + f[v[k]!]!; if (nearest) nearest[line * to + q * along] = who[v[k]!]!; }
  }
  return field;
}

/** Distance to a path in a 100 by 100 box, measured to the curve itself, so spun and polished sides have no ridges. Below 0 is inside. Knows absolute M, L, Q, C and Z. */
export function trace(path: string, paper: CanvasRenderingContext2D): Float32Array {
  const k = 1 / (50 * UNIT), off = N / 2 - 50 * k, xs: number[] = [], ys: number[] = [], ends: number[] = []; let x0 = 0, y0 = 0, mx = 0, my = 0;
  const curve = (p: number[]) => { let long = 0; for (let i = 2; i < p.length; i += 2) long += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); const n = Math.ceil(long * k * 1.5); for (let i = 0; i < n; i++) { const q = p.slice(), t = i / n; for (let m = q.length - 2; m > 0; m -= 2) for (let j = 0; j < m; j++) q[j]! += (q[j + 2]! - q[j]!) * t; xs.push(q[0]! * k + off); ys.push(q[1]! * k + off); } [x0, y0] = p.slice(-2) as [number, number]; };
  for (const [, letter, rest] of path.matchAll(/([a-z])([^a-z]*)/gi)) {
    const v = rest!.match(/-?[\d.]+/g)?.map(Number) ?? [], step = { M: 2, L: 2, Q: 4, C: 6 }[letter!];
    if (letter === "M") { [mx, my] = [x0, y0] = v as [number, number]; } else if (letter === "Z") { curve([x0, y0, mx, my]); ends.push(xs.length); } else if (step) for (let i = 0; i < v.length; i += step) curve([x0, y0, ...v.slice(i, i + step)]); else throw new Error(`moodmark: can't read "${letter}" in this outline.`);
  }
  const next = Int32Array.from(xs, (_, i) => i + 1), last = new Int32Array(xs.length); ends.forEach((end, i) => { next[end - 1] = ends[i - 1] ?? 0; }); next.forEach((to, i) => { last[to] = i; });
  const field = new Float64Array(N * N).fill(1e9), nearest = new Int32Array(N * N); xs.forEach((x, i) => { const at = Math.floor(ys[i]!) * N + Math.floor(x); field[at] = 0; nearest[at] = i; }); spread(field, nearest);
  paper.setTransform(1, 0, 0, 1, 0, 0); paper.clearRect(0, 0, N, N); paper.setTransform(k, 0, 0, k, off, off); paper.fill(new Path2D(path)); const { data } = paper.getImageData(0, 0, N, N);
  const out = new Float32Array(N * N);
  for (let i = 0; i < out.length; i++) {
    const x = (i % N) + 0.5, y = ((i / N) | 0) + 0.5; let best = 1e9, side = data[i * 4 + 3]! < 127.5 ? 1 : -1, a = nearest[i]!;
    // Away from the edge the closest point on it is close enough.
    if (field[i]! > 100) { const px = x - xs[a]!, py = y - ys[a]!; out[i] = Math.sqrt(px * px + py * py) * side * UNIT; continue; }
    for (let j = 0; j < 4; j++) a = last[a]!;
    for (let j = 0; j < 8; j++) { const b = next[a]!, dx = xs[b]! - xs[a]!, dy = ys[b]! - ys[a]!, px = x - xs[a]!, py = y - ys[a]!, u = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1))), ex = px - dx * u, ey = py - dy * u; best = Math.min(best, ex * ex + ey * ey); a = b; }
    out[i] = Math.sqrt(best) * side * UNIT;
  }
  // Right at the edge the painted side can be off by a hair, so the sign follows the neighbors on either side.
  for (let i = N + 1; i < out.length - N - 1; i++) { const d = out[i]!; if (Math.abs(d) < UNIT * 0.35) { const flat = ((out[i - 1]! + out[i + 1]! + out[i - N]! + out[i + N]!) / 4); if (Math.abs(-d - flat) < Math.abs(d - flat)) out[i] = -d; } }
  return out;
}
