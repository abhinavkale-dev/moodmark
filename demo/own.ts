import { borrow } from "../src/shapes.js";

const KEY = "moodmark-logo";
export type Own = { svg: string; name: string };

/** The visitor's logo, kept while this tab is open so it follows them from page to page. */
export const recall = (): Own | undefined => { try { return JSON.parse(sessionStorage.getItem(KEY)!) ?? undefined; } catch { return undefined; } };
export const forget = () => { try { sessionStorage.removeItem(KEY); } catch { /* storage is blocked, so nothing was kept */ } };
const keep = (own: Own) => { try { sessionStorage.setItem(KEY, JSON.stringify(own)); } catch { /* too big or blocked: it just won't follow */ } };

const linear = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Page colours that suit a logo: a pale tint of a dark one, a deep opposite for a light one. Throws when the SVG can't be read. */
export async function colorsFor(svg: string): Promise<{ bg: string; ink: string }> {
  const logo = borrow(svg, "#16181d");
  try {
    const { distance, color } = await logo.shape;
    let n = 0, light = 0, chroma = 0, x = 0, y = 0;
    for (let i = 0; i < distance.length; i += 7) {
      if (distance[i]! > 0) continue;
      const r = linear(color[i * 3]!), g = linear(color[i * 3 + 1]!), b = linear(color[i * 3 + 2]!);
      const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0815 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
      const A = 1.978 * l - 2.4286 * m + 0.4506 * s, B = 0.0259 * l + 0.7828 * m - 0.8087 * s, c = Math.hypot(A, B);
      n++; light += 0.2105 * l + 0.7936 * m - 0.0041 * s; chroma += c; x += A * c; y += B * c;
    }
    const pale = light / n < 0.72, grey = chroma / n < 0.03, own = (Math.atan2(y, x) * 180) / Math.PI;
    const hue = Math.round((grey ? (pale ? 250 : 210) : pale ? own : own + 180) + 360) % 360;
    return pale ? { bg: `oklch(0.91 ${grey ? 0.012 : 0.055} ${hue})`, ink: `oklch(0.25 ${grey ? 0.01 : 0.06} ${hue})` } : { bg: `oklch(0.38 0.08 ${hue})`, ink: "#fff" };
  } finally { logo.free(); }
}

export const plain = (error: unknown) => (error as Error).message.replace("moodmark: ", "").replace(/^./, (c) => c.toUpperCase());

/** Takes a logo from the button, a drop anywhere or a paste. `use` should throw when it can't show the logo. */
export function takeLogo(button: HTMLElement, zone: HTMLElement, use: (own: Own) => Promise<void>, refuse: (message: string) => void) {
  const input = Object.assign(document.createElement("input"), { type: "file", accept: ".svg,image/svg+xml", hidden: true, id: "file" });
  button.after(input);
  const take = async (svg: string, name: string) => {
    try {
      if (!/<([\w-]+:)?svg[\s>]/i.test(svg)) throw new Error("That isn’t an SVG. Export your logo as SVG from Figma or Illustrator, then drop it here.");
      await use({ svg, name });
      keep({ svg, name });
    } catch (error) { refuse(plain(error)); }
  };
  const open = async (file?: File) => { if (file) await take(await file.text(), file.name.replace(/\.[^.]*$/, "")); };
  button.addEventListener("click", () => input.click());
  input.addEventListener("change", () => { void open(input.files?.[0]); input.value = ""; });
  addEventListener("dragover", (event) => { event.preventDefault(); zone.dataset.over = ""; });
  addEventListener("dragleave", (event) => { if (!event.relatedTarget) delete zone.dataset.over; });
  addEventListener("drop", (event) => { event.preventDefault(); delete zone.dataset.over; void open(event.dataTransfer?.files[0]); });
  addEventListener("paste", (event) => {
    const text = event.clipboardData?.getData("text") ?? "", file = event.clipboardData?.files[0];
    if (file) void open(file); else if (text.includes("<svg")) { event.preventDefault(); void take(text, "my logo"); }
  });
}
