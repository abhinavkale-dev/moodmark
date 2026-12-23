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
const files = { "/": ["text/html", "<!doctype html><meta charset=utf-8><body style='margin:0'><script src=/test.js></script>"], "/test.js": ["text/javascript", helpers + bundle.outputFiles[0].text], "/logo.svg": ["image/svg+xml", LOGOS[0].svg] };
const server = createServer((req, res) => { const file = files[req.url]; res.writeHead(file ? 200 : 404, { "content-type": file?.[0] ?? "text/plain" }); res.end(file?.[1]); });
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });

const tests = {
  "every state draws every logo": async (page) => {
    const result = await page.evaluate(async (logos) => { const out = []; await Promise.all(logos.map(async (l) => { const c = add(), m = moodmark(c, l.svg, { label: l.name }); await m.ready; for (const s of STATES) { m.set(s); await wait(250); out.push([l.name, s, filled(c), c.getAttribute("aria-label")]); } })); return out; }, LOGOS);
    assert.equal(result.length, 18);
    for (const [name, state, amount, label] of result) { assert.ok(amount > 0.03, `${name} ${state} drew ${amount}`); assert.equal(label, state === "idle" ? name : `${name}, ${state}`); }
  },
  "the thin logo never breaks apart on the way to the tick and back": async (page) => {
    const most = await page.evaluate(async (svg) => { const c = add(160, ""), m = moodmark(c, svg, { shadow: false, follow: false }); await m.ready; await wait(300); const rest = pieces(c); let most = 0, frames = 0; m.set("done"); for (const end = performance.now() + 2600; performance.now() < end; frames++) { await new Promise(requestAnimationFrame); most = Math.max(most, pieces(c)); } return { rest, most, frames }; }, LOGOS[2].svg);
    assert.equal(most.rest, 3);
    assert.ok(most.frames > 60, `only ${most.frames} frames seen`);
    assert.ok(most.most <= 3, `broke into ${most.most} pieces`);
  },
  "rapid changes end in the last state": async (page) => {
    const label = await page.evaluate(async (svg) => { const c = add(), m = moodmark(c, svg); m.set("working"); await m.ready; for (let i = 0; i < 40; i++) { m.set(STATES[i % 6]); await wait(15); } m.set("thinking"); await wait(200); return [c.getAttribute("aria-label"), filled(c)]; }, LOGOS[0].svg);
    assert.equal(label[0], "Logo, thinking");
    assert.ok(label[1] > 0.05);
  },
  "bad input fails with a clear message": async (page) => {
    const messages = await page.evaluate(async () => { const out = []; for (const svg of ["<p>hello</p>", "<svg></svg>", '<svg viewBox="0 0 9 9"></svg>', "/missing.svg"]) out.push(await moodmark(add(), svg).ready.then(() => "accepted", (e) => e.message)); const c = add(), m = moodmark(c, "/logo.svg"); for (const f of [() => m.set("dancing"), () => moodmark(c, "/logo.svg")]) try { f(); out.push("accepted"); } catch (e) { out.push(e.message); } return out; });
    ["isn't a valid SVG", "needs a viewBox", "nothing visible", "couldn't load /missing.svg (404)", 'unknown state "dancing"', "already has a logo"].forEach((text, i) => assert.ok(messages[i].includes(text), messages[i]));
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
    assert.deepEqual(result, { still: true, different: 6 });
  },
  "comes back after the graphics context is lost": async (page) => {
    const result = await page.evaluate(async (svg) => { let gl; const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { const x = get.apply(this, a); if (a[0] === "webgl2") gl = x; return x; }; const c = add(), m = moodmark(c, svg); await m.ready; await wait(150); const lose = gl.getExtension("WEBGL_lose_context"); lose.loseContext(); await wait(150); lose.restoreContext(); await wait(100); c.getContext("2d").clearRect(0, 0, 999, 999); m.set("listening"); await wait(200); return filled(c); }, LOGOS[0].svg);
    assert.ok(result > 0.05, `filled ${result}`);
  },
  "shows the flat logo when WebGL is missing": async (page) => {
    const result = await page.evaluate(async (svg) => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { return a[0] === "webgl2" ? null : get.apply(this, a); }; const c = add(), m = moodmark(c, svg); await m.ready; m.set("thinking"); await wait(100); return filled(c); }, LOGOS[0].svg);
    assert.ok(result > 0.1, `filled ${result}`);
  },
  "small logos stay sharp when the frame rate is capped at 30": async (page) => {
    const widths = await page.evaluate(async (svg) => { Object.defineProperty(window, "devicePixelRatio", { value: 2 }); window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 33); const small = add(44), big = add(300); await Promise.all([moodmark(small, svg).ready, moodmark(big, svg).ready]); await wait(3500); return [small.width, big.width]; }, LOGOS[0].svg);
    assert.deepEqual(widths, [88, 300]);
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
    assert.match(result.error, /needs a viewBox/);
    delete result.error;
    assert.deepEqual(result, { drawn: true, width: 100, label: "Pollen, thinking", same: true, heard: true, left: 0 });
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
