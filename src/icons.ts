import { Studio, palette, type Pose } from "./icon-engine.js";
import { DRAWINGS, type IconName } from "./icon-set.js";

export type { IconName };
/** Every icon you can use. */
export const ICONS = Object.keys(DRAWINGS) as IconName[];
export interface IconOptions {
  /** Main color, like "#3b82f6". Default: the icon's own. */
  color?: string;
  /** What screen readers say. Leave it out when the text next to it already says it. */
  label?: string;
  /** Shadow on the ground. Default true. */
  shadow?: boolean;
  /** Play when the icon, or the button or link around it, is hovered or focused. Default true. */
  hover?: boolean;
}
export interface Icon {
  /** Plays its move once. Can be called at any moment. Does nothing for people who ask for less motion. */
  play(): void;
  /** Changes the main color. Without one it goes back to the icon's own. */
  color(color?: string): void;
  /** A see-through PNG, `side` pixels wide. Default 1024. */
  picture(side?: number): Promise<Blob>;
  /** Resolves when the icon is on screen. Rejects when this browser can't draw 3D. */
  ready: Promise<void>;
  destroy(): void;
}

const KEYS = ["x", "y", "z", "rx", "ry", "rz", "s", "sx", "sy", "glow"] as const, rest = (key: string) => (key[0] === "s" ? 1 : 0);
let studio: Studio | undefined, frame = 0, last = 0, detail = 1;
const shared = () => (studio && !studio.lost ? studio : (studio = new Studio()));
/** What each icon wants to draw in the next frame. New ones take turns, one a frame; sharp redraws also wait until things calm down. */
const moving = new Set<(now: number) => void>(), fresh: (() => void)[] = [], waiting: (() => void)[] = [];
/** Late frames lower the detail of what moves, down to half, until everything rests. */
const wake = () => { frame ||= requestAnimationFrame((now) => { frame = 0; if (last && now - last > 20) detail = Math.max(0.5, detail * 0.85); last = now; for (const go of [...moving]) go(now); (fresh.shift() ?? (moving.size < 2 ? waiting.shift() : undefined))?.(); if (moving.size || fresh.length || waiting.length) wake(); else { last = 0; detail = 1; } }); };

/** Draws a solid icon on a canvas you size with CSS. */
export function icon(canvas: HTMLCanvasElement, name: IconName, options: IconOptions = {}): Icon {
  const drawing = DRAWINGS[name]; if (!drawing) throw new Error(`moodmark: there is no icon called "${name}". Try one of: ${ICONS.join(", ")}.`);
  const paper = canvas.getContext("2d")!, off = new AbortController(), { signal } = off, calm = matchMedia("(prefers-reduced-motion: reduce)"), shadow = options.shadow ?? true, still = drawing.move(drawing.seconds);
  let colors = palette(drawing.colors, options.color), poses = still, from = -1, left: Record<string, Pose> = {}, seen = false, drawn = false, done!: () => void, fail!: (why: unknown) => void;
  const ready = new Promise<void>((yes, no) => { done = yes; fail = no; }); ready.catch(() => {});
  if (options.label) { canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", options.label); } else canvas.setAttribute("aria-hidden", "true");

  const paint = (rays: number, part = 1) => {
    const side = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 3)); if (!side || signal.aborted) return;
    const s = shared(), fine = Math.round(side * part); s.draw(drawing, poses, colors, fine, rays, shadow);
    if (canvas.width !== side || canvas.height !== side) canvas.width = canvas.height = side; else paper.clearRect(0, 0, side, side);
    s.copy(paper, fine, side); drawn = true; done();
  };
  const settle = () => { if (moving.has(step)) return; try { const soon = shared().prepare(drawing); if (soon) { soon.then(() => { if (!signal.aborted) queue(); }, fail); return; } paint(canvas.clientWidth * devicePixelRatio < 160 ? 5 : 3); } catch (why) { fail(why); } };
  const queue = () => { const line = drawn ? waiting : fresh; if (!line.includes(settle)) line.push(settle); wake(); };
  function step(now: number) {
    if (shared().prepare(drawing)) { moving.delete(step); poses = still; queue(); return; } // the graphics chip dropped everything
    if (from < 0) from = now; const t = (now - from) / 1000, part = Math.min(detail, Math.sqrt(3 / Math.max(3, moving.size)));
    if (t >= drawing.seconds || !seen) { moving.delete(step); poses = still; paint(1, part); queue(); return; }
    poses = drawing.move(t); const fade = Math.max(0, 1 - t / 0.22) ** 3;
    // Started again halfway: what was left of the last move melts into the new one.
    if (fade) for (const [group, was] of Object.entries(left)) { const to = (poses[group] = { ...poses[group] }); for (const key of KEYS) if (was[key]) to[key] = (to[key] ?? rest(key)) + was[key]! * fade; }
    paint(1, part);
  }
  const me: Icon = {
    ready,
    play() {
      if (calm.matches || !seen || !drawn) return;
      const start = drawing.move(0), was = poses; left = {}; if (moving.has(step)) for (const group of new Set([...Object.keys(was), ...Object.keys(start)])) { const gap: Pose = {}; for (const key of KEYS) gap[key] = (was[group]?.[key] ?? rest(key)) - (start[group]?.[key] ?? rest(key)); left[group] = gap; }
      from = -1; moving.add(step); wake();
    },
    color(color) { colors = palette(drawing.colors, color); if (drawn && !moving.has(step)) queue(); },
    async picture(side = 1024) { const s = shared(), sheet = document.createElement("canvas"); await s.prepare(drawing); s.draw(drawing, still, colors, side, 4, shadow); sheet.width = sheet.height = side; s.copy(sheet.getContext("2d")!, side); return new Promise((yes, no) => sheet.toBlob((b) => (b ? yes(b) : no(new Error("moodmark: the browser couldn't save this picture."))), "image/png")); },
    destroy() { off.abort(); moving.delete(step); for (const line of [fresh, waiting]) { const at = line.indexOf(settle); if (at >= 0) line.splice(at, 1); } sized.disconnect(); near.disconnect(); },
  };
  const sized = new ResizeObserver(() => { if (seen && !moving.has(step)) queue(); }); sized.observe(canvas);
  const near = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; if (seen && !drawn) queue(); }, { rootMargin: "600px" }); near.observe(canvas);
  if (options.hover !== false) {
    const around = canvas.closest("a,button,label,[role=button]") ?? canvas, start = () => { if (!moving.has(step)) me.play(); };
    around.addEventListener("pointerenter", start, { signal }); around.addEventListener("focus", () => { if (around.matches(":focus-visible")) start(); }, { signal });
  }
  return me;
}
