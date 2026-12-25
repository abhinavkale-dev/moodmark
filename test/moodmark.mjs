// Runs the built package in real Chrome. `npm run build` first.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { LOGOS } from "../demo/logos.js";
import { Moodmark } from "../dist/react.js";

const entry = `import * as core from "./dist/index.js"; import { Moodmark } from "./dist/react.js"; import { createElement, StrictMode } from "react"; import { createRoot } from "react-dom/client"; import { flushSync } from "react-dom"; Object.assign(window, { ...core, Moodmark, createElement, StrictMode, createRoot, flushSync });`;
const bundle = await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, format: "iife", define: { "process.env.NODE_ENV": '"development"' } });
const helpers = `
  window.wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.add = (size = 120, css = "") => { const c = document.createElement("canvas"); c.style.cssText = "display:block;width:" + size + "px;height:" + size + "px;" + css; document.body.append(c); return c; };
  window.pixels = (c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  window.filled = (c) => { const p = pixels(c); let n = 0; for (let i = 3; i < p.length; i += 4) if (p[i] > 200) n++; return n / (p.length / 4); };
  window.pieces = (c) => { const p = pixels(c), w = c.width, h = c.height, seen = new Uint8Array(w * h); let n = 0; for (let s = 0; s < w * h; s++) { if (seen[s] || p[s * 4 + 3] < 200) continue; const stack = [s]; seen[s] = 1; let area = 0; while (stack.length) { const i = stack.pop(), x = i % w; area++; for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j > 0 && j < w * h && !seen[j] && p[j * 4 + 3] >= 200) { seen[j] = 1; stack.push(j); } } if (area > 12) n++; } return n; };
  window.average = (c) => { const p = pixels(c), t = [0, 0, 0]; let n = 0; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 250) { n++; for (let k = 0; k < 3; k++) t[k] += p[i + k]; } return t.map((v) => Math.round(v / n)); };`;
const files = { "/": ["text/html", "<!doctype html><meta charset=utf-8><body style='margin:0'><script src=/test.js></script>"], "/strict": ["text/html", `<!doctype html><meta charset=utf-8><meta http-equiv=Content-Security-Policy content="worker-src 'none'"><body style='margin:0'><script src=/test.js></script>`], "/test.js": ["text/javascript", helpers + bundle.outputFiles[0].text], "/logo.svg": ["image/svg+xml", LOGOS[0].svg] };
const server = createServer((req, res) => { const file = files[req.url]; res.writeHead(file ? 200 : 404, { "content-type": file?.[0] ?? "text/plain" }); res.end(file?.[1]); });
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });

const tests = {
  "every state draws every logo": async (page) => {
    const result = await page.evaluate(async (logos) => { const out = []; await Promise.all(logos.map(async (l) => { const c = add(), m = moodmark(c, l.svg, { label: l.name }); await m.ready; for (const s of STATES) { m.set(s); await wait(250); out.push([l.name, s, filled(c), c.getAttribute("aria-label")]); } })); return out; }, LOGOS);
    assert.equal(result.length, 24);
    for (const [name, state, amount, label] of result) { assert.ok(amount > 0.03, `${name} ${state} drew ${amount}`); assert.equal(label, state === "idle" ? name : `${name}, ${state}`); }
  },
  "the thin logo never breaks apart on the way to the tick and back": async (page) => {
    const most = await page.evaluate(async (svg) => { const c = add(160, ""), m = moodmark(c, svg, { shadow: false, follow: false }); await m.ready; await wait(300); const rest = pieces(c); let most = 0, frames = 0; m.set("done"); for (const end = performance.now() + 2600; performance.now() < end; frames++) { await new Promise(requestAnimationFrame); most = Math.max(most, pieces(c)); } return { rest, most, frames }; }, LOGOS[2].svg);
    assert.equal(most.rest, 3);
    assert.ok(most.frames > 60, `only ${most.frames} frames seen`);
    assert.ok(most.most <= 3, `broke into ${most.most} pieces`);
  },
  "rapid changes end in the last state": async (page) => {
    const label = await page.evaluate(async (svg) => { const c = add(), m = moodmark(c, svg); m.set("working"); await m.ready; for (let i = 0; i < 40; i++) { m.set(STATES[i % STATES.length]); await wait(15); } m.set("thinking"); await wait(200); return [c.getAttribute("aria-label"), filled(c)]; }, LOGOS[0].svg);
    assert.equal(label[0], "Logo, thinking");
    assert.ok(label[1] > 0.05);
  },
  "bad input fails with a clear message": async (page) => {
    const messages = await page.evaluate(async () => { const out = []; for (const svg of ["<p>hello</p>", "<svg></svg>", '<svg viewBox="0 0 9 9"></svg>', "/missing.svg"]) out.push(await moodmark(add(), svg).ready.then(() => "accepted", (e) => e.message)); const c = add(), m = moodmark(c, "/logo.svg"); for (const f of [() => m.set("dancing"), () => moodmark(c, "/logo.svg")]) try { f(); out.push("accepted"); } catch (e) { out.push(e.message); } return out; });
    ["isn't a valid SVG", "nothing visible in this SVG", "nothing visible", "couldn't load /missing.svg (404)", 'unknown state "dancing"', "already has a logo"].forEach((text, i) => assert.ok(messages[i].includes(text), messages[i]));
  },
  "reads SVGs the way people really export them": async (page) => {
    const star = "M12 1l3.4 7 7.6 1-5.6 5.3 1.4 7.7-6.8-3.7L5.200 22l1.400-7.700L1 9l7.600-1z", ns = 'xmlns="http://www.w3.org/2000/svg"';
    const files = {
      "no size": `<svg ${ns}><path fill="#f60" d="${star}"/></svg>`,
      "percent size": `<svg ${ns} width="100%" height="100%"><path fill="#f60" d="${star}"/></svg>`,
      "tiny in a big canvas": `<svg ${ns} viewBox="0 0 2000 2000"><path fill="#f60" d="${star}"/></svg>`,
      "xlink not declared": `<svg ${ns} viewBox="0 0 24 24"><defs><path id="a" d="${star}"/></defs><use xlink:href="#a" fill="#f60"/></svg>`,
      "HTML entity": `<svg ${ns} viewBox="0 0 24 24"><title>Tea&nbsp;Co</title><path fill="#f60" d="${star}"/></svg>`,
      "text around it": `My logo: <svg viewBox="0 0 24 24"><path fill="#f60" d="${star}"/></svg>`,
      "svg: prefix": `<svg:svg xmlns:svg="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><svg:path fill="#f60" d="${star}"/></svg:svg>`,
      "animated in": `<svg ${ns} viewBox="0 0 24 24"><path fill="#f60" d="${star}"><animate attributeName="opacity" from="0" to="1" dur="1s"/></path></svg>`,
      "drop shadow": `<svg ${ns} viewBox="0 0 24 24"><filter id="f" x="-1" y="-1" width="3" height="3"><feDropShadow dx="0" dy="3" stdDeviation="2"/></filter><path filter="url(#f)" transform="translate(6 6) scale(.5)" fill="#f60" d="${star}"/></svg>`,
      "faint": `<svg ${ns} viewBox="0 0 24 24"><path opacity=".3" fill="#f60" d="${star}"/></svg>`,
    };
    const areas = await page.evaluate(async (files) => { const out = {}; for (const [name, svg] of Object.entries(files)) { const c = add(120), m = moodmark(c, svg, { shadow: false, follow: false }); out[name] = await m.ready.then(() => wait(150)).then(() => filled(c), (e) => e.message); m.destroy(); c.remove(); } return out; }, files);
    for (const [name, area] of Object.entries(areas)) assert.ok(Math.abs(area - areas["text around it"]) < 0.02, `${name}: ${area}, expected ${areas["text around it"]}`);
  },
  "every finish looks different, and the light moves": async (page) => {
    const { shots, moved, error } = await page.evaluate(async (svg) => { const c = add(120), m = moodmark(c, svg, { follow: false }), shots = []; await m.ready; for (const f of ["plastic", "ceramic", "metal", "chrome", "glass"]) { m.finish(f); await wait(120); shots.push(average(c).map(Math.round).join()); } m.finish("chrome"); await wait(120); const before = average(c); m.light(0.9, -0.6); await wait(120); const after = average(c); let error; try { m.finish("gold"); } catch (e) { error = e.message; } return { shots, moved: Math.hypot(...before.map((v, i) => v - after[i])), error }; }, LOGOS[0].svg);
    assert.equal(new Set(shots).size, 5, shots.join(" | ")); assert.ok(moved > 0.5, String(moved)); assert.match(error, /unknown finish "gold"/);
  },
  "plays a move of your own, then goes back; a new state cuts it short": async (page) => {
    const got = await page.evaluate(async (svg) => { const c = add(120), m = moodmark(c, svg, { shadow: false, follow: false }); let asked = 0; await m.ready; await wait(200); const rest = filled(c), move = () => (asked++, { sx: 1.35, sy: 1.35 }); m.play(move, 0.4); await wait(300); const big = filled(c); await wait(700); const back = filled(c), after = asked; await wait(150); const quiet = asked === after; m.play(move, 5); await wait(100); m.set("worried"); await wait(60); const cut = asked; await wait(150); return { rest, big, back, quiet, cut: asked === cut }; }, LOGOS[0].svg);
    assert.ok(got.big > got.rest * 1.3 && Math.abs(got.back - got.rest) < 0.05, JSON.stringify(got)); assert.ok(got.quiet && got.cut);
  },
  "loads a URL, and never runs scripts in an SVG": async (page) => {
    const result = await page.evaluate(async () => { const a = add(), b = add(); await Promise.all([moodmark(a, "/logo.svg").ready, moodmark(b, '<svg viewBox="0 0 9 9" onload="window.ran=1"><script>window.ran=1</script><path d="M0 0h9v9H0z"/></svg>').ready]); await wait(200); return [filled(a) > 0.05, filled(b) > 0.05, "ran" in window]; });
    assert.deepEqual(result, [true, true, false]);
  },
  "currentColor follows the canvas's CSS color": async (page) => {
    const [r, g, b] = await page.evaluate(async () => { const c = add(120, "color:oklch(0.6 0.2 255)"), m = moodmark(c, '<svg viewBox="0 0 9 9"><path fill="currentColor" d="M0 0h9v9H0z"/></svg>', { shadow: false }); await m.ready; await wait(200); return average(c); });
    assert.ok(b > r + 60 && b > g + 30, `${r},${g},${b}`);
  },
  "stops drawing when off screen and after destroy": async (page) => {
    const result = await page.evaluate(async (svg) => { let frames = 0; const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { frames++; return raf(f); }; const count = async () => { await wait(150); frames = 0; await wait(250); return frames; }; const c = add(), m = moodmark(c, svg); await m.ready; const on = await count(); c.style.marginTop = "4000px"; const off = await count(); c.style.marginTop = "0"; const back = await count(); m.destroy(); m.destroy(); return { on, off, back, gone: await count() }; }, LOGOS[0].svg);
    assert.ok(result.on > 5 && result.back > 5, JSON.stringify(result));
    assert.equal(result.off, 0);
    assert.equal(result.gone, 0);
  },
  "reduced motion shows one still pose per state": async (page) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const result = await page.evaluate(async (svg) => { const c = add(), m = moodmark(c, svg); await m.ready; const shots = []; let still = true; for (const s of STATES) { m.set(s); await wait(100); const a = c.toDataURL(); await wait(150); still &&= a === c.toDataURL(); shots.push(a); } return { still, different: new Set(shots).size }; }, LOGOS[1].svg);
    assert.deepEqual(result, { still: true, different: 8 });
  },
  "comes back after the graphics context is lost": async (page) => {
    const result = await page.evaluate(async (svg) => { let gl; const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { const x = get.apply(this, a); if (a[0] === "webgl2") gl = x; return x; }; const c = add(), m = moodmark(c, svg); await m.ready; await wait(150); const lose = gl.getExtension("WEBGL_lose_context"); lose.loseContext(); await wait(150); lose.restoreContext(); await wait(100); c.getContext("2d").clearRect(0, 0, 999, 999); m.set("listening"); await wait(200); return filled(c); }, LOGOS[0].svg);
    assert.ok(result > 0.05, `filled ${result}`);
  },
  "shows the flat logo when WebGL is missing": async (page) => {
    const result = await page.evaluate(async (svg) => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { return a[0] === "webgl2" ? null : get.apply(this, a); }; const c = add(), m = moodmark(c, svg); await m.ready; m.set("thinking"); await wait(100); return filled(c); }, LOGOS[0].svg);
    assert.ok(result > 0.1, `filled ${result}`);
  },
  "logos stay sharp when the browser caps the frame rate at 30": async (page) => {
    const widths = await page.evaluate(async (svg) => { Object.defineProperty(window, "devicePixelRatio", { value: 2 }); window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 33); const small = add(44), big = add(300); await Promise.all([moodmark(small, svg, { state: "thinking" }).ready, moodmark(big, svg, { state: "thinking" }).ready]); await wait(5000); return [small.width, big.width]; }, LOGOS[0].svg);
    assert.deepEqual(widths, [88, 600]);
  },
  "a slow device gets slightly softer big logos, and sharp ones again once it keeps up": async (page) => {
    const widths = await page.evaluate(async (svg) => { Object.defineProperty(window, "devicePixelRatio", { value: 2 }); let slow = true; const small = add(44), big = add(300); window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), slow && big.width > 500 ? 40 : 8); await Promise.all([moodmark(small, svg, { state: "thinking" }).ready, moodmark(big, svg, { state: "thinking" }).ready]); await wait(4800); const struggling = [small.width, big.width]; slow = false; await wait(6500); return [struggling, [small.width, big.width]]; }, LOGOS[0].svg);
    assert.deepEqual(widths, [[88, 450], [88, 600]]);
  },
  "the tick is one clean color, with no pieces of a face on it": async (page) => {
    const [face, tick] = await page.evaluate(async () => {
      const canvas = add(200), mark = moodmark(canvas, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#3fb56b"/><circle cx="21" cy="26" r="7" fill="#e5342b"/><circle cx="45" cy="20" r="7" fill="#e5342b"/></svg>', { follow: false });
      const red = () => { const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200 && data[i] > data[i + 1] + 40) n++; return n; };
      await mark.ready; await wait(300); const before = red(); mark.set("done"); await wait(1000); return [before, red()];
    });
    assert.ok(face > 100, `the face has ${face} red pixels`); assert.equal(tick, 0);
  },
  "no mood is cut off by its frame": async (page) => {
    const cut = await page.evaluate(async (logos) => {
      const real = requestAnimationFrame.bind(window), found = []; let queue = [], manual = false; window.requestAnimationFrame = (f) => (manual ? queue.push(f) : real(f));
      for (const { name, svg } of logos) for (const shadow of [false, true]) for (const state of ["idle", "listening", "talking", "working", "worried", "done", "error"]) {
        const canvas = add(80), g = canvas.getContext("2d", { willReadFrequently: true }), mark = moodmark(canvas, svg, { follow: false, shadow, level: () => 1 }); await mark.ready; manual = true; await wait(25); mark.set(state);
        let time = performance.now(), most = 0; for (let i = 0; i < 130; i++) { time += 1000 / 60; const now = queue; queue = []; for (const f of now) f(time); const w = canvas.width, { data } = g.getImageData(0, 0, w, 2); let n = 0; for (let x = 0; x < w; x++) if (data[x * 4 + 3] > 150) n++; most = Math.max(most, n); }
        if (most) found.push(`${name} ${state}${shadow ? " with a shadow" : ""}: ${most}px`); mark.destroy(); canvas.remove(); manual = false; queue.forEach((f) => real(f)); queue = [];
      }
      return found;
    }, LOGOS.map(({ name, svg }) => ({ name, svg })));
    assert.deepEqual(cut, []);
  },
  "becoming a tick never jolts, from standing still or from spinning": async (page) => {
    const jolts = await page.evaluate(async (svg) => {
      const real = requestAnimationFrame.bind(window), results = []; let queue = [], manual = false; window.requestAnimationFrame = (f) => (manual ? queue.push(f) : real(f));
      for (const before of ["idle", "working"]) {
        const canvas = add(200), g = canvas.getContext("2d", { willReadFrequently: true }), mark = moodmark(canvas, svg, { follow: false }); await mark.ready; await wait(200); manual = true; await wait(50);
        let time = performance.now(), was, change = 0, jolt = 0; const step = () => { time += 1000 / 60; const now = queue; queue = []; for (const f of now) f(time); };
        mark.set(before); for (let i = 0; i < 70; i++) step(); mark.set("done");
        for (let i = 0; i < 150; i++) { step(); const { data } = g.getImageData(0, 0, canvas.width, canvas.height); let next = 0; if (was) for (let j = 3; j < data.length; j += 4) next += Math.abs(data[j] - was[j]) / 255; if (i > 1) jolt = Math.max(jolt, Math.abs(next - change)); change = next; was = data; }
        results.push(jolt / (canvas.width * canvas.height)); mark.destroy(); manual = false; queue.forEach((f) => real(f)); queue = []; await wait(60);
      }
      return results;
    }, LOGOS[0].svg);
    for (const jolt of jolts) assert.ok(jolt < 0.012, `one frame jumps by ${jolts.map((j) => (j * 100).toFixed(2)).join("% and ")}% of the picture`);
    console.log(`     biggest jolt: ${jolts.map((j) => (j * 100).toFixed(2)).join("% and ")}%`);
  },
  "React: strict mode, state, errors and unmounting": async (page) => {
    const result = await page.evaluate(async (svg) => {
      const host = document.createElement("div"); document.body.append(host);
      const root = createRoot(host), show = (props) => flushSync(() => root.render(createElement(StrictMode, null, createElement(Moodmark, { svg, label: "Pollen", size: 100, ...props })))), out = {};
      show({ state: "idle" }); await wait(700);
      const c = host.firstChild; out.drawn = filled(c) > 0.05; out.width = c.clientWidth;
      show({ state: "thinking" }); await wait(200); out.label = c.getAttribute("aria-label"); out.same = c === host.firstChild;
      let heard = 0; show({ state: "listening", level: () => (heard++, 0.5) }); await wait(200); out.heard = heard > 3;
      const error = new Promise((r) => show({ svg: "<svg></svg>", onError: (e) => r(e.message) })); out.error = await error;
      root.unmount(); out.left = host.childNodes.length; return out;
    }, LOGOS[0].svg);
    assert.match(result.error, /nothing visible/);
    delete result.error;
    assert.deepEqual(result, { drawn: true, width: 100, label: "Pollen, thinking", same: true, heard: true, left: 0 });
  },
  "the same picture on a page that doesn't allow workers": async (page) => {
    let workers = 0; page.on("worker", () => workers++); await page.emulateMedia({ reducedMotion: "reduce" });
    const draw = () => page.evaluate(async (svg) => { const c = add(200), m = moodmark(c, svg); await m.ready; await wait(300); return c.toDataURL(); }, LOGOS[0].svg);
    const usual = await draw(); assert.ok(workers > 0, "it is shaped off to the side"); workers = 0;
    await page.goto(new URL("/strict", page.url()).href); assert.equal(await draw(), usual); assert.equal(workers, 0);
  },
  "React: renders on a server": async () => {
    const html = renderToString(createElement(Moodmark, { svg: LOGOS[0].svg, state: "working", label: "Pollen" }));
    assert.match(html, /^<canvas role="img" aria-label="Pollen, working" style="width:44px;height:44px/);
  },
};

let failed = 0;
const queue = Object.entries(tests);
await Promise.all([1, 2, 3, 4].map(async () => {
  while (queue.length) {
    const [name, run] = queue.shift(), page = await browser.newPage({ viewport: { width: 800, height: 900 } }), errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/`);
    try { await run(page); assert.deepEqual(errors, []); console.log("pass", name); } catch (e) { failed++; console.log("FAIL", name, "\n    ", e.message.slice(0, 500)); }
    await page.close();
  }
}));
await browser.close();
server.close();
console.log(failed ? `${failed} failed` : `all ${Object.keys(tests).length} passed`);
process.exitCode = failed ? 1 : 0;
