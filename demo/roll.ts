import { collect, shapeAll, type Flat } from "./collect";
import { drawn, DRUM, HALF, STACK, steamroller, TAIL } from "./steamroller";
import { Stage, type Piece, type V3, type World } from "./world";

const { sin, cos, exp, PI, min, max, abs, hypot, round } = Math;
const mix = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (v: number, a = 0, b = 1) => min(b, max(a, v)), soft = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); }, rnd = (i: number) => { const v = sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
/** Up past its place, then back. */
const spring = (a: number) => (a <= 0 ? 0 : 1 - exp(-a * 7) * cos(a * 12));
const LENS = 1300, TILT = 0.86, SPIN = -0.2;

interface Item extends Flat { hit: number; /** When the roller got off it. */ up: number; kids: Item[]; /** Its flat self is hidden. */ away?: boolean }
type Spot = [x: number, y: number, heading: number];
/** Row by row down the page, like mowing a lawn. Pixels, one spot every `STEP`. */
const STEP = 6;
function route(items: Item[], unit: number, wide: number): Spot[] {
  const LANE = unit * 2.75, over = unit * 4.4, lanes: { y: number; x0: number; x1: number }[] = [], left = [...items].sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2);
  for (let i = 0; i < left.length; ) { const top = left[i]!.y + left[i]!.h / 2, y = top + LANE * 0.36; let x0 = 1e9, x1 = -1e9; for (; i < left.length && left[i]!.y + left[i]!.h / 2 <= top + LANE * 0.9; i++) { x0 = min(x0, left[i]!.x); x1 = max(x1, left[i]!.x + left[i]!.w); } lanes.push({ y, x0, x1 }); }
  const out: Spot[] = [], line = (x: number, y: number) => { const last = out.at(-1), h = last ? Math.atan2(y - last[1], x - last[0]) : 0, far = last ? hypot(x - last[0], y - last[1]) : 0; if (!last) out.push([x, y, 0]); else for (let d = STEP; d <= far; d += STEP) out.push([last[0] + cos(h) * d, last[1] + sin(h) * d, h]); };
  lanes.forEach(({ y, x0, x1 }, i) => {
    const way = i % 2 ? -1 : 1, next = lanes[i + 1], from = way > 0 ? x0 : x1, to = next ? (way > 0 ? max(x1, next.x1) : min(x0, next.x0)) : way > 0 ? wide : 0;
    if (!i) line(-over * 1.6, y); else line(from - way * over * 0.2, y);
    line(to + way * over * (next ? 0.75 : 2), y); if (!next) return;
    const gap = next.y - y, r = min(gap / 2, unit * 3), [sx, sy] = out.at(-1)!;
    for (let a = 0; a < PI / 2; a += STEP / r) out.push([sx + way * r * sin(a), sy + r * (1 - cos(a)), way > 0 ? a : PI - a]);
    line(sx + way * r, sy + gap - r);
    for (let a = 0; a < PI / 2; a += STEP / r) out.push([sx + way * r * cos(a), sy + gap - r + r * sin(a), way > 0 ? PI / 2 + a : PI / 2 - a]);
  });
  return out;
}

export interface Ride { /** Puts the page back as it was. */ flatten(): void; /** Settles where it is. */ stop(): void }
let ride: Ride | undefined;
/** Drives a steamroller over this page. Every letter, icon and button it passes turns solid. */
export async function roll({ onEnd }: { onEnd?: () => void } = {}): Promise<Ride> {
  ride?.flatten();
  const root = document.documentElement, body = document.body, still = matchMedia("(prefers-reduced-motion: reduce)").matches, kept = [root.getAttribute("style"), body.getAttribute("style")] as const, /** Phones zoom out to fit a tilted page, which would push the buttons off screen. */ zoom = document.querySelector<HTMLMetaElement>("meta[name=viewport]"), fit = zoom?.content ?? "", stage = new Stage(), { canvas } = stage;
  const bar = document.createElement("div"), says = document.createElement("span"), button = document.createElement("button"), off = new AbortController(), { signal } = off; let over = false, restore = () => {}, frame = 0;
  // Playing videos would halve the frame rate, so they wait for the ride to end.
  const paused = new Set<HTMLVideoElement>(), hold = (video: HTMLVideoElement) => { paused.add(video); video.pause(); }, resume = () => { paused.forEach((video) => void video.play().catch(() => {})); paused.clear(); };
  bar.setAttribute("style", "position:fixed;left:50%;bottom:max(20px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483647;display:flex;align-items:center;gap:14px;padding:4px 4px 4px 20px;border-radius:28px;background:#1c2747;color:#fff;font:500 15px/1.3 system-ui,sans-serif;white-space:nowrap"); says.setAttribute("role", "status");
  button.type = "button"; button.setAttribute("style", "all:unset;box-sizing:border-box;cursor:pointer;height:44px;padding:0 18px;border-radius:24px;background:#ffbf2e;color:#1c2747;font-weight:600"); button.onfocus = () => { if (button.matches(":focus-visible")) button.style.outline = "3px solid #fff"; }; button.onblur = () => { button.style.outline = ""; };
  canvas.setAttribute("aria-hidden", "true"); canvas.setAttribute("style", "position:absolute;left:0;top:0;pointer-events:none;z-index:2147483646");
  says.textContent = "Getting ready"; button.textContent = "Cancel"; bar.append(says, button); root.append(bar);
  const put = (el: HTMLElement, style: string | null) => (style === null ? el.removeAttribute("style") : el.setAttribute("style", style));
  const level = () => { put(root, kept[0]); put(body, kept[1]); if (zoom) zoom.content = fit; };
  const mine: Ride = { flatten() { if (over) return; over = true; ride = undefined; cancelAnimationFrame(frame); off.abort(); restore(); resume(); level(); canvas.remove(); bar.remove(); stage.free(); onEnd?.(); }, stop() { if (mode !== "rest") mode = "settle"; } };
  ride = mine; button.onclick = () => mine.flatten();
  let mode: "drive" | "steer" | "leave" | "settle" | "rest" = "drive";
  try {
    if (innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
    await document.fonts.ready;
    let wide = root.clientWidth, high = innerHeight; const unit = clamp(wide / 15, 25, 46), tall = root.scrollHeight, found = await collect(min(tall, 9000)); restore = found.restore; if (over) { restore(); return mine; }
    const items: Item[] = found.flats.map((f) => ({ ...f, hit: Infinity, up: Infinity, kids: [] })), by = new Map(found.flats.map((f, i) => [f, items[i]!])); items.forEach((item) => { const on = item.on && by.get(item.on); item.on = on; on?.kids.push(item); });
    if (!items.length) throw new Error("There’s nothing on this page that can turn solid.");
// The first letters are enough to start. The rest are shaped on the way, in the order it meets them.
    const inOrder = [...items].sort((a, b) => a.y - b.y), soon = still ? items.length : 30, first = [...steamroller([0, 0], 0, 0, 0, 0).flatMap((p) => (p.svg ? { svg: p.svg, drawn: drawn(p.svg) } : [])), ...inOrder.slice(0, soon)];
    await Promise.all([stage.warmUp(), shapeAll(first, () => over, (part) => { says.textContent = `Getting ready, ${round(part * 100)}%`; })]); if (over) return mine;
    first.forEach(({ svg }, i) => stage.load(svg, i >= first.length - soon && !(first[i] as Item).color)); void shapeAll(inOrder.slice(soon), () => over);
    const coming = [...new Map(inOrder.map((item) => [item.svg + !item.color, item])).values()];
    canvas.style.width = "100%"; root.append(canvas);

    const path = route(items.filter((i) => !i.on), unit, wide), hurry = clamp((path.length * STEP) / unit / 20 / 26, 1, 1.7), home = body.getBoundingClientRect(), hx = home.x + scrollX, hy = home.y + scrollY, end = { x: hx, y: hy };
    let clock = 0, last = 0, gone = 0, speed = 0, spot: Spot = [...path[0]!], heading = 0, tilt = 0, back = 0, dirty = true, side = navigator.hardwareConcurrency > 4 ? 2560 : 1600, scrolled = -1e4, quick = false, slow = 0, since = 0, live = items; const cam = { x: wide / 2, y: scrollY + high / 2 }, began = scrollY, keys = new Set<string>(), puffs: { x: number; y: number; at: number; n: number }[] = [], bits: { x: number; y: number; at: number; n: number; color: string }[] = [];
    /** An item stays flat until its solid self can be drawn. */
    const swap = (item: Item) => { if (!item.away && stage.holds(item.svg, !item.color)) { item.away = true; item.hide(); } return item.away; };
    const press = (item: Item, at: number) => { if (item.hit <= at) return; item.hit = at; swap(item); item.kids.forEach((kid) => press(kid, at)); }, lift = (item: Item, at: number) => { if (item.up < Infinity) return; item.up = at; if (!item.on && bits.length < 90) for (let n = 0; n < (item.w > 40 ? 6 : 1); n++) bits.push({ x: item.x + item.w / 2, y: item.y + item.h / 2, at, n: bits.length + n * 7 + item.x, color: item.color ?? ["#f2452c", "#ffbf2e", "#11a08f"][n % 3]! }); item.kids.forEach((kid) => lift(kid, at)); };
    if (still) { items.forEach((item) => { press(item, 0); item.up = -9; }); mode = "rest"; } else { document.querySelectorAll("video").forEach((video) => { if (!video.paused) hold(video); }); addEventListener("play", (e) => { if (mode !== "rest") hold(e.target as HTMLVideoElement); }, { signal, capture: true }); root.style.overflow = "hidden"; if (zoom) zoom.content = `${fit}, minimum-scale=1`; button.textContent = "Stop"; button.onclick = () => mine.stop(); }
    const tell = () => { says.textContent = mode === "rest" ? "Your page is solid" : matchMedia("(pointer:coarse)").matches ? "Hold to steer" : mode === "steer" ? "You’re driving" : "Arrow keys to drive"; }; tell();
    const rest = () => { mode = "rest"; resume(); level(); button.textContent = "Make it flat"; button.onclick = () => mine.flatten(); tell(); }; if (still) rest();

    /** The page's place in space. The same matrix moves the real page and the camera, so they always agree. */
    const place = () => new DOMMatrix().translate(0, 0, -back).rotateAxisAngle(1, 0, 0, (tilt * TILT * 180) / PI).rotateAxisAngle(0, 0, 1, (tilt * SPIN * 180) / PI).translate(-cam.x, -cam.y);
    const camera = (page: DOMMatrix) => { const V = new DOMMatrix().scale(1 / unit, -1 / unit, 1 / unit).translate(0, 0, -LENS).multiply(page).multiply(new DOMMatrix([unit, 0, 0, 0, 0, 0, unit, 0, 0, unit, 0, 0, 0, 0, 0, 1])), at = V.inverse(), near = 3, far = 400, f = (2 * LENS) / high; return { V: V.toFloat32Array() as Float32Array<ArrayBuffer>, eye: [at.m41, at.m42, at.m43] as V3, near, far, P: new Float32Array([(f * high) / wide, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]) }; };
    /** The spot on the page under a finger. */
    const under = (px: number, py: number) => { const m = place(), dx = px - wide / 2, dy = py - high / 2, inv = m.inverse(), a = inv.transformPoint(new DOMPoint(0, 0, LENS)), b = inv.transformPoint(new DOMPoint(dx, dy, 0)), k = a.z / (a.z - b.z); return [mix(a.x, b.x, k), mix(a.y, b.y, k)] as const; };
    /** Closer in on a wide window, where most pages leave empty sides. */
    const near = -LENS * clamp((wide - 700) / 2600, 0, 0.22);
    let finger: [number, number] | undefined;

    const move = (dt: number) => {
      const before: Spot = [...spot];
      if (mode === "drive") { const i = gone / STEP; if (i >= path.length - 1) { mode = "leave"; since = clock; } else { const next = path[min(path.length - 1, Math.floor(i))]!, bend = abs((path[min(path.length - 1, Math.floor(i) + 12)]![2]) - next[2]) > 0.05; speed += ((bend ? 15 : 21) * hurry * unit * min(1, clock / 1.2) - speed) * min(1, dt * 5); gone += speed * dt; spot = [...next]; } }
      else if (mode === "steer") {
        let push = (keys.has("ArrowUp") ? 1 : 0) - (keys.has("ArrowDown") ? 0.6 : 0), turn = (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
        if (finger) { const [fx, fy] = under(...finger); push = hypot(fx - spot[0], fy - spot[1]) > unit * 2 ? 1 : 0; const d = Math.atan2(fy - spot[1], fx - spot[0]) - spot[2]; turn = clamp(Math.atan2(sin(d), cos(d)) * 2, -1, 1); }
        if (turn && !push) push = 0.35;
        speed += (push * 17 * unit - speed) * min(1, dt * 4); const h = spot[2] + turn * dt * 2.9 * (speed < 0 ? -1 : 1); gone += speed * dt; spot = [clamp(spot[0] + cos(h) * speed * dt, -unit * 3, wide + unit * 3), clamp(spot[1] + sin(h) * speed * dt, 0, tall), h];
      } else speed *= 1 - min(1, dt * 3);
      heading = spot[2];
      // Small steps, so nothing is jumped over on a slow frame.
      const far = hypot(spot[0] - before[0], spot[1] - before[1]), steps = max(1, Math.ceil(far / (unit * 0.8)));
      for (const item of live) if (item.up === Infinity && !item.on) for (let n = 1; n <= steps; n++) {
        const k = n / steps, h = heading, dx = (item.x + item.w / 2 - mix(before[0], spot[0], k)) / unit, dy = (item.y + item.h / 2 - mix(before[1], spot[1], k)) / unit, ahead = dx * cos(h) + dy * sin(h), aside = abs(dy * cos(h) - dx * sin(h));
        if (item.hit === Infinity) { if (abs(ahead - DRUM) < 1.1 && aside < HALF + 0.1) press(item, clock); } else if (ahead < TAIL || ahead > DRUM + 1.4 || aside > HALF + 0.4) lift(item, clock);
      }
      if (speed > unit && clock - (puffs.at(-1)?.at ?? -1) > 0.16) puffs.push({ x: spot[0] + unit * (STACK[0] * cos(heading) - STACK[2] * sin(heading)), y: spot[1] + unit * (STACK[0] * sin(heading) + STACK[2] * cos(heading)), at: clock, n: puffs.length }); while (puffs[0] && clock - puffs[0].at > 1.2) puffs.shift(); while (bits[0] && clock - bits[0].at > 0.8) bits.shift();
    };
    const look = (dt: number) => {
      const follow = (k: number) => min(1, dt * k);
      if (mode === "drive" || mode === "steer") { tilt += (1 - tilt) * follow(2.4); back += (near - back) * follow(2); cam.x += (mix(wide / 2, spot[0], 0.4) - cam.x) * follow(3); cam.y += (spot[1] - cam.y) * follow(3.2); }
      else if (mode === "leave") { back += (min(1300, tall * 0.4) - back) * follow(2); cam.x += (wide / 2 - cam.x) * follow(2); cam.y += (min(tall / 2, high * 0.95) - cam.y) * follow(1.6); if (clock - since > 3.6) mode = "settle"; }
      if (mode === "settle") { const stop = path.length * STEP <= gone + STEP ? began : cam.y - high / 2, y = clamp(stop, 0, max(0, tall - high)) + high / 2, k = follow(4.5); tilt -= tilt * k; back -= back * k; cam.x += (wide / 2 - cam.x) * k; cam.y += (y - cam.y) * k; if (tilt < 0.0015 && abs(back) < 1 && abs(cam.y - y) < 0.6 && clock - max(...items.map((i) => (i.up < Infinity ? i.up : 0))) > 1) { tilt = back = 0; cam.x = wide / 2; scrollTo({ top: y - high / 2, behavior: "instant" }); rest(); } }
    };
    const pieces = (): Piece[] => {
      const out: Piece[] = [], reach = high * 1.7 + back * 2, hop = (a: number, thick: number) => (a > 0 && a < 0.42 ? sin((a / 0.42) * PI) * (14 + thick * 0.9) : 0), h = (item: Item): number => { const on = item.on as Item | undefined; return on ? h(on) + on.thick * spring(clock - on.up) : hop(clock - item.up, item.thick); };
      const covers = found.pins.filter((pin) => mode === "rest" && pin.covers).map((pin) => ({ pin, b: pin.el.getBoundingClientRect() }));
      for (const item of live) {
        const top = item.y + (item.pin?.off ?? 0); if (item.hit === Infinity || !swap(item) || abs(top - cam.y) > reach) continue;
        if (covers.some(({ pin, b }) => pin !== item.pin && item.x + item.w / 2 > b.x && item.x + item.w / 2 < b.right && top + item.h / 2 - scrollY > b.y && top + item.h / 2 - scrollY < b.bottom)) continue; // under a pinned bar
        const a = clock - item.up, k = spring(a), thick = max(0.6, item.thick * k), lie = -PI / 2 + item.stand * tilt * 1.1 * k, ct = cos(lie), st = sin(lie), half = item.h / 2, base = h(item);
        out.push({ svg: item.svg, color: item.color, tall: item.h / unit, thick: thick / unit, hub: true, tip: lie, at: [(item.x + item.w / 2) / unit, (base + ct * half - st * (thick / 2)) / unit, (top + item.h + st * half + ct * (thick / 2)) / unit] });
      }
      if (mode !== "rest" && (mode !== "settle" || tilt > 0.4)) out.push(...steamroller([spot[0] / unit, spot[1] / unit], heading, gone / unit, clock, clamp(abs(speed) / unit / 12)));
      for (const { x, y, at, n } of puffs) { const a = clock - at, k = a / 1.2, r = (0.16 + 0.55 * k ** 0.7) * (1 - soft((k - 0.45) / 0.55)); if (r > 0.02) out.push({ ball: true, hub: true, color: "#ffffff", glow: 0.12, tall: r * 2, at: [x / unit + rnd(n) * 0.3, STACK[1] + 1.8 * (1 - exp(-a * 14)) + a * 1.6, y / unit], inked: true }, { ball: true, hub: true, color: "#ffffff", glow: 0.12, tall: r * 1.3, at: [x / unit - r * 0.7, STACK[1] + 1.8 * (1 - exp(-a * 14)) + a * 1.6 - r * 0.2, y / unit + 0.15], inked: true }); }
      for (const { x, y, at, n, color } of bits) { const a = clock - at, up = (5 + rnd(n) * 4) * a - 12 * a * a, g = rnd(n + 3) * PI * 2, v = 1.4 + rnd(n + 5) * 2.4; if (up > 0) out.push({ box: [0.15, 0.15, 0.05], hub: true, color, at: [x / unit + cos(g) * v * a, up, y / unit + sin(g) * v * a], yaw: a * 9 + n, tip: a * 12 + n }); }
      return out;
    };
    const draw = (ms: number) => {
      frame = requestAnimationFrame(draw); const dt = min(0.05, (ms - (last || ms)) / 1000), busy = mode !== "rest", was = quick; quick = busy || ms - scrolled < 180; if (was && !quick && side < 2560) dirty = true; // sharp again once it holds still
      if (quick && last) slow = ms - last > 26 ? slow + 1 : max(0, slow - 0.5); last = ms; if (slow > 8 && side > 1100) { side *= 0.8; slow = 0; }
      if (busy) { clock += dt; move(dt); look(dt); } if (!busy && !dirty) return; dirty = coming.length > 0;
      if (mode === "rest") { cam.x = scrollX + wide / 2; cam.y = scrollY + high / 2; if (!still) clock = max(clock, 1e4); for (const pin of found.pins) pin.off = pin.el.getBoundingClientRect().y + scrollY - pin.y; }
      // One or two a frame, ahead of time, so nothing waits when it turns solid.
      for (const t = performance.now(); coming.length && performance.now() - t < 2; ) { const next = coming.findIndex((item) => stage.load(item.svg, !item.color)); if (next < 0) break; coming.splice(next, 1); }
      const page = place();
      if (mode !== "rest") { body.style.transformOrigin = "0 0"; body.style.transform = new DOMMatrix().translate(scrollX + wide / 2 - end.x, scrollY + high / 2 - end.y).multiply(new DOMMatrix(`perspective(${LENS}px)`)).multiply(page).translate(end.x, end.y).toString(); }
      canvas.style.transform = `translate(${scrollX}px,${scrollY}px)`;
      const k = min(devicePixelRatio, (quick ? side : 2560) / max(wide, high)), world: World = { over: camera(page), time: clock, reach: 24 + back / unit / 3, sky: ["#e6f0ff", "#ffffff"], ground: "#e6e9f0", sun: [-0.5, 1, 0.42], warm: "#fffaf2", fog: 0, fixed: NONE, pieces: pieces(), shot: { eye: [0, 0, 0], look: [0, 0, 0], fov: 1, focus: [cam.x / unit, 0, cam.y / unit], blur: 0 } };
      stage.draw(world, round(wide * k), round(high * k), false); if (stage.lost) mine.flatten();
    };
    addEventListener("scroll", () => { dirty = true; scrolled = performance.now(); }, { signal, passive: true });
    addEventListener("resize", () => { if (root.clientWidth !== wide) mine.flatten(); else { high = innerHeight; dirty = true; } }, { signal });
    new MutationObserver((_, watch) => { if (over) { watch.disconnect(); return; } const next = live.filter((item) => !item.isGone()); if (next.length < live.length) { live = next; dirty = true; } }).observe(body, { subtree: true, childList: true, characterData: true });
    const take = () => { if (mode === "drive") { mode = "steer"; tell(); } return mode === "steer"; };
    addEventListener("keydown", (e) => { if (e.key === "Escape") { if (mode === "rest") mine.flatten(); else mine.stop(); } else if (/^Arrow/.test(e.key) && !e.metaKey && !e.altKey && !e.ctrlKey && take()) { e.preventDefault(); keys.add(e.key); } }, { signal }); addEventListener("keyup", (e) => keys.delete(e.key), { signal }); addEventListener("blur", () => keys.clear(), { signal });
    addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" && !bar.contains(e.target as Node) && take()) finger = [e.clientX, e.clientY]; }, { signal }); addEventListener("pointermove", (e) => { if (finger) finger = [e.clientX, e.clientY]; }, { signal }); for (const up of ["pointerup", "pointercancel"]) addEventListener(up, () => { finger = undefined; }, { signal });
    frame = requestAnimationFrame(draw);
    return mine;
  } catch (error) { mine.flatten(); throw error; }
}
const NONE: Piece[] = [];
