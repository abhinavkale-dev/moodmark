import type { Shape } from "../src/shape";
import { borrow } from "../src/shapes";

/** Anything that can be made solid: a drawing, a picture, or an emoji. */
export interface Thing { name: string; svg: string }

const draw = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${body}</svg>`;
export const LIBRARY: Thing[] = [
  { name: "Rocket", svg: draw('<path fill="#e8412f" d="M13 25 4 34v8l11-5zM35 25l9 9v8l-11-5z"/><path fill="#f4f1ea" d="M24 2c8 6 12 14 12 23 0 6-2 11-4 14H16c-2-3-4-8-4-14C12 16 16 8 24 2z"/><path fill="#e8412f" d="M24 2c4 3 7 6.500 9 10.500H15C17 8.500 20 5 24 2z"/><circle cx="24" cy="22" r="5.500" fill="#2f6bff"/><path fill="#ffb020" d="M18 41h12l-6 6z"/>') },
  { name: "Parcel", svg: draw('<rect x="4" y="12" width="40" height="32" rx="4" fill="#c98a4b"/><path fill="#b27437" d="M8 5h32l4 9H4z"/><path fill="#f3d9a4" d="M20 5h8l1 9v11l-5-3-5 3V14z"/><rect x="29" y="34" width="10" height="5" rx="1.500" fill="#fff4dd"/>') },
  { name: "Coffee", svg: draw('<path fill="none" stroke="#fff" stroke-width="5" d="M35 19h3a6 6 0 0 1 0 13h-4"/><path fill="#fff" d="M6 14h31v17c0 7-5 12-12 12h-7C11 43 6 38 6 31z"/><path fill="#6b3a1e" d="M9.500 14h24v6h-24z"/><path fill="none" stroke="#d9c7b4" stroke-width="3" stroke-linecap="round" d="M16 3v6M24 3v6"/>') },
  { name: "Shoe", svg: draw('<path fill="#ff4d6d" d="M4 12c4 3 9 3 13 0l3-1 9 11c3 3 8 4 12 5 3 1 4 4 4 8H4z"/><path fill="#fff" d="M3 33h42v3a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" d="m21 21 5-4M25 26l5-4"/>') },
  { name: "House", svg: draw('<path fill="#f6d06b" d="M8 21h32v23H8z"/><path fill="#d6452f" d="M24 3 47 24H1z"/><path fill="#7a3b1c" d="M20 30h8v14h-8z"/><path fill="#8fd0ff" d="M12 27h5v6h-5zM31 27h5v6h-5z"/>') },
  { name: "Phone", svg: draw('<rect x="11" y="2" width="26" height="44" rx="6" fill="#22262e"/><rect x="14" y="7" width="20" height="33" rx="2" fill="#4f8dff"/><path fill="#fff" d="M18 13h12v4H18zM18 21h12v4H18z"/><circle cx="24" cy="43" r="1.500" fill="#8b93a3"/>') },
  { name: "Coin", svg: draw('<circle cx="24" cy="24" r="21" fill="#ffc22e"/><circle cx="24" cy="24" r="15" fill="#f09d0f"/><path fill="#ffe08a" d="m24 13 3 7.500 8 .500-6 5 2 8-7-4.500-7 4.500 2-8-6-5 8-.500z"/>') },
  { name: "Van", svg: draw('<path fill="#2aa889" d="M2 13a4 4 0 0 1 4-4h22v27H2z"/><path fill="#1d7f68" d="M28 16h8a4 4 0 0 1 3.400 1.900L46 28v8H28z"/><path fill="#d6f1ff" d="M31 19h4.500l5 8H31z"/><path fill="#fff" d="M7 15h15v5H7z"/><g fill="#22262e"><circle cx="12" cy="37" r="6"/><circle cx="36" cy="37" r="6"/></g><g fill="#c9ced6"><circle cx="12" cy="37" r="2.500"/><circle cx="36" cy="37" r="2.500"/></g>') },
  { name: "Trophy", svg: draw('<path fill="none" stroke="#e59a12" stroke-width="4" d="M13 10H5c0 9 4 13 10 14M35 10h8c0 9-4 13-10 14"/><path fill="#ffc22e" d="M11 4h26v13c0 8-5 14-10 15v5h7v7H14v-7h7v-5c-5-1-10-7-10-15z"/>') },
  { name: "Bulb", svg: draw('<path fill="#ffd83d" d="M24 2a16 16 0 0 1 9 29c-2 1.500-2 3-2 5H17c0-2 0-3.500-2-5A16 16 0 0 1 24 2z"/><path fill="#8a93a5" d="M17 37h14v4a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z"/><path fill="none" stroke="#fff6c9" stroke-width="3" stroke-linecap="round" d="M15 18a9 9 0 0 1 8-8"/>') },
  { name: "Plant", svg: draw('<path fill="#cf6a3c" d="M11 28h26l-3 14a4 4 0 0 1-4 3H18a4 4 0 0 1-4-3z"/><path fill="#2f9e5b" d="M23 28C22 15 15 8 4 8c0 12 7 19 19 20z"/><path fill="#6cc04a" d="M25 28C25 13 32 4 44 3c1 14-6 23-19 25z"/>') },
  { name: "Sun", svg: draw(`<g fill="#ffab1f"><circle cx="24" cy="24" r="11"/>${Array.from({ length: 8 }, (_, i) => `<rect x="21" y="1" width="6" height="9" rx="3" transform="rotate(${i * 45} 24 24)"/>`).join("")}</g>`) },
  { name: "Cloud", svg: draw('<path fill="#fff" d="M14 40a11 11 0 0 1-1-22 14 14 0 0 1 26-1 11.500 11.500 0 0 1-3 23z"/>') },
];
export const thing = (name: string) => { const found = LIBRARY.find((one) => one.name === name); if (!found) throw new Error(`No thing called ${name}`); return found; };

const paper = (w: number, h: number) => { const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }); return { canvas, g: canvas.getContext("2d")! }; };
const wrap = (canvas: HTMLCanvasElement) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas.width} ${canvas.height}"><image width="${canvas.width}" height="${canvas.height}" href="${canvas.toDataURL()}"/></svg>`;

export const FACE = (size: number) => `800 ${size}px Inter, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
export const isEmoji = (letter: string) => /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|\uFE0F/u.test(letter);
export interface Glyph { svg: string; /** Where its ink sits, for a 1px font: from the pen and the baseline. */ left: number; top: number; w: number; h: number; next: number }
const glyphs = new Map<string, Glyph | null>();
/** One letter or emoji as a drawing. Null for a space. */
export function glyph(letter: string, color: string): Glyph | null {
  const key = color + letter;
  if (!glyphs.has(key)) {
    const ruler = paper(1, 1).g;
    ruler.font = FACE(400);
    const m = ruler.measureText(letter), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const side = Math.max(1, Math.ceil(Math.max(w, h))) + 24, { canvas, g } = paper(side, side);
    g.font = FACE(400); g.fillStyle = color;
    if (letter.trim()) g.fillText(letter, (side - w) / 2 + m.actualBoundingBoxLeft, (side - h) / 2 + m.actualBoundingBoxAscent);
    glyphs.set(key, letter.trim() ? { svg: wrap(canvas), left: -m.actualBoundingBoxLeft / 400, top: -m.actualBoundingBoxAscent / 400, w: w / 400, h: h / 400, next: m.width / 400 } : null);
  }
  return glyphs.get(key)!;
}
export const letters = (text: string) => [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((part) => part.segment);

/** A file someone picked: an SVG as it is, or any picture. Photos without see-through parts become rounded cards. */
export async function readThing(file: File): Promise<Thing> {
  const name = file.name.replace(/\.[^.]*$/, "");
  if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) return { name, svg: await file.text() };
  let image: ImageBitmap;
  try { image = await createImageBitmap(file); } catch { throw new Error("That file isn’t a picture this browser can open. Try an SVG, PNG or JPG."); }
  const scale = Math.min(1, 900 / Math.max(image.width, image.height)), { canvas, g } = paper(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
  g.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = g.getImageData(0, 0, canvas.width, canvas.height);
  let holes = 0;
  for (let at = 3; at < data.length; at += 4) if (data[at]! < 128) holes++;
  if (holes < data.length / 400) {
    g.globalCompositeOperation = "destination-in";
    g.beginPath(); g.roundRect(0, 0, canvas.width, canvas.height, Math.min(canvas.width, canvas.height) * 0.07); g.fill();
  }
  return { name, svg: wrap(canvas) };
}

const held = new Map<string, ReturnType<typeof borrow>>(), ready = new Map<string, Shape>();
/** Shapes a drawing once and keeps it. */
export async function shape(svg: string): Promise<Shape> {
  let kept = held.get(svg);
  if (!kept) held.set(svg, (kept = borrow(svg, "#16181d")));
  try { const made = await kept.shape; ready.set(svg, made); return made; } catch (error) { held.delete(svg); throw error; }
}
/** Frees what `needs` doesn't list, once there is a lot. */
export function tidy(needs: string[]) { if (held.size > 70) for (const [svg, kept] of held) if (ready.has(svg) && !needs.includes(svg)) { kept.free(); held.delete(svg); ready.delete(svg); } }
export const shaped = (svg: string) => ready.get(svg);
/** Someone asked for this shape, ready or not. */
export const shaping = (svg: string) => held.has(svg);
