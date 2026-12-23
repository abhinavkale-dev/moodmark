import { POSES, REST, STATES, ease, STIFFNESS, STILL, speech, type Pose, type State } from "./motion.js";
import { FINISHES, render, supported, type Finish } from "./renderer.js";
import type { Shape } from "./shape.js";
import { borrow } from "./shapes.js";

export { FINISHES, STATES, type Finish, type Pose, type State };

/** A move of your own: the pose at each moment, in seconds from the start. Anything left out stays at rest. */
export type Move = (seconds: number) => Partial<Pose>;

export interface Options {
  /** State to start in. Default "idle". */
  state?: State;
  /** Your product's name, read out by screen readers. Default "Logo". */
  label?: string;
  /** What the logo is made of. Default "plastic". */
  finish?: Finish;
  /** Where the light stands, from [-1, -1] at the bottom left to [1, 1] at the top right. Default [-0.55, 1]. */
  light?: readonly [x: number, y: number];
  /** From 0 to 1, read every frame: how loud the voice is while listening or talking, or how worried it is. Without it the logo moves by itself. */
  level?: () => number | undefined;
  /** Draw a shadow under the logo. Default: on from 96px tall. */
  shadow?: boolean;
  /** Turn toward the pointer. Default: on from 96px tall. */
  follow?: boolean;
}

export interface Moodmark {
  /** Move to a state. Can be called at any moment. "done" and "error" replay when set again. */
  set(state: State): void;
  /** Play a move of your own, then go back to the current state. */
  play(move: Move, seconds: number): void;
  /** Change what the logo is made of. */
  finish(finish: Finish): void;
  /** Move the light. */
  light(x: number, y: number): void;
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
  finish: Finish;
  light?: readonly [number, number];
  act?: { move: Move; from: number; seconds: number };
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
  /** When it was last drawn. */
  drawn: number;
}

const TAU = Math.PI * 2, KEYS = Object.keys(REST) as (keyof Pose)[], LARGE = 96;
const marks = new Map<Element, Mark>();
let observer: IntersectionObserver | undefined, calm: MediaQueryList | undefined, frame = 0, last = 0, gaps: number[] = [], saving = false, trial = 0, proof = false, capped = false, calmly = 0, patience = 8, brisk = true, resting = 0, rest = 8, fastest = 99;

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
  const moment = { clock: mark.clock, since: mark.since, wide: shape.wide, shadow: options.shadow ?? large(mark), level: state === "listening" || state === "talking" ? options.level?.() ?? speech(mark.clock) : state === "worried" ? options.level?.() ?? 0.6 : 0 };
  if (mark.act && mark.clock - mark.act.from > mark.act.seconds) mark.act = undefined;
  const want = { ...REST, ...(still ? STILL[state] : mark.act ? mark.act.move(mark.clock - mark.act.from) : POSES[state](moment)) };
  if (!still && state !== "error") { want.yaw += mark.gaze[0]; want.pitch += mark.gaze[1]; }

  if (still) { Object.assign(pose, want); mark.turn = 0; mark.asleep = true; return; }
  // A new state takes hold over a quarter of a second, so the first frame never jerks.
  const stiffness = mark.act ? 900 : (STIFFNESS[state] ?? 170) * (0.06 + 0.94 * ease(mark.since / 0.24)), damping = 2 * Math.sqrt(stiffness) * 0.86, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
  for (let i = 0; i < n; i++) for (const key of KEYS) { speed[key] += ((want[key] - pose[key]) * stiffness - speed[key] * damping) * h; pose[key] += speed[key] * h; }

  if (state === "working" && !shape.wide) {
    mark.spin += (5.2 - mark.spin) * (1 - Math.exp(-dt * 4));
    mark.turn += mark.spin * (1 - 0.35 * Math.cos(mark.turn * 2)) * dt; // slower face on, quicker edge on
  } else if (mark.goal) {
    // A spring that keeps the speed it was already turning at, and never overshoots.
    const { turn, rate } = mark.goal;
    for (let i = 0; i < n; i++) { mark.spin += ((turn - mark.turn) * rate * rate - 2 * rate * mark.spin) * h; mark.turn += mark.spin * h; }
    if (turn - mark.turn < 0.002) { mark.turn = mark.spin = 0; mark.goal = undefined; }
  }
}

// Slow devices trade a little sharpness for speed, but only while that really helps: many browsers simply cap the frame rate.
function pace(gap: number) {
  if (gaps.push(gap) < 40) return;
  const usual = gaps.sort((a, b) => a - b)[20]!, quickest = gaps[2]!;
  gaps = [];
  fastest = Math.min(fastest, quickest);
  // Fast screens get every frame. If that proves too much, stay at 60 for a while, longer each time.
  if (brisk && usual > 10 && fastest < 10) { brisk = false; resting = rest; rest *= 2; }
  else if (!brisk && --resting < 1) brisk = true;
  if (proof) { saving = usual > 22; proof = false; trial = 0; }
  else if (trial) {
    // Frame rates wobble by themselves, so go back to sharp once and see if it gets slow again.
    if (usual > trial * 0.8) { capped = true; trial = 0; } else proof = true;
    saving = false;
  } else if (!saving && !capped && usual > 22) { saving = true; trial = usual; calmly = 0; }
  else if (saving && usual < 18 && ++calmly > patience) { saving = false; patience *= 2; }
}

function tick(time: number) {
  frame = 0;
  const gap = last ? time - last : 0;
  last = time;
  if (gap && gap < 200) pace(gap);

  let busy = false;
  for (const mark of marks.values()) {
    if (!mark.shape || !mark.visible || mark.asleep) continue;
    // Moods move at the screen's own rate, up to 120. A logo that only sways needs half of that.
    const wait = time - mark.drawn, quiet = mark.state === "idle" && !mark.act && !mark.goal && KEYS.every((key) => Math.abs(mark.speed[key]) < 0.2);
    if (wait < (quiet ? (large(mark) ? 12 : 30) : brisk ? 6 : 12)) { busy = true; continue; }
    mark.drawn = time;
    const { canvas } = mark, big = canvas.clientHeight >= LARGE, ratio = Math.min(big && saving ? 1.5 : 2, devicePixelRatio), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    step(mark, Math.min(0.05, wait / 1000));
    render(canvas, mark.shape, { pose: mark.pose, turn: mark.turn, clock: mark.clock, finish: mark.finish, light: mark.light, shadow: mark.options.shadow ?? large(mark), samples: [h < 120 ? 2 : 1, 2] });
    busy ||= !mark.asleep;
  }
  if (busy) frame = requestAnimationFrame(tick);
}

function drawFlat(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const ratio = Math.min(2, devicePixelRatio), w = (canvas.width = Math.round(canvas.clientWidth * ratio)), h = (canvas.height = Math.round(canvas.clientHeight * ratio)), scale = 0.8 * Math.min(w / image.width, h / image.height);
  canvas.getContext("2d")!.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale);
}

/**
 * Brings a logo to life on a canvas. Size the canvas with CSS.
 * `svg` is SVG markup or the URL of an SVG file. `currentColor` in it takes the canvas's CSS color.
 */
export function moodmark(canvas: HTMLCanvasElement, svg: string, options: Options = {}): Moodmark {
  if (marks.has(canvas)) throw new Error("moodmark: this canvas already has a logo. Call destroy() first.");
  const label = options.label ?? "Logo";
  const mark: Mark = { canvas, options, finish: "plastic", light: options.light, state: "idle", pose: { ...REST }, speed: Object.fromEntries(KEYS.map((k) => [k, 0])) as Pose, clock: 0, since: 0, turn: 0, spin: 0, gaze: [0, 0], visible: true, asleep: false, drawn: 0 };

  const set = (state: State) => {
    if (!STATES.includes(state)) throw new Error(`moodmark: unknown state "${state}". Use ${STATES.join(", ")}.`);
    if (state !== mark.state || state === "done" || state === "error") {
      // Leaving "working" glides to the end of the current turn.
      const turns = Math.ceil(mark.turn / TAU);
      mark.goal = turns > 0 ? { turn: turns * TAU, rate: Math.min(8, Math.max(4.5, (2 * mark.spin) / (turns * TAU - mark.turn))) } : undefined; // the longer the way, the gentler
      mark.state = state;
      mark.since = 0;
      mark.act = undefined;
    }
    canvas.setAttribute("aria-label", state === "idle" ? label : `${label}, ${state}`);
    wake();
  };

  const finish = (next: Finish) => {
    if (!FINISHES.includes(next)) throw new Error(`moodmark: unknown finish "${next}". Use ${FINISHES.join(", ")}.`);
    mark.finish = next;
    wake();
  };

  if (!marks.size) addEventListener("pointermove", look, { passive: true });
  if (!calm) { calm = matchMedia("(prefers-reduced-motion: reduce)"); calm.addEventListener("change", wake); }
  observer ??= new IntersectionObserver((entries) => { for (const e of entries) { const m = marks.get(e.target); if (m) m.visible = e.isIntersecting; } wake(); }, { rootMargin: "100px" });
  marks.set(canvas, mark);
  observer.observe(canvas);
  canvas.setAttribute("role", "img");
  finish(options.finish ?? "plastic");
  set(options.state ?? "idle");

  const logo = borrow(svg, getComputedStyle(canvas).color);
  const ready = logo.shape.then((loaded) => {
    if (marks.get(canvas) !== mark) return;
    if (!supported(wake)) return drawFlat(canvas, loaded.image);
    mark.shape = loaded;
    mark.since = 0;
    wake();
  });

  return {
    set,
    finish,
    light(x, y) { mark.light = [x, y]; wake(); },
    play(move, seconds) { mark.act = { move, from: mark.clock, seconds }; wake(); },
    reveal() { set("idle"); mark.turn = 0; mark.goal = { turn: TAU, rate: 5 }; mark.spin = 0; mark.pose.sx = mark.pose.sy = 0.7; },
    ready,
    destroy() {
      if (marks.get(canvas) !== mark) return;
      marks.delete(canvas);
      observer!.unobserve(canvas);
      if (!marks.size) removeEventListener("pointermove", look);
      logo.free();
    },
  };
}
