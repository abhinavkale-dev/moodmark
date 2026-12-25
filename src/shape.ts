import { aside, type Kit } from "./aside.js";

/** Texture cells per side. Distances are measured at twice this, then averaged down. */
export const N = 384;
const M = N * 2;
/** World units covered by the texture. The shader uses the same number. */
const SPAN = 2.5;
const SVG = "http://www.w3.org/2000/svg";
/** Parts more see-through than this are left out. */
const FAINT = 0.12;

export interface Shape {
  image: HTMLImageElement;
  distance: Float32Array;
  color: Uint8Array;
  /** The logo's main color, 0 to 1. The tick wears it. */
  ink: [number, number, number];
  wide: boolean;
  depth: number;
  /** Half sizes of the soft body, then the bevel radius. */
  form: [number, number, number, number];
}

// Lets the page draw between slices of work, so shaping a logo never freezes it. A hidden tab has nothing to draw, and the timer covers one that gets hidden midway.
let sliced = 0, slice = 40, first = true; // the first logo has nothing moving to protect, so it hurries
const pause = async () => {
  if (document.hidden || performance.now() - sliced < slice) return;
  const asked = performance.now();
  await new Promise<void>((done) => { const timer = setTimeout(done, 50); requestAnimationFrame(() => { clearTimeout(timer); setTimeout(done); }); });
  if (performance.now() - sliced <= slice) return;
  sliced = performance.now();
  if (!first) slice = Math.min(40, Math.max(9, (sliced - asked) * 0.8)); // slow frames leave room for more work in each
};
// Two logos at a time, so they don't all crowd into the same frame. Newest first: it's the one someone just asked for.
const queue: (() => Promise<void>)[] = [];
let shaping = 0;

// Squared distance to the nearest seed and that seed's index (Felzenszwalb). Seeds carry part-covered edges.
async function nearest(seed: Float64Array, M: number, pause: Kit["pause"]): Promise<[Float64Array, Int32Array]> {
  const dist = new Float64Array(M * M), from = new Int32Array(M * M);
  const f = new Float64Array(M), v = new Int32Array(M), z = new Float64Array(M + 1);
  const envelope = () => {
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < M; q++) {
      let s: number;
      do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * (q - r)); } while (s <= z[k] && --k > -1);
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
  };
  for (let x = 0; x < M; x++) {
    if (!(x & 31)) await pause();
    for (let q = 0; q < M; q++) f[q] = seed[q * M + x];
    envelope();
    for (let q = 0, k = 0; q < M; q++) { while (z[k + 1] < q) k++; dist[q * M + x] = (q - v[k]) ** 2 + f[v[k]]; from[q * M + x] = v[k] * M + x; }
  }
  await pause();
  const row = new Int32Array(M);
  for (let y = 0; y < M; y++) {
    if (!(y & 31)) await pause();
    for (let q = 0; q < M; q++) { f[q] = dist[y * M + q]; row[q] = from[y * M + q]; }
    envelope();
    for (let q = 0, k = 0; q < M; q++) { while (z[k + 1] < q) k++; dist[y * M + q] = (q - v[k]) ** 2 + f[v[k]]; from[y * M + q] = row[v[k]]; }
  }
  await pause();
  return [dist, from];
}

async function blur(source: Float32Array, channels: number, sigma: number, N: number, pause: Kit["pause"]): Promise<Float32Array> {
  const r = Math.ceil(sigma * 2.5), last = N - 1;
  const kernel = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const total = kernel.reduce((a, b) => a + b);
  let input = source;
  for (const across of [true, false]) {
    const output = new Float32Array(input.length);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < channels; c++) {
      if (!(y & 15) && !x && !c) await pause();
      let sum = 0;
      for (let j = -r; j <= r; j++) {
        const X = across ? Math.min(last, Math.max(0, x + j)) : x, Y = across ? y : Math.min(last, Math.max(0, y + j));
        sum += input[(Y * N + X) * channels + c] * kernel[j + r];
      }
      output[(y * N + x) * channels + c] = sum / total;
    }
    input = output;
  }
  return input;
}

/** The heavy part: from a flat drawing's pixels to how far everything is from its edge, and in what color. */
async function solidify(kit: Kit & { nearest: typeof nearest; blur: typeof blur }, pixels: Uint8ClampedArray, peak: number, M: number, unit: number, faint: number) {
  const N = M / 2, { pause } = kit;
  // See-through parts become solid, in the tint they'd have on white. Edges are see-through too, but never flat.
  const alpha = (i: number) => pixels[i * 4 + 3] / peak, flat = (i: number) => { const a = alpha(i); return a > faint && [4, -4, 4 * M, -4 * M].every((step) => Math.abs(alpha(i + step) - a) < 0.03); };
  let veiled = 0;
  for (let i = 0; i < M * M; i++) if (alpha(i) < 0.92 && flat(i)) veiled++;
  const lift = veiled > 200 ? 0.5 / faint : 1, tint = (i: number) => (lift > 1 || peak < 235 ? pixels[i * 4 + 3] / 255 : 1);

  await pause();
  const outside = new Float64Array(M * M), inside = new Float64Array(M * M), solid = new Float64Array(M * M);
  for (let i = 0; i < M * M; i++) {
    const a = Math.min(1, alpha(i) * lift);
    outside[i] = a <= 0 ? 1e9 : Math.max(0, 0.5 - a) ** 2;
    inside[i] = a >= 1 ? 1e9 : Math.max(0, a - 0.5) ** 2;
    solid[i] = alpha(i) > 0.92 || (lift > 1 && flat(i)) ? 0 : 1e9;
  }
  const [toLogo] = await kit.nearest(outside, M, pause), [toGap] = await kit.nearest(inside, M, pause), [, source] = await kit.nearest(solid.includes(0) ? solid : outside, M, pause);

  let distance: Float32Array = new Float32Array(N * N), color3: Float32Array = new Float32Array(N * N * 3), thick = 0;
  for (let i = 0; i < M * M; i++) {
    const d = (Math.sqrt(toLogo[i]) - Math.sqrt(toGap[i])) * unit, o = ((i / M) >> 1) * N + ((i % M) >> 1);
    distance[o] += d / 4;
    thick = Math.max(thick, -d);
    for (let c = 0; c < 3; c++) color3[o * 3 + c] += (255 - (255 - pixels[source[i] * 4 + c]) * tint(source[i])) / 4;
  }
  await pause();
  const grow = Math.max(0, 0.024 - thick); // hairlines get enough body to catch light
  distance = await kit.blur(distance.map((d) => d - grow), 1, 1.6, N, pause);
  color3 = await kit.blur(color3, 3, 1.1, N, pause);

  // The average of the most common color, so a face or a pattern never ends up on the tick.
  const bins = new Map<number, [count: number, r: number, g: number, b: number]>();
  for (let i = 0; i < N * N; i++) if (distance[i] < 0) {
    const [r, g, b] = color3.subarray(i * 3, i * 3 + 3), key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5), bin = bins.get(key) ?? [0, 0, 0, 0];
    bins.set(key, [bin[0] + 1, bin[1] + r, bin[2] + g, bin[3] + b]);
  }
  const [count, ...sums] = [...bins.values()].reduce((a, b) => (b[0] > a[0] ? b : a), [1, 128, 128, 128]);
  return { distance, color: Uint8Array.from(color3, (v) => Math.min(255, v)), ink: sums.map((sum) => Math.min(1, sum / count / 255)) as Shape["ink"], thick };
}
const solid = aside(solidify, { nearest, blur }, pause);

// Strict first, then the way web pages read SVG, which forgives missing namespaces, HTML entities and stray text.
function parse(text: string): SVGSVGElement {
  const read = new DOMParser(), strict = read.parseFromString(text.trim(), "image/svg+xml");
  const root = strict.querySelector("parsererror") || strict.documentElement.namespaceURI !== SVG ? read.parseFromString(text, "text/html").querySelector("svg") : strict.documentElement;
  if (root?.localName !== "svg") throw new Error("moodmark: that isn't a valid SVG.");
  return root as unknown as SVGSVGElement;
}

// The solid makes its own shadow, and an animated logo may start out invisible.
function settle(root: SVGSVGElement) {
  root.querySelectorAll("animate, animateTransform, animateMotion, set").forEach((el) => el.remove());
  for (const filter of root.querySelectorAll("filter")) if (filter.querySelector("feDropShadow, feOffset")) filter.replaceChildren(filter.ownerDocument.createElementNS(SVG, "feOffset"));
  const style = root.ownerDocument.createElementNS(SVG, "style");
  style.textContent = "*{animation:none!important}";
  root.append(style);
}

type Box = [x: number, y: number, w: number, h: number];
function size(root: SVGSVGElement): Box {
  const box = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number) ?? [0, 0, ...["width", "height"].map((side) => { const v = root.getAttribute(side) ?? ""; return v.endsWith("%") ? 0 : parseFloat(v); })];
  return box[2] > 0 && box[3] > 0 ? (box as Box) : [0, 0, 2048, 2048]; // no size given, so look over a large area
}

// Loading the SVG as an image means scripts inside it never run.
async function rasterize(root: SVGSVGElement, box: Box): Promise<HTMLImageElement> {
  const scale = M / Math.max(box[2], box[3]);
  root.setAttribute("viewBox", box.join(" "));
  root.setAttribute("width", String(box[2] * scale));
  root.setAttribute("height", String(box[3] * scale));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" })), image = new Image();
  image.src = url;
  try { await image.decode(); } catch { throw new Error("moodmark: the browser couldn't draw this SVG."); } finally { URL.revokeObjectURL(url); }
  return image;
}

export async function readShape(svg: string, color: string): Promise<Shape> {
  const shape = new Promise<Shape>((done, fail) => queue.push(() => shapeOf(svg, color).then(done, fail)));
  if (shaping < 2) {
    shaping++;
    void (async () => { for (let job; (job = queue.pop()); first = false) await job(); shaping--; })();
  }
  return shape;
}

async function shapeOf(svg: string, color: string): Promise<Shape> {
  const root = parse(svg), canvas = document.createElement("canvas"), g = canvas.getContext("2d", { willReadFrequently: true })!;
  settle(root);
  if (!root.style.color) root.style.color = color;
  canvas.width = canvas.height = M;
  let box = size(root), image: HTMLImageElement, peak: number, x0: number, y0: number, x1: number, y1: number;
  for (let look = 0; ; look++) {
    image = await rasterize(root, box);
    await pause();
    g.clearRect(0, 0, M, M);
    g.drawImage(image, 0, 0);
    const seen = g.getImageData(0, 0, M, M).data;
    peak = 0; x0 = y0 = M; x1 = y1 = -1;
    for (let i = 3; i < seen.length; i += 4) peak = Math.max(peak, seen[i]);
    if (peak < 8) throw new Error("moodmark: nothing visible in this SVG.");
    for (let i = 0; i < M * M; i++) if (seen[i * 4 + 3] > peak * FAINT) { const x = i % M, y = (i / M) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (look > 1 || Math.max(x1 - x0, y1 - y0) > M / 3) break;
    const cell = Math.max(box[2], box[3]) / M; // small in its canvas: look again, closer
    box = [box[0] + (x0 - 2) * cell, box[1] + (y0 - 2) * cell, (x1 - x0 + 5) * cell, (y1 - y0 + 5) * cell];
  }

  const w = x1 - x0 + 1, h = y1 - y0 + 1, wide = w / h > 1.9, unit = SPAN / M;
  const fit = ((wide ? 1.96 : 1.56) / unit) * Math.min(1 / Math.max(w, h), 1.4 / Math.hypot(w, h));
  g.clearRect(0, 0, M, M);
  g.imageSmoothingQuality = "high";
  g.drawImage(image, M / 2 - (x0 + w / 2) * fit, M / 2 - (y0 + h / 2) * fit, image.width * fit, image.height * fit);
  await pause();
  const pixels = g.getImageData(0, 0, M, M).data;

  const { distance, color: paint, ink, thick } = await solid(pixels, peak, M, unit, FAINT);
  const tall = Math.max(0.2, h * fit * unit * 0.6);
  return {
    image, distance, color: paint, wide, ink,
    depth: Math.min(0.2, 0.055 + thick * 0.75),
    form: [Math.min(0.9, Math.max(0.6, w * fit * unit * 0.4)), wide ? tall : 0.6, wide ? tall : 0.6, Math.min(0.075, Math.max(0.018, thick * 0.9))],
  };
}
