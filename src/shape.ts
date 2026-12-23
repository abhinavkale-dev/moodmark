/** Texture cells per side. Distances are measured at twice this, then averaged down. */
export const N = 384;
const M = N * 2;
/** World units covered by the texture. The shader uses the same number. */
const SPAN = 2.5;
const FAR = 1e9;

export interface Shape {
  image: HTMLImageElement;
  distance: Float32Array;
  color: Uint8Array;
  wide: boolean;
  depth: number;
  /** Half sizes of the soft body, then the bevel radius. */
  form: [number, number, number, number];
}

const pause = () => new Promise<void>((done) => setTimeout(done));

// Squared distance to the nearest seed and that seed's index (Felzenszwalb). Seeds carry part-covered edges.
async function nearest(seed: Float64Array): Promise<[Float64Array, Int32Array]> {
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
    for (let q = 0; q < M; q++) f[q] = seed[q * M + x];
    envelope();
    for (let q = 0, k = 0; q < M; q++) { while (z[k + 1] < q) k++; dist[q * M + x] = (q - v[k]) ** 2 + f[v[k]]; from[q * M + x] = v[k] * M + x; }
  }
  await pause();
  const row = new Int32Array(M);
  for (let y = 0; y < M; y++) {
    for (let q = 0; q < M; q++) { f[q] = dist[y * M + q]; row[q] = from[y * M + q]; }
    envelope();
    for (let q = 0, k = 0; q < M; q++) { while (z[k + 1] < q) k++; dist[y * M + q] = (q - v[k]) ** 2 + f[v[k]]; from[y * M + q] = row[v[k]]; }
  }
  await pause();
  return [dist, from];
}

function blur(source: Float32Array, channels: number, sigma: number): Float32Array {
  const r = Math.ceil(sigma * 2.5), last = N - 1;
  const kernel = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const total = kernel.reduce((a, b) => a + b);
  let input = source;
  for (const across of [true, false]) {
    const output = new Float32Array(input.length);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < channels; c++) {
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

// Loading the SVG as an image means scripts inside it never run.
async function rasterize(svg: string, color: string): Promise<HTMLImageElement> {
  let text = svg.trim();
  if (!/<svg[^>]*\sxmlns=/.test(text)) text = text.replace(/<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
  const doc = new DOMParser().parseFromString(text, "image/svg+xml"), root = doc.documentElement as unknown as SVGSVGElement;
  if (root.nodeName !== "svg" || doc.querySelector("parsererror")) throw new Error("moodmark: that isn't a valid SVG.");
  const box = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number) ?? [0, 0, parseFloat(root.getAttribute("width") ?? ""), parseFloat(root.getAttribute("height") ?? "")];
  if (!(box[2] > 0 && box[3] > 0)) throw new Error("moodmark: this SVG needs a viewBox, or a width and height.");
  const scale = M / Math.max(box[2], box[3]);
  root.setAttribute("viewBox", box.join(" "));
  root.setAttribute("width", String(box[2] * scale));
  root.setAttribute("height", String(box[3] * scale));
  if (!root.style.color) root.style.color = color;
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" })), image = new Image();
  image.src = url;
  try { await image.decode(); } catch { throw new Error("moodmark: the browser couldn't draw this SVG."); } finally { URL.revokeObjectURL(url); }
  return image;
}

export async function readShape(svg: string, color: string): Promise<Shape> {
  const image = await rasterize(svg, color), canvas = document.createElement("canvas"), g = canvas.getContext("2d", { willReadFrequently: true })!;
  canvas.width = canvas.height = M;
  g.drawImage(image, 0, 0);
  const seen = g.getImageData(0, 0, M, M).data;
  let x0 = M, y0 = M, x1 = -1, y1 = -1;
  for (let i = 0; i < M * M; i++) if (seen[i * 4 + 3] > 100) { const x = i % M, y = (i / M) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) throw new Error("moodmark: nothing visible in this SVG.");

  const w = x1 - x0 + 1, h = y1 - y0 + 1, wide = w / h > 1.9, unit = SPAN / M;
  const fit = ((wide ? 1.96 : 1.56) / unit) * Math.min(1 / Math.max(w, h), 1.4 / Math.hypot(w, h));
  g.clearRect(0, 0, M, M);
  g.imageSmoothingQuality = "high";
  g.drawImage(image, M / 2 - (x0 + w / 2) * fit, M / 2 - (y0 + h / 2) * fit, image.width * fit, image.height * fit);
  const pixels = g.getImageData(0, 0, M, M).data;

  const outside = new Float64Array(M * M), inside = new Float64Array(M * M), solid = new Float64Array(M * M);
  for (let i = 0; i < M * M; i++) {
    const a = pixels[i * 4 + 3] / 255;
    outside[i] = a <= 0 ? FAR : Math.max(0, 0.5 - a) ** 2;
    inside[i] = a >= 1 ? FAR : Math.max(0, a - 0.5) ** 2;
    solid[i] = a > 0.92 ? 0 : FAR;
  }
  const [toLogo] = await nearest(outside), [toGap] = await nearest(inside), [, source] = await nearest(solid.includes(0) ? solid : outside);

  let distance: Float32Array = new Float32Array(N * N), color3: Float32Array = new Float32Array(N * N * 3), thick = 0;
  for (let i = 0; i < M * M; i++) {
    const d = (Math.sqrt(toLogo[i]) - Math.sqrt(toGap[i])) * unit, o = ((i / M) >> 1) * N + ((i % M) >> 1);
    distance[o] += d / 4;
    thick = Math.max(thick, -d);
    for (let c = 0; c < 3; c++) color3[o * 3 + c] += pixels[source[i] * 4 + c] / 4;
  }
  await pause();
  const grow = Math.max(0, 0.024 - thick); // hairlines get enough body to catch light
  distance = blur(distance.map((d) => d - grow), 1, 1.6);
  color3 = blur(color3, 3, 1.1);

  const tall = Math.max(0.2, h * fit * unit * 0.6);
  return {
    image, distance, color: Uint8Array.from(color3, (v) => Math.min(255, v)), wide,
    depth: Math.min(0.2, 0.055 + thick * 0.75),
    form: [Math.min(0.9, Math.max(0.6, w * fit * unit * 0.4)), wide ? tall : 0.6, wide ? tall : 0.6, Math.min(0.075, Math.max(0.018, thick * 0.9))],
  };
}
