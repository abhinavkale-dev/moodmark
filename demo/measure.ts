import { aside, type Kit } from "../src/aside";

export interface Measured { /** From the edge, in cells. Below 0 is inside. */ distance: Float32Array; /** Where the ink is, in pixels. */ trim: readonly [x0: number, y0: number, x1: number, y1: number] }
/** Fits a drawing into `n` by `n` cells and measures how far each is from its edge. It travels to a worker as text, so it can't use anything from outside. */
function measure(image: ImageBitmap, n: number, sheet: Kit["sheet"]): Measured {
  const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), NONE = 1e9;
  // Squared distance to the nearest seed (Felzenszwalb), down the columns, then along the rows.
  const spread = (field: Float64Array) => {
    for (let turn = 0; turn < 2; turn++) for (let line = 0; line < n; line++) {
      const from = turn ? line * n : line, step = turn ? 1 : n; let k = -1;
      for (let q = 0; q < n; q++) {
        const h = field[from + q * step]!; if (h >= NONE) continue; f[q] = h;
        let s = -Infinity; while (k >= 0) { const r = v[k]!; s = (h + q * q - f[r]! - r * r) / (2 * (q - r)); if (s > z[k]!) break; k--; }
        v[++k] = q; z[k] = k ? s : -Infinity; z[k + 1] = Infinity;
      }
      if (k < 0) continue;
      for (let q = 0, j = 0; q < n; q++) { while (z[j + 1]! < q) j++; const r = v[j]!; field[from + q * step] = (q - r) * (q - r) + f[r]!; }
    }
    return field;
  };
  const source = sheet(image.width, image.height); source.drawImage(image, 0, 0); const whole = source.getImageData(0, 0, image.width, image.height).data;
  let x0 = image.width, x1 = 0, y0 = image.height, y1 = 0; for (let y = 0, i = 3; y < image.height; y++) for (let x = 0; x < image.width; x++, i += 4) if (whole[i]! > 30) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; y1 = y + 1; }
  const w = x1 - x0, h = y1 - y0, fit = (n * 0.86) / Math.max(w, h), g = sheet(n, n); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(image, x0, y0, w, h, (n - w * fit) / 2, (n - h * fit) / 2, w * fit, h * fit);
  const { data } = g.getImageData(0, 0, n, n), out = new Float64Array(n * n), inside = new Float64Array(n * n), made = new Float32Array(n * n);
  for (let i = 0; i < made.length; i++) { const a = data[i * 4 + 3]! / 255, o = a < 0.5 ? 0.5 - a : 0, d = a > 0.5 ? a - 0.5 : 0; out[i] = a <= 0 ? NONE : o * o; inside[i] = a >= 1 ? NONE : d * d; }
  spread(out); spread(inside); for (let i = 0; i < made.length; i++) made[i] = Math.sqrt(out[i]!) - Math.sqrt(inside[i]!);
  return { distance: made, trim: [x0, y0, x1, y1] };
}

const work = aside((kit: Kit & { measure: typeof measure }, image: ImageBitmap, n: number) => kit.measure(image, n, kit.sheet), { measure }, undefined, 4);
/** `measure`, off to the side so the page keeps moving. */
export const measured = async (image: HTMLCanvasElement | HTMLImageElement, n: number) => work(await createImageBitmap(image), n);
