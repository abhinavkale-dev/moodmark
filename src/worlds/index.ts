// Small, detailed 3D worlds made from code and SVGs. No models, no downloads.
import * as T from "three";
import { Film, type Lamp, type Setting, type Thing } from "./film";
import { bark, ground, planks, rock, TINT } from "./land";
import { pack, unpack, type Lit, type Spots } from "./light";
import type { Surface } from "./paint";
import type { Part, Stage, Tap } from "./parts";
import type { Ground, Light, Shot } from "./types";
import type { Tracer } from "./trace";
import { ready } from "./noise";
import { breathe, ease, fbm, lerp, outline, piece, reseed, sheet, type Piece } from "./shapes";

export { block, boulder, cabin, cacti, cliff, driftwood, firs, grass, icon, lamp, palms, pebbles, round, shrubs, smoke, svg, tree, wall, words, type Part, type Pose, type Spot, type Stuff } from "./parts";
export { birds, boat, crabs, fish, flag, folk, snowfall, type Does, type Person } from "./life";
export type { Art, Ground, Light, Shot } from "./types";

/** How high the ground is at a spot: across, then towards you. Both go from -6 to 6, or further in a world with a bigger `size`. */
export type Land = (x: number, z: number) => number;
/** Rolling ground. */
export const hills = (o: { high?: number; seed?: number } = {}): Land => { const k = (o.seed ?? 1) * 7.3, h = o.high ?? 1; return (x, z) => h * (0.55 * ease(2, -6, z) + (fbm(x * 0.24 + k, 1, z * 0.24, 4) - 0.5) * 1.5) + (fbm(x * 1.4, k, z * 1.4, 3) - 0.5) * 0.12; };
/** Land at the back that slopes down to deep water in front. */
export const shore = (o: { high?: number; deep?: number } = {}): Land => { const high = o.high ?? 1.2, deep = o.deep ?? 1.62; return (x, z) => { const u = (x + z) / 12 + (fbm(x * 0.2 + 3, 1, z * 0.2, 3) - 0.5) * 0.5, h = lerp(high, -deep, ease(-0.36, 0.98, u)) + 0.55 * ease(0.5, -1, u) * ease(1, -5, z), bank = 0.75 * ease(2, 6, x) * ease(3.4, -1.5, z) + 0.4 * ease(-2, -6, x) * ease(5, 0, z); return h + bank + (fbm(x * 0.42, 7, z * 0.42, 4) - 0.5) * 0.75 * ease(-7, -2, z) + (fbm(x * 1.6, 3, z * 1.6, 3) - 0.5) * 0.13; }; };
/** An island in the shape of an SVG. Holes in the drawing become lagoons. */
export async function island(svg: string, o: { high?: number; deep?: number; /** How wide it is. The world is 12 wide. */ wide?: number; /** In radians. 0.6 faces the camera. */ turn?: number } = {}): Promise<Land> {
  const { px, lo, hi, left, right, field, soften, read } = await outline(svg), d = soften(field((i) => px[i * 4 + 3]! > 127), 6), unit = (o.wide ?? 9) / Math.max(hi - lo + 1, right - left + 1), cx = (left + right) / 2, cy = (lo + hi) / 2, high = o.high ?? 1, deep = o.deep ?? 1.5;
  const c = Math.cos(o.turn ?? 0.6), s = Math.sin(o.turn ?? 0.6); return (x, z) => { const u = cx + (x * c - z * s) / unit, v = cy + (x * s + z * c) / unit, out = Math.max(0, -u, u - 219, -v, v - 219) * unit, k = read(d, u, v) * unit - out + (fbm(x * 0.9, 5, z * 0.9, 4) - 0.5) * 0.16; return (k > 0 ? 0.16 * ease(0, 0.25, k) + (high - 0.16) * ease(0.05, 1.1, k) * (0.8 + 0.5 * fbm(x * 0.35 + 9, 2, z * 0.35, 3)) : -deep * ease(0, 1.25, -k)) + (fbm(x * 1.5, 3, z * 1.5, 3) - 0.5) * 0.12; };
}

type Mood = Pick<Setting, "sun" | "sky" | "back">;
const LIGHTS: Record<Light, Mood> = {
  day: { sun: { from: [-0.62, 0.66, 0.62], color: "#ffe3b8", power: 5.6 }, sky: { top: "#a9bdf0", low: "#8b8a9c", power: 0.66 }, back: ["#157a7a", "#04222f"] },
  sunset: { sun: { from: [-0.86, 0.34, 0.42], color: "#ffb070", power: 5.8 }, sky: { top: "#b7a4e6", low: "#a2707a", power: 0.6 }, back: ["#d9774f", "#4a1c3a"] },
  golden: { sun: { from: [-0.84, 0.42, 0.44], color: "#ffc58a", power: 4.9 }, sky: { top: "#86a4ea", low: "#a08a86", power: 0.72 }, back: ["#f2c9a0", "#5f86b4"] },
  noon: { sun: { from: [-0.42, 0.84, 0.46], color: "#fff0d8", power: 6 }, sky: { top: "#9cc4f7", low: "#a09a92", power: 0.72 }, back: ["#3f8fd8", "#123a78"] },
  night: { sun: { from: [-0.55, 0.62, 0.56], color: "#9fb9ff", power: 1.35 }, sky: { top: "#5570c4", low: "#2c3358", power: 0.42 }, back: ["#243a78", "#080c22"] },
};

type Bytes = string | URL | Blob | ArrayBuffer;
export interface WorldOptions {
  land?: Land | Promise<Land>; ground?: Ground; /** How wide it is (12). A street for a chase needs about 70. */ size?: number;
  /** Where water stands. It can follow the number. Leave it out for dry land. */ water?: number | ((value: number) => number);
  /** The color of deep water. */ sea?: string;
  light?: Light; /** Where the sun stands, seen from the middle: across, up, towards you. */ sun?: [x: number, y: number, z: number]; /** Two colors behind the world: the middle, then the edges. */ back?: [string, string];
  /** How much snow lies on everything, from 0 to 1. */ snow?: number;
  place?: Part[];
  /** The number this world shows, from 0 to 1. */ value?: number;
  /** Where you look from, in radians. The whole world always fits; `zoom` brings it closer. */ view?: { turn?: number; up?: number; zoom?: number };
  /** Light saved with `save()`: a file's address, or its contents. The world opens faster with it. */ saved?: Bytes;
  /** Let people turn it by dragging. */ drag?: boolean;
  /** `light` halves the detail. Phones get it by themselves. `film` doubles it, for finished pictures. */ detail?: "film" | "full" | "light";
  /** A camera that goes where you like, instead of one that shows the whole world. */ camera?: (time: number) => Shot;
  /** How far it has got, from 0 to 1. */ progress?: (done: number) => void;
}
export interface World { /** Changes the number. The world moves there smoothly. */ set(value: number): void; readonly value: number; /** The finished light as a small file, for `saved`. */ save(): Promise<Blob>; /** Draws the exact moment `time` on the canvas, as finished as a film. The world stops moving by itself. It needs a `camera`. */ frame(time: number, size: { width: number; height: number; /** How many pictures are blended into this one (64). */ samples?: number }): Promise<void>; /** Resolves when the light is finished. */ readonly finished: Promise<void>; destroy(): void }

const PATHS = 48, round2 = (v: number) => Math.round(v * 100) / 100 || 0;
let queue: Promise<unknown> = Promise.resolve();
/** Builds a world on a canvas. Its size comes from CSS. */
export function world(canvas: HTMLCanvasElement, options: WorldOptions = {}): Promise<World> { const next = queue.then(() => make(canvas, options)); queue = next.catch(() => {}); return next; }

// Worlds are built one after another, because they share their dice.
async function make(canvas: HTMLCanvasElement, o: WorldOptions): Promise<World> {
  const phone = matchMedia("(pointer: coarse)").matches, fine = (o.detail ?? (phone ? "light" : "full")) === "light" ? 0.5 : o.detail === "film" ? 2 : 1, kind = o.ground ?? "mud", report = o.progress ?? (() => {}), base = o.light ?? "day", kept: Mood = LIGHTS[base], HALF = (o.size ?? 12) / 2, mood: Mood = o.sun ? { ...kept, sun: { ...kept.sun, from: o.sun } } : kept; if (!(HALF >= 6 && HALF <= 50)) throw new Error(`moodmark: a world is between 12 and 100 wide, and this is ${o.size}.`); if (!kept) throw new Error(`moodmark: there is no light called "${base}". Use ${Object.keys(LIGHTS).join(", ")}.`); if (!(kind in TINT)) throw new Error(`moodmark: there is no ground called "${kind}". Use ${Object.keys(TINT).join(", ")}.`);
  const r = new T.WebGLRenderer({ canvas, powerPreference: "high-performance" }), high = (await o.land) ?? hills(), water = o.water, level = (v: number) => (typeof water === "function" ? water(v) : water ?? -99), check = (v: number) => { if (!Number.isFinite(v)) throw new Error(`moodmark: a world's number must be between 0 and 1, and this is ${v}.`); return Math.min(1, Math.max(0, v)); }; let goal = check(o.value ?? 0.5), value = goal;
  const wet = water !== undefined, /** The shore is painted for the middle, so everyone gets the same land whatever number they start with. */ still = level(0.5), things: Thing[] = [], lit: Lit[] = [], under: boolean[] = [], lifts: number[] = [], free: boolean[] = [], taps: Tap[] = [], every: ((v: number, t: number, film: Film) => void)[] = [], lamps: Lamp[] = [], surfaces = new Map<string, Surface>(); let live = wet;
  const G = ground(r, kind, HALF * 2, high, wet ? still : -50, (230 * fine * 6) / HALF), top: Land = (x, z) => high(x, z) + G.tall(x + HALF, z + HALF) - 0.01, still_ = new T.Matrix4();
  const stage: Stage = { r, half: HALF, ground: kind, fine, level: still, lamps, taps, high, top, bump: (x, z) => G.tall(x + HALF, z + HALF), surface: (name) => { let s = surfaces.get(name); if (!s) surfaces.set(name, (s = { rock, bark, planks }[name](r, 300 * fine))); return s; }, every: (f, moves) => { every.push(f); live ||= moves; }, put: (p, q) => { if (!p.ix.length) return; const at = q.at ?? still_; things.push({ piece: p, look: q.look, at }); lit.push({ piece: q.lying ? piece() : p, at: (q.pose ?? at).clone(), tint: q.tint, thin: !!q.thin, blocks: q.blocks !== false && !q.moving, cell: q.cell ?? 0.1 }); under.push(!!q.lying); lifts.push(q.lift ?? 0); free.push(!!q.free); live ||= q.look.kind === "leaf"; } };

  const tile = ready(); // drawn while the rest is built
  // The land, and the clean faces where it was cut.
  await breathe();
  const n = Math.round(340 * fine), H = HALF, face = (x: number, z: number) => high(x, z) + G.tall(x + H, z + H), land = sheet(n, n, (u, v) => { const x = (u * 2 - 1) * H, z = (v * 2 - 1) * H; return [x, face(x, z), z]; }, (u, v) => [u, v]); await breathe(); land.nor = []; let low = 0; for (let i = 0; i < land.pos.length; i += 3) { if (!(i % 9000)) await breathe(); const x = land.pos[i]!, z = land.pos[i + 2]!, d = 0.06, a = new T.Vector3(high(x - d, z) - high(x + d, z), 2 * d, high(x, z - d) - high(x, z + d)).normalize(); land.nor.push(a.x, a.y, a.z); low = Math.min(low, land.pos[i + 1]!); } for (let i = 0; i < land.ix.length; i += 3) [land.ix[i + 1], land.ix[i + 2]] = [land.ix[i + 2]!, land.ix[i + 1]!];
  const deep = low - (wet ? 2.1 : 1.5), CUT = "#474a55"; stage.put(land, { look: { kind: "painted", surface: G }, tint: TINT[kind], cell: Math.min(0.3, HALF / 60) });
  { const cut = piece(), side = (f: (t: number) => [number, number], m: [number, number, number]) => { for (let i = 0; i <= n; i++) { const [x, z] = f((i / n) * 2 * H - H), y = face(x, z); for (let k = 0; k <= 14; k++) { cut.pos.push(x, lerp(deep - 0.05, y, k / 14), z); cut.nor.push(...m); cut.uv.push(i / n, k / 14, 0); } if (i < n) for (let k = 0; k < 14; k++) { const a = cut.pos.length / 3 - 15 + k, b = a + 15; cut.ix.push(...(m[0] + m[2] > 0 === m[2] > 0 ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1])); } } }; side((t) => [t, H], [0, 0, 1]); side((t) => [H, t], [1, 0, 0]); side((t) => [t, -H], [0, 0, -1]); side((t) => [-H, t], [-1, 0, 0]); stage.put(cut, { look: { kind: "plain", color: CUT, rough: 0.75, cut: true }, tint: new T.Color(CUT).toArray() as [number, number, number], cell: 0.3 }); }
  const back = o.back ?? mood.back, shade = new T.Color(back[1]); stage.put(sheet(110, 110, (u, v) => { const f = (q: number) => { const a = q * 2 - 1; return Math.sign(a) * Math.abs(a) ** 1.7 * 5 * HALF; }; return [f(u), deep - 0.01, -f(v)]; }, (u, v) => [u, v]), { look: { kind: "floor" }, tint: shade.toArray() as [number, number, number], cell: 0.6 });
  report(0.1); await breathe();
  const parts = o.place ?? []; for (const [i, p] of parts.entries()) { if (typeof p?.build !== "function") throw new Error(`moodmark: number ${i + 1} in \`place\` isn't a part. Use tree(), svg() and so on.`); reseed(101 + i * 977); await p.build(stage); report(0.1 + (0.5 * (i + 1)) / parts.length); await breathe(); }

  const seaOf = new T.Color(o.sea ?? "#3fbfc4"), loss = (v: number) => -Math.log(Math.max(0.03, Math.min(0.97, v))) * 0.28, v = o.view ?? {}, set: Setting = { sun: mood.sun, sky: mood.sky, back, half: H, base: deep, snow: o.snow, fine: fine >= 1, water: wet ? { thick: [loss(seaOf.r), loss(seaOf.g), loss(seaOf.b)], body: [seaOf.r * 0.62, seaOf.g * 0.66, seaOf.b * 0.72] } : undefined, eye: { turn: v.turn ?? 0.6, up: v.up ?? 0.25, zoom: v.zoom ?? 1 } };
  const film = (await tile, new Film(r, set, things, lamps)), pose = (t: number) => { film.level = level(value); for (const f of every) f(value, t, film); }; pose(0);
  await breathe();
  // Whatever moves has to fit in the picture too, all the way from 0 to 1.
  const boxes = things.map(({ piece: p }) => { const b = new T.Box3(), q = new T.Vector3(); for (let i = 0; i < p.pos.length; i += 3) b.expandByPoint(q.fromArray(p.pos, i)); return b; }), all = things.map(() => new T.Box3()); for (const x of [0, 0.5, 1, goal]) { value = x; pose(0); things.forEach((t, i) => { if (t.look.kind !== "floor" && !free[i]) all[i]!.union(boxes[i]!.clone().applyMatrix4(t.at)); }); } for (const b of all) if (!b.isEmpty()) for (let i = 0; i < 8; i++) film.bounds.push(new T.Vector3(i & 1 ? b.min.x : b.max.x, i & 2 ? b.min.y : b.max.y, i & 4 ? b.min.z : b.max.z));

  // Soft light: from the file if it fits this world, or traced now. The height of the ground is left out of the key, because it differs a little between graphics cards.
  const key = JSON.stringify([mood.sun, mood.sky, things.map((t, i) => [t.look.kind, round2(lifts[i]!), ...[0, 2, 8, 10, 12, 14].map((k) => round2(lit[i]!.at.elements[k]!)), ...(t.look.kind === "toy" ? [] : lit[i]!.tint.map(round2))])]), like = async (all: Spots[]) => { let lost = 0; const out: ReturnType<Spots["spread"]>[] = []; for (const [i, { piece: p }] of things.entries()) { const s = under[i] ? lying(p, face, HALF) : p, l = all[under[i] ? 0 : i]!.spread(s, lit[i]!.thin && !under[i]); lost = Math.max(lost, l.lost); out.push(l); await breathe(); } if (!dead()) film.shine(out); return lost; };
  let tracer: Tracer | undefined, light: Spots[] | undefined, gone = false, finish!: () => void, fail!: (e: Error) => void; const finished = new Promise<void>((f, g) => { finish = f; fail = g; }); finished.catch(() => {});
  const lost = () => new Error("moodmark: the graphics card gave up on this world. Try `detail: \"light\"`, or place fewer things."), dead = () => r.getContext().isContextLost();
  if (o.saved !== undefined) try { const s = o.saved, file = s instanceof ArrayBuffer ? s : s instanceof Blob ? await s.arrayBuffer() : await fetch(s).then((a) => { if (!a.ok) throw new Error(`the file could not be loaded (${a.status})`); return a.arrayBuffer(); }); light = await unpack(file, key); if (light.length !== things.length || (await like(light)) > 0.05) { light = undefined; throw new Error("the world has changed since it was saved"); } finish(); } catch (e) { console.warn(`moodmark: the saved light wasn't used, because ${(e as Error).message}. It is being worked out again.`); }
  report(0.65); await breathe();
  if (!light) { tracer = new (await import("./trace")).Tracer(r, lit, { skyTop: film.u.skyTop, skyLow: film.u.skyLow, sunDir: film.u.sunDir, SUN: film.u.SUN }); for (let i = 0; i < 3; i++) await tracer.step(); await like(await tracer.read()); }
  await breathe(); if (dead()) throw lost(); report(1);
  canvas.addEventListener("webglcontextlost", () => { if (gone) return; gone = true; cancelAnimationFrame(frame); const e = lost(); console.error(e.message); fail(e); }, { once: true });
  const trace = async () => { if (!tracer) return; for (const stop of [12, PATHS]) { while (tracer.done < stop) { if (gone) return; await tracer.step(); if (gone) return; await new Promise((f) => setTimeout(f, 8)); } const all = await tracer.read(); if (gone) return; light = all; await like(all); if (gone) return; dirty = true; } tracer.dispose(); tracer = undefined; finish(); };

  // The live part.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches; let dirty = true, seen = true, frame = 0, last = 0, clock = 0, turn = 0, to = 0, grab = NaN, from = 0;
  // A computer that can't keep up gets a softer picture instead of a jerky one.
  let share = 1, late = 0, posed = false;
  const draw = (now: number) => { if (posed) return; frame = requestAnimationFrame(draw); const gap = now - last, ms = Math.max(0, Math.min(50, gap)); last = now; if (!seen) return; late = gap > 40 && gap < 1000 ? late + 1 : Math.max(0, late - 0.5); if (late > 15 && share > 0.5) { share *= 0.8; late = 0; } const go = Math.abs(goal - value) > 1e-4, spin = Math.abs(to - turn) > 1e-4, fast = Math.min(devicePixelRatio, 2), w0 = canvas.clientWidth, h0 = canvas.clientHeight, k = fast * Math.min(1, (fine >= 1 ? 1900 : 1200) / (Math.max(w0, h0) * fast)) * share, w = Math.round(w0 * k), h = Math.round(h0 * k); if (!w || !h) return; const sized = canvas.width !== w || canvas.height !== h; if (!go && !spin && !dirty && !sized && (!live || calm)) return;
    if (!calm) clock += ms / 1000; value = go ? (calm ? goal : value + (goal - value) * (1 - Math.exp(-ms / 260))) : goal; turn = spin ? (calm ? to : turn + (to - turn) * (1 - Math.exp(-ms / 90))) : to; if (go || dirty || live) pose(clock); film.draw(w, h, clock, turn, o.camera?.(clock)); dirty = false; };
  const stop = new AbortController(), on = { signal: stop.signal }; if (o.drag !== false) { canvas.style.touchAction = "pan-y"; canvas.addEventListener("pointerdown", (e) => { grab = e.clientX; from = to; canvas.setPointerCapture(e.pointerId); }, on); canvas.addEventListener("pointermove", (e) => { if (!Number.isNaN(grab)) to = Math.max(-0.5, Math.min(0.62, from + (grab - e.clientX) / 700)); }, on); for (const e of ["pointerup", "pointercancel"]) canvas.addEventListener(e, () => { grab = NaN; }, on); }
  const over = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(), ray = film.ray(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), at = (p: Tap) => p.at.distanceTo(ray.origin); return taps.filter((p) => ray.distanceToPoint(p.at) < p.r).sort((p, q) => at(p) - at(q))[0]; };
  if (taps.length) { let down = NaN, met: Tap | undefined; const meet = (p?: Tap) => { if (p === met) return; met?.near(false); p?.near(true); met = p; canvas.style.cursor = p ? "pointer" : ""; }; canvas.addEventListener("pointerdown", (e) => { down = e.clientX; }, on); canvas.addEventListener("pointerup", (e) => { if (Math.abs(e.clientX - down) < 7) over(e)?.hit(); }, on); canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") meet(over(e)); }, on); canvas.addEventListener("pointerleave", () => meet(), on); }
  const watch = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; }); watch.observe(canvas); draw(performance.now()); void trace();
  return { set: (x) => { goal = check(x); }, get value() { return goal; }, finished,
    async frame(time, { width, height, samples = 64 }) { const shot = o.camera; if (!shot) throw new Error("moodmark: `frame` needs a world with a `camera`."); await finished; if (!posed) { posed = true; cancelAnimationFrame(frame); clock = Infinity; } value = goal;
      // Everyone gets where they are by living up to this moment, so it always looks the same.
      if (time < clock) { clock = 0; pose(0); } while (clock < time - 1 / 60) pose((clock += 1 / 60)); await film.take(width, height, time, { shot, pose: (t) => pose((clock = t)), samples, shutter: 1 / 120 }); }, save: async () => { await finished; return pack(light!, key); }, destroy: () => { gone = true; cancelAnimationFrame(frame); stop.abort(); watch.disconnect(); tracer?.dispose(); film.dispose(); for (const s of [G, ...surfaces.values()]) for (const t of [s.map, s.normalMap, s.detail]) t.dispose(); const gl = r.getContext(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); r.dispose(); } };
}
/** Grass is lit like the ground it grows from. */
function lying(p: Piece, face: Land, HALF: number): Piece { const pos: number[] = [], nor: number[] = []; for (let i = 0; i < p.pos.length; i += 3) { const x = p.pos[i]!, z = p.pos[i + 2]!; pos.push(x, face(Math.max(-HALF, Math.min(HALF, x)), Math.max(-HALF, Math.min(HALF, z))), z); nor.push(0, 1, 0); } return { pos, nor, uv: [], ix: [] }; }
