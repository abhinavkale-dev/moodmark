// Checks the 3D icons in installed Chrome. Run `npm run build && npm run site` first. Give a word to run only matching tests.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const at = (path) => new URL(path, import.meta.url), shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
const server = createServer((req, res) => { const path = req.url.split("?")[0]; try { res.setHeader("content-type", path.endsWith(".js") ? "text/javascript" : "text/html"); res.end(path === "/blank" ? "<!doctype html><body style='margin:0'>" : readFileSync(at(path.startsWith("/dist") ? `..${path}` : `../site${path}`))); } catch { res.statusCode = 404; res.end(); } }).listen(0);
const base = `http://localhost:${server.address().port}`, browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const open = async (path, options = {}) => { const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, ...options }); page.errors = []; page.on("pageerror", (e) => page.errors.push(e.message)); await page.goto(base + path); return page; };
const drawn = (page, count) => page.waitForFunction((n) => [...document.querySelectorAll("canvas")].filter((c) => c.width !== 300).length >= n, count, { timeout: 15000 });
const look = (page, selector) => page.evaluate((s) => { const c = document.querySelector(s); return c.toDataURL(); }, selector);

const tests = {
  async "every move ends where it began"() {
    const page = await open("/blank");
    const off = await page.evaluate(async () => {
      const { ICONS, icon } = await import("/dist/icons.js"), out = [];
      // Ten at a time: 50 one after another would take two minutes.
      for (let at = 0; at < ICONS.length; at += 10) {
        const set = ICONS.slice(at, at + 10).map((name) => { const c = document.createElement("canvas"); c.style = "width:100px;height:100px"; document.body.append(c); const i = icon(c, name), read = () => c.getContext("2d").getImageData(0, 0, c.width, c.height).data; return { name, c, i, read, moved: 0 }; });
        for (const s of set) { await s.i.ready; s.was = s.read(); } for (const s of set) s.i.play(); const from = performance.now(), off = (a, b, by) => { let n = 0; for (let k = 0; k < a.length; k++) if (Math.abs(a[k] - b[k]) > by) n++; return n; };
        while (performance.now() - from < 2600) { await new Promise((r) => setTimeout(r, 120)); for (const s of set) s.moved = Math.max(s.moved, off(s.read(), s.was, 30)); }
        await new Promise((r) => setTimeout(r, 700)); for (const s of set) { out.push([s.name, s.moved, off(s.read(), s.was, 2)]); s.i.destroy(); s.c.remove(); }
      } return out; });
    for (const [name, moved, left] of off) { assert.ok(moved > 300, `${name} barely moves (${moved})`); assert.equal(left, 0, `${name} doesn't come back to rest`); }
    assert.equal(off.length, 50); assert.deepEqual(page.errors, []); await page.close();
  },
  async "whole at every size"() {
    const page = await open("/blank"); const tops = await page.evaluate(async () => { const { icon } = await import("/dist/icons.js"), out = []; for (const side of [24, 64, 80, 120, 149, 400]) { const c = document.createElement("canvas"); c.style = `display:block;width:${side}px;height:${side}px`; document.body.append(c); const i = icon(c, "bell", { shadow: false }); await i.ready; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let y = 0; while (y < c.height && !d.subarray(y * c.width * 4, (y + 1) * c.width * 4).some((v, k) => k % 4 === 3 && v > 128)) y++; out.push(y / c.height); i.destroy(); c.remove(); } return out; });
    for (const top of tops) assert.ok(Math.abs(top - tops.at(-1)) < 0.03, `the top is cut off: ${tops.map((v) => v.toFixed(2))}`); await page.close();
  },
  async "smooth while pointing, still at rest"() {
    const page = await open("/icons.html"); await drawn(page, 20); await page.waitForTimeout(1200);
    const idle = await page.evaluate(async () => { let n = 0; const real = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (...a) { n++; return real.apply(this, a); }; await new Promise((r) => setTimeout(r, 600)); window.frames_ = []; let last = performance.now(); (function f() { requestAnimationFrame((t) => { window.frames_.push(t - last); last = t; f(); }); })(); return n; });
    assert.equal(idle, 0, "draws while nothing moves");
    const spots = await page.locator("#grid button").evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }).filter((p) => p[1] < 880));
    const timed = async (name, go) => { await page.evaluate(() => { window.frames_.length = 0; }); await go(); const t = (await page.evaluate(() => window.frames_.slice(2))).sort((a, b) => a - b), q = (k) => t[Math.floor(t.length * k)]; console.log(`    ${name}: p50 ${q(0.5).toFixed(1)} ms, p90 ${q(0.9).toFixed(1)} ms, p99 ${q(0.99).toFixed(1)} ms`); return q; };
    const one = await timed("one icon at a time", async () => { for (const s of [spots[0], spots[4], spots[7]]) { await page.mouse.move(...s); await page.waitForTimeout(2300); } });
    const all = await timed("sweeping across all", async () => { for (const s of spots.slice(0, 12)) { await page.mouse.move(...s); await page.waitForTimeout(260); } });
    assert.ok(one(0.9) < 20, "slow with one icon"); assert.ok(all(0.5) < 20 && all(0.9) < 35, "slow while sweeping"); await page.close();
  },
  async "colors, code and picture"() {
    const page = await open("/icons.html"); await drawn(page, 20); if (shots) await page.screenshot({ path: `${shots}/page.png` });
    const before = await look(page, "#grid canvas"); await page.getByRole("button", { name: "Lock", exact: true }).first().click(); await page.getByRole("button", { name: "Purple" }).click(); await page.waitForTimeout(700);
    assert.notEqual(await look(page, "#grid canvas"), before); assert.match(await page.textContent("#code"), /<Icon name="lock" color="#8b5cf6" \/>/); if (shots) await page.screenshot({ path: `${shots}/purple.png` });
    const [file] = await Promise.all([page.waitForEvent("download"), page.click("#save")]), png = readFileSync(await file.path()); assert.equal(file.suggestedFilename(), "lock.png"); assert.equal(png.readUInt32BE(16), 1024); assert.equal(png[25], 6, "not see-through"); if (shots) await file.saveAs(`${shots}/lock.png`);
    await page.click("text=JavaScript"); assert.match(await page.textContent("#code"), /icon\(canvas, "lock", \{ color: "#8b5cf6" \}\)/); assert.deepEqual(page.errors, []); await page.close();
  },
  async "plays when the app says so, and again halfway"() {
    const page = await open("/icons.html"); await page.locator("#apps").scrollIntoViewIfNeeded(); await page.waitForTimeout(2500);
    const was = await look(page, "#apps canvas"); await page.click("text=Send one"); await page.waitForTimeout(250); assert.notEqual(await look(page, "#apps canvas"), was); await page.click("text=Send one"); assert.match(await page.textContent("#apps section"), /2 new messages/); await page.waitForTimeout(2300); assert.equal(await look(page, "#apps canvas"), was);
    if (shots) await page.screenshot({ path: `${shots}/apps.png` }); assert.deepEqual(page.errors, []); await page.close();
  },
  async "search"() {
    const page = await open("/icons.html"), left = () => page.locator("#grid button:visible").allTextContents(); assert.equal((await left()).length, 50);
    for (const [text, want] of [["pay", ["Card"]], ["delete", ["Bin"]], ["AI", ["Robot"]], ["theme", ["Sun", "Moon"]]]) { await page.fill("#find", text); assert.deepEqual(await left(), want); }
    await page.fill("#find", "banana"); assert.match(await page.textContent("#none"), /no icon for “banana” yet/); assert.ok(await page.isVisible("#none")); if (shots) await page.screenshot({ path: `${shots}/none.png` }); await page.fill("#find", ""); assert.equal((await left()).length, 50); assert.ok(!(await page.isVisible("#none"))); await page.close();
  },
  async "phone, and less motion"() {
    const page = await open("/icons.html", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" }); await drawn(page, 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "scrolls sideways"); await page.locator("#grid").scrollIntoViewIfNeeded(); await drawn(page, 9); await page.waitForTimeout(800); assert.ok(await page.locator("#copy").evaluate((b) => { const r = b.getBoundingClientRect(); return r.top > 0 && r.bottom <= innerHeight; }), "copy is out of reach"); if (shots) await page.screenshot({ path: `${shots}/phone.png` });
    await page.waitForTimeout(500); const was = await look(page, "#grid canvas"); await page.locator("#grid button").first().tap(); await page.waitForTimeout(250); assert.equal(await look(page, "#grid canvas"), was); assert.deepEqual(page.errors, []); await page.close();
  },
  async "react: strict mode, a new color, play and unmount"() {
    const entry = `import { Icon } from "./dist/icons-react.js"; import { createElement as h, StrictMode, useState } from "react"; import { createRoot } from "react-dom/client"; function App() { const [p, set] = useState({ name: "bell", size: 64 }); window.set = (n) => set((o) => ({ ...o, ...n })); return p.gone ? null : h(Icon, p); } createRoot(document.body.appendChild(document.createElement("div"))).render(h(StrictMode, null, h(App)));`;
    const js = (await build({ stdin: { contents: entry, resolveDir: at("..").pathname }, bundle: true, write: false, format: "iife", logLevel: "error", define: { "process.env.NODE_ENV": '"development"' } })).outputFiles[0].text;
    const page = await open("/blank"), change = async (props, wait) => { await page.evaluate((p) => set(p), props); await page.waitForTimeout(wait); return look(page, "canvas"); }; await page.addScriptTag({ content: js }); await drawn(page, 1); await page.waitForTimeout(300);
    const first = await look(page, "canvas"); assert.equal(await page.locator("canvas").count(), 1); assert.equal((await page.locator("canvas").boundingBox()).width, 64);
    const blue = await change({ color: "#3b7bff" }, 300); assert.notEqual(blue, first); assert.notEqual(await change({ play: 1 }, 250), blue); await page.waitForTimeout(2300); assert.equal(await look(page, "canvas"), blue); assert.notEqual(await change({ name: "bag" }, 600), blue);
    await page.evaluate(() => set({ gone: true })); await page.waitForTimeout(100); assert.equal(await page.locator("canvas").count(), 0); assert.deepEqual(page.errors, []); await page.close();
  },
  async "says what is wrong"() {
    const page = await open("/blank"); const said = await page.evaluate(async () => { const { icon } = await import("/dist/icons.js"), out = []; for (const go of [() => icon(document.createElement("canvas"), "nope"), () => icon(document.createElement("canvas"), "bell", { color: "red" })]) try { go(); out.push("nothing"); } catch (e) { out.push(e.message); } return out; });
    assert.match(said[0], /no icon called "nope"/); assert.match(said[1], /"red" isn't a color/); await page.close();
  },
};
let bad = 0;
try { for (const [name, test] of Object.entries(tests)) if (name.includes(process.argv[2] ?? "")) try { await test(); console.log(`ok   ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}: ${e.message.slice(0, 500)}`); } } finally { await browser.close(); server.close(); }
process.exitCode = bad ? 1 : 0;
