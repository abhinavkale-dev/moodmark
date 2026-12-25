import { outline } from "./world";

/** Something on the page that can turn solid: a letter, a picture, or a button's own shape. Pixels from the page's corner. */
export interface Flat { x: number; y: number; w: number; h: number; /** Names the shape in `drawn`. */ svg: string; drawn: HTMLCanvasElement; color?: string; /** Pixels, once solid. */ thick: number; /** How far it stands up, 0 to 1. */ stand: number; on?: Flat; /** The sticky element it scrolls with. */ pin?: Pin; isGone(): boolean; hide(): void }

/** Something that stays put while the page scrolls. `off` is how far it has moved down the page. */
export interface Pin { el: Element; y: number; off: number; covers: boolean }

const SKIP = "script,style,noscript,template,iframe,video,input,textarea,select,option,object,embed", PICTURE = "svg,img,canvas", SHARP = 512;
const sheet = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) }).getContext("2d", { willReadFrequently: true })!;
let made = 0;
const named = (canvas: HTMLCanvasElement) => ({ svg: `flat ${made++}`, drawn: canvas });
const dot = sheet(1, 1), colors = new Map<string, { hex: string; alpha: number }>();
/** Any CSS color as #rrggbb, and how solid it is. */
function color(css: string) {
  let known = colors.get(css);
  if (!known) { dot.clearRect(0, 0, 1, 1); dot.fillStyle = css; dot.fillRect(0, 0, 1, 1); const [r, g, b, a] = dot.getImageData(0, 0, 1, 1).data; colors.set(css, (known = { hex: `#${[r!, g!, b!].map((v) => v.toString(16).padStart(2, "0")).join("")}`, alpha: a! / 255 })); }
  return known;
}

/** One color seen through another. */
const through = (top: { hex: string; alpha: number }, under: string) => `#${[1, 3, 5].map((i) => Math.round(parseInt(top.hex.slice(i, i + 2), 16) * top.alpha + parseInt(under.slice(i, i + 2), 16) * (1 - top.alpha)).toString(16).padStart(2, "0")).join("")}`;

interface Glyph { svg: string; drawn: HTMLCanvasElement; left: number; up: number; w: number; h: number; rise: number }
const glyphs = new Map<string, Glyph | undefined>(), ruler = sheet(1, 1), BIG = 200;
/** One letter in the page's own font. Sizes are for a 1px font. */
function glyph(letter: string, style: CSSStyleDeclaration, painted: string | undefined): Glyph | undefined {
  const font = `${style.fontStyle} ${style.fontWeight} ${BIG}px ${style.fontFamily}`, key = `${letter}|${font}|${painted ?? ""}`;
  if (!glyphs.has(key)) {
    ruler.font = font;
    const m = ruler.measureText(letter), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    if (w < 1 || h < 1) glyphs.set(key, undefined);
    else {
      const g = sheet(w + 16, h + 16); g.font = font; g.fillStyle = painted ?? "#000"; g.fillText(letter, 8 + m.actualBoundingBoxLeft, 8 + m.actualBoundingBoxAscent);
      glyphs.set(key, { ...named(g.canvas), left: -m.actualBoundingBoxLeft / BIG, up: m.actualBoundingBoxAscent / BIG, w: w / BIG, h: h / BIG, rise: m.fontBoundingBoxAscent / BIG });
    }
  }
  return glyphs.get(key);
}

const LOOKS = ["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "color", "display", "stop-color", "stop-opacity", "font-family", "font-size", "font-weight", "text-anchor"];
/** A copy of an SVG that looks the same away from the page's styles. */
async function detached(el: SVGSVGElement, w: number, h: number) {
  const copy = el.cloneNode(true) as SVGSVGElement, from = [el, ...el.querySelectorAll<SVGElement>("*")], to = [copy, ...copy.querySelectorAll<SVGElement>("*")];
  from.forEach((one, i) => { const style = getComputedStyle(one); to[i]!.setAttribute("style", LOOKS.map((name) => `${name}:${style.getPropertyValue(name)}`).join(";")); });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg"); copy.setAttribute("width", String(w)); copy.setAttribute("height", String(h));
  const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`; await image.decode();
  return image;
}
const gone = (el: HTMLElement | SVGElement) => { const { opacity, transition } = el.style; return { hide() { el.style.transition = "none"; el.style.opacity = "0"; }, show() { el.style.opacity = opacity; el.style.transition = transition; } }; };

/** Everything on this page that can turn solid, down to `limit`. What can't be read, such as another site's photo, stays flat. */
export async function collect(limit: number): Promise<{ flats: Flat[]; pins: Pin[]; restore(): void }> {
  const flats: Flat[] = [], undo: (() => void)[] = [], slabs = new Map<Element, Flat>(), wide = document.documentElement.clientWidth, marks = "highlights" in CSS ? new Highlight() : undefined;
  if (marks) { CSS.highlights.set("moodmark-flat", marks); const style = document.createElement("style"); style.textContent = "::highlight(moodmark-flat){color:transparent;-webkit-text-fill-color:transparent;text-shadow:none}"; document.head.append(style); undo.push(() => { CSS.highlights.delete("moodmark-flat"); style.remove(); }); }
  const under = (el: Element | null): Flat | undefined => { for (; el; el = el.parentElement) { const slab = slabs.get(el); if (slab) return slab; } return undefined; };
  /** The part of the page an element can show in, inside anything that scrolls or clips. */
  const windows = new Map<Element, DOMRect>(), room = (el: Element): DOMRect => { let r = windows.get(el); if (!r) { const up = el.parentElement ? room(el.parentElement) : new DOMRect(0, -1e6, wide, 2e6); if (getComputedStyle(el).overflow === "visible" || el === document.body || el === document.documentElement) r = up; else { const b = el.getBoundingClientRect(), x = Math.max(b.x, up.x), y = Math.max(b.y, up.y); r = new DOMRect(x, y, Math.min(b.right, up.right) - x, Math.min(b.bottom, up.bottom) - y); } windows.set(el, r); } return r; };
  const shows = (b: DOMRect, el: Element) => { const r = room(el), x = b.x + b.width / 2, y = b.y + b.height / 2; return b.width > 0 && b.height > 0 && x > r.x && x < r.right && y > r.y && y < r.bottom && y + scrollY > 0 && y + scrollY < limit; };
  const whole = (b: DOMRect, el: Element) => { const r = room(el); return b.x > r.x - 2 && b.right < r.right + 2 && b.y > r.y - 2 && b.bottom < r.bottom + 2; };
  const pins: Pin[] = [], pinned = new Map<Element, Pin | undefined>(), hold = (el: Element, back: number) => { const b = el.getBoundingClientRect(), pin = { el, y: b.y + scrollY, off: 0, covers: back > 0.5 && b.height < innerHeight * 0.5 }; pins.push(pin); return pin; };
  const pinOf = (el: Element | null): Pin | undefined => { if (!el) return undefined; if (!pinned.has(el)) { const style = getComputedStyle(el); pinned.set(el, style.position === "sticky" ? hold(el, color(style.backgroundColor).alpha) : pinOf(el.parentElement)); } return pinned.get(el); };
  /** The color behind an element's words. */
  const behind = (el: Element | null): string => { if (!el) return "#ffffff"; const back = color(getComputedStyle(el).backgroundColor); return back.alpha > 0.9 ? back.hex : behind(el.parentElement); };
  /** Lines that sit close together have to stay low, or each one hides the line above. */
  const blocks = new Map<Element, boolean>(), stacked = (el: Element): boolean => { let known = blocks.get(el); if (known === undefined) { const style = getComputedStyle(el); known = style.display.startsWith("inline") && el.parentElement ? stacked(el.parentElement) : el.getBoundingClientRect().height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) > (parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2) * 1.6; blocks.set(el, known); } return known; };
  const letters = new Map<string, Flat>();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) => {
    if (node instanceof Text) return node.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    const el = node as Element, style = getComputedStyle(el); if (style.position === "fixed" && el.checkVisibility()) hold(el, color(style.backgroundColor).alpha); return el.matches(SKIP) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || style.position === "fixed" || el.parentElement?.closest("svg") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
  });
  let since = performance.now();
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (performance.now() - since > 8) { await new Promise(requestAnimationFrame); since = performance.now(); }
    if (node instanceof Text) {
      const parent = node.parentElement!; if (parent.closest("svg")) continue;
      const style = getComputedStyle(parent), size = parseFloat(style.fontSize), ink = color(style.color), on = under(parent), text = node, words = node.data; if (ink.alpha < 0.3 || !marks) continue;
      const range = document.createRange(), shift = (letter: string) => (style.textTransform === "uppercase" ? letter.toUpperCase() : style.textTransform === "lowercase" ? letter.toLowerCase() : letter);
      for (const { segment, index } of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(node.data)) {
        if (!segment.trim()) continue;
        range.setStart(node, index); range.setEnd(node, index + segment.length); const b = range.getBoundingClientRect(); if (!shows(b, parent)) continue;
        const emoji = /\p{Extended_Pictographic}/u.test(segment), g = glyph(shift(segment), style, emoji ? ink.hex : undefined); if (!g) continue;
        const own = range.cloneRange(), spot = `${segment}|${Math.round(b.x)}|${Math.round(b.y + scrollY)}`, same = letters.get(spot), low = stacked(parent);
        if (same) { const { hide } = same; same.hide = () => { hide(); marks.add(own); }; if (same.color) same.color = through(ink, same.color); continue; }
        const letter: Flat = { x: b.x + scrollX + g.left * size, y: b.y + scrollY + (g.rise - g.up) * size, w: g.w * size, h: g.h * size, svg: g.svg, drawn: g.drawn, color: emoji ? undefined : through(ink, ink.alpha < 1 ? behind(parent) : ink.hex), thick: size < 22 ? Math.max(2, size * 0.17) : Math.min(26, size * (low ? 0.12 : 0.3)), stand: on ? 0 : low ? 0.06 : size < 22 ? 0.16 : 0.32, on, pin: pinOf(parent), isGone: () => !text.isConnected || text.data !== words, hide: () => marks.add(own) }; letters.set(spot, letter); flats.push(letter);
      }
      continue;
    }
    const el = node as HTMLElement, b = el.getBoundingClientRect(), style = getComputedStyle(el), back = color(style.backgroundColor), radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, b.width / 2, b.height / 2);
    if (el.matches(PICTURE)) {
      if (!shows(b, el) || b.width > 900 || b.height > 700 || b.width < 6) continue;
      const k = Math.min(3, SHARP / Math.max(b.width, b.height)), g = sheet(b.width * k, b.height * k), { width: W, height: H } = g.canvas;
      try {
        if (back.alpha > 0.5 || radius) { g.beginPath(); g.roundRect(0, 0, W, H, radius * k); g.clip(); } if (back.alpha > 0.5) { g.fillStyle = back.hex; g.fillRect(0, 0, W, H); }
        const pad = [style.paddingLeft, style.paddingTop].map((v) => parseFloat(v) * k) as [number, number], source = el instanceof SVGSVGElement ? await detached(el, (W - pad[0] * 2), (H - pad[1] * 2)) : (el as HTMLImageElement | HTMLCanvasElement);
        const [sw, sh] = source instanceof HTMLImageElement ? [source.naturalWidth, source.naturalHeight] : [source.width, source.height]; if (!sw || !sh) continue;
        const w = W - pad[0] * 2, h = H - pad[1] * 2, fit = style.objectFit === "cover" ? Math.max(w / sw, h / sh) : style.objectFit === "contain" ? Math.min(w / sw, h / sh) : 0, dw = fit ? sw * fit : w, dh = fit ? sh * fit : h;
        g.imageSmoothingQuality = "high"; g.drawImage(source, pad[0] + (w - dw) / 2, pad[1] + (h - dh) / 2, dw, dh);
        const sheetOf = g.getImageData(0, 0, W, H), { data } = sheetOf, soft = el instanceof HTMLCanvasElement ? 150 : 30; let x0 = W, y0 = H, x1 = -1, y1 = -1, holes = 0, faint = 0; for (let i = 0; i < W * H; i++) if (data[i * 4 + 3]! > soft) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } else { holes++; if (soft > 30) { if (data[i * 4 + 3]! > 30) faint++; data[i * 4 + 3] = 0; } }
        if (x1 < x0 || faint > (W * H - holes) * 0.8) continue; // glass can't be copied, so it stays as it is
        if (soft > 30) g.putImageData(sheetOf, 0, 0); // a drawing's own soft shadow isn't part of it
        const only = sheet(x1 - x0 + 1, y1 - y0 + 1); only.drawImage(g.canvas, -x0, -y0);
        const cover = gone(el), size = Math.min(x1 - x0, y1 - y0) / k, solid = holes < W * H * 0.08, on = under(el); undo.push(cover.show);
        flats.push({ x: b.x + scrollX + x0 / k, y: b.y + scrollY + y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k, ...named(only.canvas), thick: Math.min(solid ? 12 : 40, Math.max(4, size * 0.24)), stand: on || (solid && b.width > 120) ? 0 : 1, on, pin: pinOf(el), isGone: () => !el.isConnected, hide: cover.hide });
      } catch { /* another site's picture can't be read, so it stays flat */ }
      continue;
    }
    // Buttons and labels with a color of their own become slabs their words sit on.
    if (back.alpha > 0.9 && b.width > 20 && b.height > 14 && b.width <= 720 && b.height <= 130 && el !== document.body && shows(b, el) && whole(b, el) && (el.textContent!.trim() || el.querySelector("svg,img")) && !el.querySelector("canvas,video,iframe,input,textarea,select")) {
      const g = sheet(b.width * 2, b.height * 2); g.roundRect(0, 0, g.canvas.width, g.canvas.height, radius * 2); g.fill();
      const slab: Flat = { x: b.x + scrollX, y: b.y + scrollY, w: b.width, h: b.height, ...named(g.canvas), color: back.hex, thick: 9, stand: 0, on: under(el.parentElement), pin: pinOf(el), isGone: () => !el.isConnected, hide() {} };
      flats.push(slab); slabs.set(el, slab);
    }
  }
  return { flats, pins, restore: () => undo.forEach((one) => one()) };
}

/** Reads the outline of everything before the drive, a little at a time so the page keeps moving. */
export async function shapeAll(shapes: Pick<Flat, "svg" | "drawn">[], left: () => boolean, onProgress?: (part: number) => void) {
  const all = [...new Map(shapes.map(({ svg, drawn }) => [svg, drawn]))], jobs: Promise<void>[] = []; let done = 0, since = performance.now();
  for (const [svg, drawn] of all) { if (left()) return; jobs.push(outline(svg, drawn).then(() => onProgress?.(++done / all.length))); if (performance.now() - since > 5) { await new Promise(requestAnimationFrame); since = performance.now(); } }
  await Promise.all(jobs);
}
