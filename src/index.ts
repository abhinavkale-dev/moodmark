import { POSES, REST, STATES, STIFFNESS, STILL, speech, type Pose, type State } from "./motion.js";
import { release, render, supported } from "./renderer.js";
import { readShape, type Shape } from "./shape.js";

export { STATES, type State };

export interface Options {
  /** State to start in. Default "idle". */
  state?: State;
  /** Your product's name, read out by screen readers. Default "Logo". */
  label?: string;
  /** Voice level from 0 to 1, read every frame while listening. Without it the logo moves as if someone is talking. */
  level?: () => number | undefined;
  /** Draw a shadow under the logo. Default: on from 96px tall. */
  shadow?: boolean;
  /** Turn toward the pointer. Default: on from 96px tall. */
  follow?: boolean;
}

export interface Moodmark {
  /** Move to a state. Can be called at any moment. "done" and "error" replay when set again. */
  set(state: State): void;
  /** Turn once and settle into idle. */
  reveal(): void;
  /** Resolves when the logo is on screen. Rejects when the SVG can't be read. */
  ready: Promise<void>;
  /** Stop drawing and free memory. */
  destroy(): void;
}

interface Mark {
  canvas: HTMLCanvasElement;
  options: Options;
  shape?: Shape;
  state: State;
  pose: Pose;
  speed: Pose;
  clock: number;
  since: number;
  turn: number;
  spin: number;
  /** Angle to coast to, and how fast. */
  goal?: { turn: number; rate: number };
  gaze: [number, number];
  visible: boolean;
  asleep: boolean;
}

const TAU = Math.PI * 2, KEYS = Object.keys(REST) as (keyof Pose)[], LARGE = 96;
const marks = new Map<Element, Mark>(), shapes = new Map<string, { shape: Promise<Shape>; users: number }>();
let observer: IntersectionObserver | undefined, calm: MediaQueryList | undefined, frame = 0, last = 0, late = 0, saving = 0;

const large = (mark: Mark) => mark.canvas.clientHeight >= LARGE;

function wake() {
  for (const mark of marks.values()) mark.asleep = false;
  if (!frame) { last = 0; frame = requestAnimationFrame(tick); }
}

function look(event: PointerEvent) {
  for (const mark of marks.values()) {
    if (!mark.visible || !(mark.options.follow ?? large(mark))) continue;
    const box = mark.canvas.getBoundingClientRect(), x = event.clientX - box.x - box.width / 2, y = event.clientY - box.y - box.height / 2, d = Math.hypot(x, y) + 160;
    mark.gaze = [(x / d) * 0.62, (y / d) * 0.42];
  }
}

function step(mark: Mark, dt: number) {
  const { state, pose, speed, options } = mark, still = calm!.matches, shape = mark.shape!;
  mark.clock += dt;
  mark.since += dt;
  const moment = { clock: mark.clock, since: mark.since, wide: shape.wide, shadow: options.shadow ?? large(mark), level: state === "listening" ? options.level?.() ?? speech(mark.clock) : 0 };
  const want = { ...REST, ...(still ? STILL[state] : POSES[state](moment)) };
  if (!still && state !== "error") { want.yaw += mark.gaze[0]; want.pitch += mark.gaze[1]; }

  if (still) { Object.assign(pose, want); mark.turn = 0; mark.asleep = true; return; }
  const stiffness = STIFFNESS[state] ?? 170, damping = 2 * Math.sqrt(stiffness) * 0.86, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
  for (let i = 0; i < n; i++) for (const key of KEYS) { speed[key] += ((want[key] - pose[key]) * stiffness - speed[key] * damping) * h; pose[key] += speed[key] * h; }

  if (state === "working" && !shape.wide) {
    mark.spin += (5.2 - mark.spin) * (1 - Math.exp(-dt * 4));
    mark.turn += mark.spin * (1 + 0.55 * Math.sin(mark.turn * 2)) * dt;
  } else if (mark.goal) {
    mark.spin = 0;
    mark.turn += (mark.goal.turn - mark.turn) * (1 - Math.exp(-dt * mark.goal.rate));
    if (mark.goal.turn - mark.turn < 0.002) { mark.turn = 0; mark.goal = undefined; }
  }
}

function tick(time: number) {
  frame = 0;
  const gap = last ? time - last : 0;
  last = time;
  // Slow devices: after 30 late frames in a row, trade some sharpness of big logos for speed.
  late = gap > 22 && gap < 200 ? late + 1 : 0;
  if (late > 30 && saving < 2) { saving++; late = 0; }

  let busy = false;
  for (const mark of marks.values()) {
    if (!mark.shape || !mark.visible || mark.asleep) continue;
    const { canvas } = mark, big = canvas.clientHeight >= LARGE, ratio = Math.min(big && saving > 1 ? 1 : 2, devicePixelRatio), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    step(mark, Math.min(0.05, gap / 1000 || 0.016));
    render(canvas, mark.shape, { pose: mark.pose, turn: mark.turn, clock: mark.clock, shadow: mark.options.shadow ?? large(mark), samples: Math.max(big ? 1 : 2, (h < 200 ? 3 : h < 500 ? 2 : 1) - saving) });
    busy ||= !mark.asleep;
  }
  if (busy) frame = requestAnimationFrame(tick);
}

function drawFlat(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const ratio = Math.min(2, devicePixelRatio), w = (canvas.width = Math.round(canvas.clientWidth * ratio)), h = (canvas.height = Math.round(canvas.clientHeight * ratio)), scale = 0.8 * Math.min(w / image.width, h / image.height);
  canvas.getContext("2d")!.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale);
}

async function markup(svg: string): Promise<string> {
  if (svg.trimStart().startsWith("<")) return svg;
  const response = await fetch(svg);
  if (!response.ok) throw new Error(`moodmark: couldn't load ${svg} (${response.status}).`);
  return response.text();
}

/**
 * Brings a logo to life on a canvas. Size the canvas with CSS.
 * `svg` is SVG markup or the URL of an SVG file. `currentColor` in it takes the canvas's CSS color.
 */
export function moodmark(canvas: HTMLCanvasElement, svg: string, options: Options = {}): Moodmark {
  if (marks.has(canvas)) throw new Error("moodmark: this canvas already has a logo. Call destroy() first.");
  const label = options.label ?? "Logo", color = getComputedStyle(canvas).color, key = color + svg;
  const mark: Mark = { canvas, options, state: "idle", pose: { ...REST }, speed: Object.fromEntries(KEYS.map((k) => [k, 0])) as Pose, clock: 0, since: 0, turn: 0, spin: 0, gaze: [0, 0], visible: true, asleep: false };

  const set = (state: State) => {
    if (!STATES.includes(state)) throw new Error(`moodmark: unknown state "${state}". Use ${STATES.join(", ")}.`);
    if (state !== mark.state || state === "done" || state === "error") {
      // Leaving "working" finishes the current turn; "done" adds one more.
      const turns = Math.ceil(mark.turn / TAU - 0.08) + (state === "done" && !mark.shape?.wide ? 1 : 0);
      mark.goal = turns > 0 ? { turn: turns * TAU, rate: 7 } : undefined;
      mark.state = state;
      mark.since = 0;
    }
    canvas.setAttribute("aria-label", state === "idle" ? label : `${label}, ${state}`);
    wake();
  };

  if (!marks.size) addEventListener("pointermove", look, { passive: true });
  if (!calm) { calm = matchMedia("(prefers-reduced-motion: reduce)"); calm.addEventListener("change", wake); }
  observer ??= new IntersectionObserver((entries) => { for (const e of entries) { const m = marks.get(e.target); if (m) m.visible = e.isIntersecting; } wake(); }, { rootMargin: "100px" });
  marks.set(canvas, mark);
  observer.observe(canvas);
  canvas.setAttribute("role", "img");
  set(options.state ?? "idle");

  let entry = shapes.get(key);
  if (!entry) shapes.set(key, (entry = { shape: markup(svg).then((text) => readShape(text, color)), users: 0 }));
  entry.users++;
  const { shape } = entry;
  const ready = shape.then((loaded) => {
    if (marks.get(canvas) !== mark) return;
    if (!supported(wake)) return drawFlat(canvas, loaded.image);
    mark.shape = loaded;
    mark.since = 0;
    wake();
  });

  return {
    set,
    reveal() { set("idle"); mark.turn = 0; mark.goal = { turn: TAU, rate: 3.4 }; mark.pose.sx = mark.pose.sy = 0.7; },
    ready,
    destroy() {
      if (marks.get(canvas) !== mark) return;
      marks.delete(canvas);
      observer!.unobserve(canvas);
      if (!marks.size) removeEventListener("pointermove", look);
      if (!--entry.users) { shapes.delete(key); shape.then(release, () => {}); }
    },
  };
}
