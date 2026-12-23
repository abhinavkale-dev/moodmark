// Exports real GIFs from the logo maker and plays the nine jobs. `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const open = async (file, options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1360, height: 860 }, ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(new URL(`../site/${file}.html`, import.meta.url).href);
  return { page, done: async () => { assert.deepEqual(errors, []); await context.close(); } };
};
const ready = (page) => page.locator("#make:enabled").waitFor();
const press = (page, root, name) => page.locator(`#${root}`).getByRole("button", { name, exact: true }).click();
const save = async (page) => { const [file] = await Promise.all([page.waitForEvent("download"), page.click("#make")]); return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) }; };
// Chrome decodes the file, so this checks what people will really see.
const decode = (page, bytes) => page.evaluate(async (text) => {
  const data = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), decoder = new ImageDecoder({ data, type: "image/gif" });
  await decoder.completed; await decoder.tracks.ready;
  const { frameCount, repetitionCount } = decoder.tracks.selectedTrack, looks = new Set(), c = new OffscreenCanvas(1, 1), g = c.getContext("2d", { willReadFrequently: true });
  let size, corner, filled = 0;
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) { const { image } = await decoder.decode({ frameIndex }); size = image.displayWidth; c.width = c.height = size; g.drawImage(image, 0, 0); const px = g.getImageData(0, 0, size, size).data; corner = [...px.slice(0, 4)]; filled = Math.max(filled, px.filter((v, i) => i % 4 === 3 && v).length); looks.add(px.reduce((h, v) => (h * 31 + v) | 0, 7)); image.close(); }
  return { frameCount, loops: repetitionCount === Infinity, size, corner, filled: filled / size / size, looks: looks.size };
}, bytes.toString("base64"));
const RING = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><circle cx="12" cy="12" r="9"/></svg>';

const tests = {
  async "emoji: every move loops, is see-through and stays under 128 KB"() {
    const { page, done } = await open("maker"); await ready(page); await press(page, "samples", "Potted"); await press(page, "sizes", "Emoji");
    for (const [move, frames] of Object.entries({ Jump: 24, Spin: 40, Wave: 32, Tick: 60, Think: 48, Talk: 40, Flop: 60, Float: 60 })) {
      await press(page, "moves", move); const { name, bytes } = await save(page), gif = await decode(page, bytes);
      assert.equal(name, `potted-${move.toLowerCase()}.gif`); assert.ok(bytes.length <= 128 * 1024, `${move} is ${bytes.length} bytes`);
      assert.deepEqual([gif.frameCount, gif.loops, gif.size, gif.corner[3]], [frames, true, 128, 0], move); assert.ok(gif.looks > 8 && gif.filled > 0.1, `${move} ${gif.looks} ${gif.filled}`);
    }
    await done();
  },
  async "background colour reaches the file"() {
    const { page, done } = await open("maker"); await ready(page); await press(page, "colors", "Background #16181d");
    const gif = await decode(page, (await save(page)).bytes); assert.equal(gif.size, 256); [22, 24, 29].forEach((v, i) => assert.ok(Math.abs(gif.corner[i] - v) <= 4, String(gif.corner))); await done();
  },
  async "your own file: upload, paste, and a clear message when it isn't an SVG"() {
    const { page, done } = await open("maker"); await ready(page);
    await page.setInputFiles("#file", { name: "logo.png", mimeType: "image/png", buffer: Buffer.from("\x89PNG") }); await page.getByText("That isn’t an SVG").waitFor();
    assert.ok(await page.locator("#make").isEnabled(), "the last good logo still works");
    await page.setInputFiles("#file", { name: "Ring Mark.svg", mimeType: "image/svg+xml", buffer: Buffer.from(RING) }); await page.locator("#samples [aria-pressed=true]").waitFor({ state: "detached" });
    assert.equal((await save(page)).name, "ring-mark-jump.gif"); assert.match(await page.textContent("#snippet"), /src="ring-mark-jump\.gif" width="160" alt="Ring Mark"/);
    await page.evaluate((svg) => { const data = new DataTransfer(); data.setData("text", svg); dispatchEvent(new ClipboardEvent("paste", { clipboardData: data })); }, RING);
    await page.waitForTimeout(400); assert.equal((await save(page)).name, "my-logo-jump.gif"); await done();
  },
  async "changing a choice drops the GIF being made"() {
    const { page, done } = await open("maker"); await ready(page); await press(page, "sizes", "Big");
    let saved = 0; page.on("download", () => saved++);
    await page.evaluate(() => { document.getElementById("make").click(); setTimeout(() => [...document.querySelectorAll("#moves button")].find((b) => b.textContent === "Spin").click(), 60); });
    await page.waitForTimeout(2500); assert.equal(saved, 0); assert.match((await save(page)).name, /spin/); await done();
  },
  async "phone width fits"() {
    for (const file of ["maker", "jobs"]) { const { page, done } = await open(file, { viewport: { width: 375, height: 812 } }); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375, file); await done(); }
  },
  async "jobs: each one answers a press"() {
    const { page, done } = await open("jobs"), job = (id) => page.locator(`#${id}`), see = (id, text) => job(id).getByText(text, { exact: true }).first().waitFor({ timeout: 7000 }), hit = (id, name) => job(id).getByRole("button", { name, exact: true }).click();
    await job("login").locator("input").fill("rose"); await hit("login", "Log in"); await see("login", "Wrong password. Try again"); await job("login").locator("input").fill("tulip"); await hit("login", "Log in"); await see("login", "Welcome back");
    await hit("quiz", "mar"); await see("quiz", "No, mar is sea"); await hit("quiz", "sol"); await see("quiz", "Yes, sol");
    await hit("uptime", "Break it"); await see("uptime", "Potted is down"); await hit("uptime", "Restart it"); await see("uptime", "Everything is up");
    await hit("till", "Tap to pay"); await see("till", "Come on in");
    await hit("board", "Sell something"); await see("board", "£2,450");
    await hit("player", "Play"); await see("player", "Playing"); await hit("player", "Stop"); await see("player", "Press play for sound");
    await hit("group", "Start the call"); await see("group", "It went out at six this morning.");
    await hit("timer", "Focus for five seconds"); await see("timer", "Walk the dog"); await done();
  },
  async "jobs: a missing page falls over and comes back"() {
    const { page, done } = await open("jobs"), lost = page.locator("#lost"); await lost.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await lost.getByText("This page has passed on.").waitFor(); await lost.getByRole("button", { name: "Bring it back" }).click(); await lost.getByRole("button", { name: "Lose it again" }).waitFor(); await done();
  },
};

let failed = 0;
await Promise.all(Object.entries(tests).map(async ([name, run]) => { try { await run(); console.log(`ok    ${name}`); } catch (error) { failed++; console.log(`FAIL  ${name}\n${error.message}`); } }));
await browser.close();
process.exitCode = failed ? 1 : 0;
