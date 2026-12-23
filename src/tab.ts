import { REST, STATES, type Pose, type State } from "./motion.js";
import { capture, render, supported } from "./renderer.js";
import type { Shape } from "./shape.js";
import { borrow } from "./shapes.js";

export type { State };

export interface TabIcon {
  /** Show a state. "done" and "error" stay until the person has seen this tab. */
  set(state: State): void;
  /** Resolves when the logo is loaded. Rejects when the SVG can't be read. */
  ready: Promise<void>;
  /** Give the site its own icon back. */
  destroy(): void;
}

const SIZE = 32, ROOM = 40, SEEN = 2500, TAU = Math.PI * 2;
const PARKED = "moodmark-parked", ONCE: State[] = ["done", "error"];

const wave = (n: number, pose: (s: number) => Partial<Pose>) => Array.from({ length: n }, (_, i) => pose(Math.sin((i / n) * TAU)));
// Poses made for 16px. The turn starts off-center so the logo is never exactly edge-on.
const FRAMES: Record<State, (wide: boolean) => Partial<Pose>[]> = {
  idle: () => [{}],
  listening: () => wave(6, (s) => ({ sx: 0.98 + 0.08 * s, sy: 0.98 + 0.08 * s })),
  thinking: () => wave(12, (s) => ({ twist: 1.1 * s, yaw: 0.6 * s })),
  talking: () => wave(6, (s) => ({ sy: 1 + 0.14 * s, sx: 0.98 - 0.05 * s })),
  worried: () => wave(6, (s) => ({ roll: 0.16 * s, sy: 0.9 })),
  working: (wide) => (wide ? wave(12, (s) => ({ yaw: 0.9 * s })) : Array.from({ length: 12 }, (_, i) => ({ yaw: ((i + 0.5) / 12) * TAU, pitch: 0.1 }))),
  done: () => [0.35, 0.7, 1].map((check) => ({ check, yaw: -0.18 })),
  error: () => [0.4, -0.35, 0.2, 0].map((roll) => ({ roll, fade: 0.5 })),
};

let taken = false;

function cross(g: CanvasRenderingContext2D) {
  const at = SIZE - 9;
  g.globalCompositeOperation = "destination-out";
  g.beginPath(); g.arc(at, at, 11, 0, TAU); g.fill();
  g.globalCompositeOperation = "source-over";
  g.fillStyle = "#e5342b";
  g.beginPath(); g.arc(at, at, 9, 0, TAU); g.fill();
  g.strokeStyle = "#fff"; g.lineWidth = 3; g.lineCap = "round";
  g.beginPath(); g.moveTo(at - 3, at - 3); g.lineTo(at + 3, at + 3); g.moveTo(at + 3, at - 3); g.lineTo(at - 3, at + 3); g.stroke();
}

/**
 * Shows your app's state in the browser tab. While idle, the site keeps its own icon.
 * `svg` is SVG markup or the URL of an SVG file. `currentColor` in it becomes black or white to suit the browser's theme.
 */
export function tabIcon(svg: string, { state: first = "idle" }: { state?: State } = {}): TabIcon {
  if (taken) throw new Error("moodmark: this page already has a tab icon. Call destroy() first.");
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), logo = borrow(svg, matchMedia("(prefers-color-scheme: dark)").matches ? "#fff" : "#000");
  const large = document.createElement("canvas"), small = document.createElement("canvas"), link = document.createElement("link"), images = new Map<string, string>();
  large.width = large.height = ROOM;
  small.width = small.height = SIZE;
  link.rel = "icon";
  link.type = "image/png";
  let state: State = "idle", shape: Shape | undefined, index = 0, seen = true, leaving = false, step = 0, look = 0;

  const park = () => { for (const own of document.querySelectorAll<HTMLLinkElement>("link[rel~=icon]")) if (own !== link) { own.dataset.moodmark = own.rel; own.rel = PARKED; } };
  const restore = () => { link.remove(); for (const own of document.querySelectorAll<HTMLLinkElement>(`link[rel=${PARKED}]`)) { own.rel = own.dataset.moodmark!; delete own.dataset.moodmark; } };

  let wanted = "";
  const put = (image: string) => {
    park();
    link.href = image;
    if (!link.isConnected) document.head.append(link);
  };
  const show = async (pose: Partial<Pose>) => {
    const key = (wanted = `${state}${index}`), failed = state === "error", image = images.get(key);
    if (image) return put(image);
    if (!render(large, shape!, { pose: { ...REST, ...pose }, turn: 0, clock: 0, shadow: false, samples: [4, 4] })) return;
    const pixels = await capture(ROOM, ROOM);
    if (!pixels || !shape) return;
    const g = small.getContext("2d", { willReadFrequently: true })!, edge = (SIZE - ROOM) / 2;
    g.putImageData(pixels, edge, edge);
    if (failed) cross(g);
    images.set(key, small.toDataURL());
    if (wanted === key) put(images.get(key)!);
  };

  const draw = () => {
    clearTimeout(step);
    if (!shape) return;
    if (state === "idle" && [...document.querySelectorAll(`link[rel~=icon], link[rel=${PARKED}]`)].some((own) => own !== link)) { wanted = ""; return restore(); }
    const frames = FRAMES[state](shape.wide), last = frames.length - 1, once = ONCE.includes(state), hidden = document.hidden;
    if (once && (hidden || calm.matches)) index = last;
    void show(frames[index]);
    if (!last || calm.matches || (once && index === last)) return;
    // Browsers run timers in background tabs once a second at most, so take bigger steps there. Two never lands near edge-on twice running.
    step = setTimeout(() => { index = once ? index + 1 : (index + (document.hidden ? 2 : 1)) % frames.length; draw(); }, hidden ? 1000 : 90);
  };

  const change = (next: State) => { state = next; index = 0; leaving = false; seen = !ONCE.includes(next); watch(); draw(); };

  function watch() {
    clearTimeout(look);
    if (!seen && !document.hidden) look = setTimeout(() => { seen = true; if (state === "done" || leaving) change("idle"); }, SEEN);
  }

  const set = (next: State) => {
    if (!STATES.includes(next)) throw new Error(`moodmark: unknown state "${next}". Use ${STATES.join(", ")}.`);
    if (next === "idle" && !seen) { leaving = true; return; }
    if (next !== state || ONCE.includes(next)) change(next);
  };
  const back = () => { watch(); draw(); };

  taken = true;
  document.addEventListener("visibilitychange", back);
  calm.addEventListener("change", back);
  set(first);
  let live = true;
  const ready = logo.shape.then((loaded) => { if (live && supported(draw)) { shape = loaded; draw(); } });

  return {
    set,
    ready,
    destroy() {
      if (!live) return;
      live = taken = false;
      shape = undefined;
      clearTimeout(step);
      clearTimeout(look);
      document.removeEventListener("visibilitychange", back);
      calm.removeEventListener("change", back);
      restore();
      logo.free();
    },
  };
}
