// Uses the landing page like a visitor. `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const open = async (options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(new URL("../site/index.html", import.meta.url).href);
  return { page, press: (name) => page.getByRole("button", { name, exact: true }).click(), text: (q) => page.locator(q).textContent(), done: async () => { assert.deepEqual(errors, []); await context.close(); } };
};
const paper = (page) => page.locator("#hero").evaluate((el) => getComputedStyle(el).backgroundColor);
const drawn = (page, q) => page.locator(q).evaluate((c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 200));

const tests = {
  async "a state reaches the code and every example, and stops the tour"() {
    const { page, press, text, done } = await open();
    await press("Error"); await page.waitForTimeout(3000);
    assert.match(await text("#usage pre"), /state="error"/); assert.equal(await text(".chat span"), "I lost the connection"); assert.equal(await text(".save span"), "Didn’t save");
    await press("JavaScript"); assert.match(await text("#usage pre"), /logo\.set\("error"\)/);
    await press("Show the next state"); assert.match(await text("#usage pre"), /set\("idle"\)/);
    await press("Chrome"); assert.match(await text("#usage pre"), /finish: "chrome"/); await done();
  },
  async "the tour shows each state once, then rests"() {
    const { page, text, done } = await open();
    await page.locator("#states [aria-pressed=true]", { hasText: "Done" }).waitFor({ timeout: 14000 }); await page.locator("#states [aria-pressed=true]", { hasText: "Idle" }).waitFor({ timeout: 5000 });
    await page.waitForTimeout(2500); assert.match(await text("#usage pre"), /idle/); await done();
  },
  async "choosing a logo repaints the page and its tab icon"() {
    const { page, press, done } = await open(), before = await paper(page), icon = () => page.locator("link[rel=icon]").last().getAttribute("href");
    await page.waitForTimeout(700); const first = await icon();
    await press("Potted"); await page.waitForTimeout(900); assert.notEqual(await paper(page), before); await page.waitForFunction((first) => [...document.querySelectorAll("link[rel=icon]")].at(-1)?.getAttribute("href") !== first, first, { timeout: 4000 });
    for (const q of ["#big", ".chat canvas", ".tab canvas"]) { await page.locator(q).scrollIntoViewIfNeeded(); await page.waitForTimeout(400); assert.ok(await drawn(page, q), q); } await done();
  },
  async "your own logo: upload, and a clear message when it isn't an SVG"() {
    const { page, text, done } = await open(), before = await paper(page);
    await page.setInputFiles("#file", { name: "logo.png", mimeType: "image/png", buffer: Buffer.from("\x89PNG") }); await page.getByText("That isn’t an SVG").waitFor(); assert.equal(await paper(page), before);
    await page.setInputFiles("#file", { name: "bad.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg><oops") }); await page.waitForFunction(() => { const t = document.querySelector("#say").textContent; return t && !t.startsWith("That isn’t"); }); assert.equal(await paper(page), before);
    await page.setInputFiles("#file", { name: "ring.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><circle cx="12" cy="12" r="9"/></svg>') });
    await page.getByText("That’s yours").waitFor(); assert.ok(await drawn(page, "#big")); assert.notEqual(await paper(page), before); assert.equal(await page.locator("#logos [aria-pressed=true]").count(), 0);
    await page.getByRole("link", { name: "See it do nine jobs" }).click(); await page.locator("#app[data-own]").waitFor(); assert.equal(await page.locator("canvas[aria-label^=ring]").count(), 12);
    await page.getByRole("link", { name: "Logo maker" }).click(); await page.locator("#make:enabled").waitFor(); assert.equal(await page.locator("#samples [aria-pressed=true]").count(), 0);
    await page.goBack(); await page.getByRole("button", { name: "Back to the made-up ones" }).click(); await page.locator("#app:not([data-own])").waitFor(); assert.equal(await page.locator("canvas[aria-label^=ring]").count(), 0); await done();
  },
  async "use cases: every tile plays when pressed, and its caption opens the full example"() {
    const { page, done } = await open({ reducedMotion: "reduce" });
    assert.equal(await page.locator(".tile").count(), 15); assert.equal(await page.locator(".icons button").count(), 5); assert.deepEqual(await page.locator(".tile").evaluateAll((all) => all.filter((tile) => { const { left, right } = tile.getBoundingClientRect(); return [...tile.querySelectorAll("canvas")].some((c) => { const r = c.getBoundingClientRect(); return r.right - r.width / 5 > right || r.left + r.width / 5 < left; }); }).map((tile) => tile.id)), []);
    for (const [name, says] of [["A face for your voice agent", "I’m listening"], ["What your coding agents are doing", "Needs you"], ["A streak that worries", "29 days, 2 hours left"], ["Log in", "Wrong password"], ["Tell you the site is down", "The shop is down"]]) { await page.getByRole("button", { name: `Play: ${name}` }).click(); await page.locator(".tile").getByText(says, { exact: true }).waitFor({ timeout: 6000 }); }
    assert.ok(await page.locator("header nav").evaluate((nav) => nav.lastElementChild.getBoundingClientRect().right <= document.querySelector("#hero").getBoundingClientRect().right + 1));
    await page.setInputFiles("#file", { name: "ring.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><circle cx="12" cy="12" r="9"/></svg>') });
    await page.locator('#use-voice canvas[aria-label^="ring"]').waitFor(); assert.equal(await page.locator('#use-streak canvas[aria-label^="ring"]').count(), 0);
    for (const [caption, id] of [["A streak that worries", "streak"], ["Tell you the site is down", "uptime"]]) { await page.getByRole("link", { name: caption }).click(); await page.locator(`#${id}`).waitFor(); await page.waitForTimeout(600); assert.ok(await page.locator(`#${id}`).evaluate((el) => { const { top, bottom } = el.getBoundingClientRect(); return top < innerHeight && bottom > 0 && scrollY > 100; }), id); await page.goBack(); await page.locator("#tiles .tile").first().waitFor(); }
    await done();
  },
  async "the page's text stays readable on any logo's colours"() {
    const { page, done } = await open();
    for (const color of ["#000", "#fff", "#ffe600", "#0a5", "#e11", "#13f", "#f9c", "#777", "#7b2ff7", "#00e5ff"]) {
      await page.setInputFiles("#file", { name: `${color}.svg`, mimeType: "image/svg+xml", buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path fill="${color}" d="M0 0h9v9H0z"/></svg>`) });
      await page.locator(`#big[aria-label^="${color}"]`).waitFor();
      const ratio = await page.locator("#hero").evaluate((el) => { const g = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), light = (css) => { g.fillStyle = css; g.fillRect(0, 0, 1, 1); const [r, gr, b] = [...g.getImageData(0, 0, 1, 1).data].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * gr + 0.0722 * b; }, s = getComputedStyle(el), [a, b] = [light(s.color), light(s.backgroundColor)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); });
      assert.ok(ratio >= 7, `${color}: ${ratio.toFixed(1)}`);
    }
    await done();
  },
  async "making things: clips play on screen, and each one opens its maker"() {
    const { page, done } = await open(); await page.locator("#clips").evaluate((el) => el.scrollIntoView());
    await page.waitForFunction(() => [...document.querySelectorAll("#clips video")].slice(0, 3).every((clip) => !clip.paused && clip.currentTime > 0.2), undefined, { timeout: 8000 });
    for (const [name, title] of [["Announce something"], ["Tell a tiny story"], ["Explain how it works"], ["Make a sticker"], ["Play as anything", "This page ran away"]]) { await page.locator("#clips a").filter({ hasText: name }).click(); await page.getByRole("heading", { level: 1, name: title ?? name }).waitFor(); await page.goBack(); await page.locator("#clips").waitFor(); }
    await done();
  },
  async "install tabs, copying and the loudness slider"() {
    const { page, press, text, done } = await open({ permissions: ["clipboard-read", "clipboard-write"] });
    await press("bun"); await page.locator("#install .code button").click(); await page.getByText("Copied").waitFor(); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "bun add moodmark");
    await page.locator("#voice input").fill("0.25"); assert.match(await text("#level pre"), /level=\{0\.25\}/); await done();
  },
  async "phone width fits, and reduced motion skips the tour"() {
    const { page, text, done } = await open({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce" });
    await page.waitForTimeout(2000); assert.match(await text("#usage pre"), /idle/); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320); await done();
  },
};

let failed = 0;
await Promise.all(Object.entries(tests).map(async ([name, run]) => { try { await run(); console.log(`ok    ${name}`); } catch (error) { failed++; console.log(`FAIL  ${name}\n${error.message}`); } }));
await browser.close();
process.exitCode = failed ? 1 : 0;
