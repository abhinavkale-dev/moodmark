const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
const u24 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];
const u32 = (n: number) => [...u24(n), n >>> 24];

/** The picture data inside a single WebP file: ALPH and VP8, or VP8L. */
function picture(file: Uint8Array): Uint8Array[] {
  const view = new DataView(file.buffer, file.byteOffset), parts: Uint8Array[] = [];
  for (let at = 12; at + 8 <= file.length;) {
    const name = String.fromCharCode(...file.subarray(at, at + 4)), size = view.getUint32(at + 4, true), end = at + 8 + size + (size & 1);
    if (name === "ALPH" || name.startsWith("VP8") && name !== "VP8X") parts.push(file.subarray(at, end));
    at = end;
  }
  if (!parts.length) throw new Error("This browser can’t save WebP pictures. Use Chrome.");
  return parts;
}

/** Joins single WebP pictures into one that loops forever. */
export function animate(frames: Uint8Array[], size: number, delay: number): Uint8Array<ArrayBuffer> {
  const side = u24(size - 1), chunks: (number[] | Uint8Array)[] = [
    [...text("VP8X"), ...u32(10), 0x12, 0, 0, 0, ...side, ...side], // moves, see-through
    [...text("ANIM"), ...u32(6), 0, 0, 0, 0, 0, 0],
  ];
  for (const frame of frames) {
    const parts = picture(frame), length = parts.reduce((sum, p) => sum + p.length, 16);
    chunks.push([...text("ANMF"), ...u32(length), 0, 0, 0, 0, 0, 0, ...side, ...side, ...u24(delay), 2], ...parts); // 2: replaces the frame before
  }
  const total = chunks.reduce((sum, c) => sum + c.length, 0), out = new Uint8Array(12 + total);
  out.set([...text("RIFF"), ...u32(total + 4), ...text("WEBP")]);
  let at = 12;
  for (const chunk of chunks) { out.set(chunk, at); at += chunk.length; }
  return out;
}
