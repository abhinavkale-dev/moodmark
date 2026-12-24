// Makes real files on the Make page and decodes them. `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const open = async (hash, options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(new URL(`../site/make.html#${hash}`, import.meta.url).href);
  await page.locator("#save button").first().waitFor();
  return { page, press: (name) => page.getByRole("button", { name, exact: true }).click(), done: async () => { assert.deepEqual(errors, []); await context.close(); } };
};
const save = async (page, name) => { const [file] = await Promise.all([page.waitForEvent("download", { timeout: 120000 }), page.getByRole("button", { name }).click()]); return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) }; };
// Plays the file in Chrome over magenta, and reads a corner and how many colours there are at three moments.
const watch = (page, bytes, type) => page.evaluate(async ([text, type]) => {
  const video = Object.assign(document.createElement("video"), { muted: true, src: URL.createObjectURL(new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type })) });
  await new Promise((ok, no) => { video.onloadeddata = ok; video.onerror = () => no(new Error("Chrome can't play it")); });
  const { videoWidth: width, videoHeight: height, duration } = video, g = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true }), looks = [];
  for (const part of [0.25, 0.5, 0.97]) {
    await new Promise((ok) => { video.onseeked = ok; video.currentTime = duration * part; });
    g.fillStyle = "#f0f"; g.fillRect(0, 0, width, height); g.drawImage(video, 0, 0);
    const { data } = g.getImageData(0, 0, width, height), colors = new Set();
    for (let i = 0; i < data.length; i += 404) colors.add((data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4));
    const spots = [0.2, 0.4, 0.6, 0.8].flatMap((y) => [0.2, 0.4, 0.6, 0.8].flatMap((x) => { const i = (Math.floor(y * height) * width + Math.floor(x * width)) * 4; return [...data.slice(i, i + 3)]; }));
    looks.push({ corner: [...data.slice(0, 3)], colors: colors.size, spots });
  }
  return { width, height, duration, looks };
}, [bytes.toString("base64"), type]);
// A whole place in every shot, never a flat background, and a different shot each time.
const full = ({ looks }) => looks.every((look) => look.colors > 150) && looks.slice(1).every((look, n) => look.spots.reduce((sum, v, i) => sum + Math.abs(v - looks[n].spots[i]), 0) / look.spots.length > 12);
const near = (a, b, by = 12) => a.every((v, i) => Math.abs(v - b[i]) <= by);
const PHOTO = async (page) => Buffer.from(await page.evaluate(() => { const c = Object.assign(document.createElement("canvas"), { width: 640, height: 400 }), g = c.getContext("2d"), sky = g.createLinearGradient(0, 0, 0, 400); sky.addColorStop(0, "#2a6fdb"); sky.addColorStop(1, "#ffb070"); g.fillStyle = sky; g.fillRect(0, 0, 640, 400); return c.toDataURL("image/jpeg").split(",")[1]; }), "base64");

const tests = {
  async "launch: a full size MP4 with the words you typed"() {
    const { page, done } = await open("launch"); await page.getByLabel("First words").fill("Hi, it’s 5% off!");
    const { name, bytes } = await save(page, "Download video"), film = await watch(page, bytes, "video/mp4");
    assert.equal(name, "hi-it-s-5-off.mp4"); assert.deepEqual([film.width, film.height], [1920, 1080]); assert.ok(Math.abs(film.duration - 10) < 0.1, String(film.duration));
    assert.ok(full(film), JSON.stringify(film.looks)); await done();
  },
  async "story and explainer: tall and square files, and a stop that goes wrong ends it early"() {
    const { page, press, done } = await open("story"); await press("Square"); await press("Remove scene 3"); await press("Remove scene 2");
    const story = await watch(page, (await save(page, "Download video")).bytes, "video/mp4"); assert.deepEqual([story.width, story.height, Math.round(story.duration)], [1080, 1080, 3]); assert.ok(story.looks.every((look) => look.colors > 150), JSON.stringify(story.looks));
    await page.getByRole("link", { name: "Explainer" }).click(); await press("Tall"); const says = () => page.textContent("#say"), whole = parseFloat(await says());
    await page.getByLabel("Goes wrong at").selectOption({ label: "Stop 1, You" }); assert.ok(parseFloat(await says()) < whole);
    const { name, bytes } = await save(page, "Download video"), film = await watch(page, bytes, "video/mp4"); assert.equal(name, "how-your-parcel-reaches-you.mp4"); assert.deepEqual([film.width, film.height], [1080, 1920]); assert.ok(full(film), JSON.stringify(film.looks)); await done();
  },
  async "sticker: see-through GIF and WebM, and a flat green MP4"() {
    const { page, done } = await open("sticker");
    const gif = await save(page, "Download GIF"); assert.equal(gif.name, "new.gif");
    const seen = await page.evaluate(async (text) => { const decoder = new ImageDecoder({ data: Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), type: "image/gif" }); await decoder.completed; await decoder.tracks.ready; const { frameCount, repetitionCount } = decoder.tracks.selectedTrack, { image } = await decoder.decode({ frameIndex: 9 }), g = new OffscreenCanvas(480, 480).getContext("2d"); g.drawImage(image, 0, 0); const { data } = g.getImageData(0, 0, 480, 480); return [frameCount, repetitionCount === Infinity, image.displayWidth, data[3], data.some((v, i) => i % 4 === 3 && v === 255)]; }, gif.bytes.toString("base64"));
    assert.deepEqual(seen, [60, true, 480, 0, true]);
    const clear = await watch(page, (await save(page, "See-through WebM")).bytes, "video/webm"); assert.ok(clear.looks.every(({ corner, colors }) => near(corner, [255, 0, 255], 4) && colors > 8), JSON.stringify(clear.looks));
    const green = await watch(page, (await save(page, "Green screen MP4")).bytes, "video/mp4"); assert.ok(green.looks.every(({ corner }) => near(corner, [0, 177, 64], 14)), JSON.stringify(green.looks)); await done();
  },
  async "picking: an emoji, a photo, a drawing, and clear messages for the rest"() {
    const { page, press, done } = await open("launch"), face = page.locator(".pick").first(), change = () => face.click(), closed = () => page.locator("#picker").waitFor({ state: "hidden" });
    await change(); await press("Use it"); await page.getByText("Type an emoji or a letter first.").waitFor(); await page.locator("#picker input").first().fill("🦊"); await press("Use it"); await closed(); assert.match(await face.getAttribute("aria-label"), /🦊/);
    await change(); await page.setInputFiles("#file", { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") }); await page.getByText("isn’t a picture this browser can open").waitFor(); assert.match(await face.getAttribute("aria-label"), /🦊/);
    await page.setInputFiles("#file", { name: "bad.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg><oops") }); await page.locator("#picker p[data-bad]").waitFor();
    await page.setInputFiles("#file", { name: "beach day.jpg", mimeType: "image/jpeg", buffer: await PHOTO(page) }); await closed(); assert.match(await face.getAttribute("aria-label"), /beach day/);
    await change(); await page.setInputFiles("#file", { name: "badge.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="300" viewBox="0 0 120 30"><rect width="120" height="30" rx="8" fill="#7a2bff"/><path d="M12 8h30v14H12z" fill="#fff"/></svg>') }); await closed(); assert.match(await face.getAttribute("aria-label"), /badge/);
    await page.waitForFunction(() => { const c = document.querySelector("#view"), { data } = c.getContext("2d").getImageData(0, 0, c.width, c.height); let n = 0; for (let i = 0; i < data.length; i += 16) if (data[i + 2] > data[i + 1] + 70 && data[i] > data[i + 1] + 15) n++; return n > 300; }, null, { timeout: 20000 });
    await change(); await press("Trophy"); await closed(); assert.match(await face.getAttribute("aria-label"), /Trophy/); await done();
  },
  async "changing something while it films drops that file"() {
    const { page, press, done } = await open("launch"); let files = 0; page.on("download", () => files++);
    await press("Download video"); await page.getByText(/Making it, \d+%/).waitFor({ timeout: 20000 }); await page.getByLabel("Last words").fill("Tomorrow"); await page.getByText("that one was dropped").waitFor(); assert.equal(files, 0); assert.ok(await page.getByRole("button", { name: "Download video" }).isEnabled()); await done();
  },
  async "every starting point draws, with no words and with far too many"() {
    const { page, done } = await open("launch"), blank = () => page.locator("#view").evaluate((c) => { const { data } = c.getContext("2d").getImageData(0, 0, c.width, c.height), first = data.slice(0, 4).join(); for (let i = 0; i < data.length; i += 44) if (data.slice(i, i + 4).join() !== first) return false; return true; });
    for (const kind of ["Launch", "Story", "Sticker", "Explainer"]) {
      await page.getByRole("link", { name: kind }).click(); await page.locator(`#kinds a[aria-current]`, { hasText: kind }).waitFor();
      for (const idea of await page.locator("#ideas button").all()) { await idea.click(); await page.waitForTimeout(900); assert.ok(!(await blank()), `${kind}: ${await idea.textContent()}`); }
      for (const words of ["W".repeat(80), "a b c d e f g h i j k l m n o p", ""]) { for (const input of await page.locator("#fields input:not([type])").all()) await input.fill(words); await page.waitForTimeout(150); }
    }
    await done();
  },
  async "phone: fits, and stays still when motion is unwelcome"() {
    const { page, done } = await open("story", { viewport: { width: 375, height: 780 }, reducedMotion: "reduce" });
    for (const kind of ["Story", "Launch", "Sticker", "Explainer"]) { await page.getByRole("link", { name: kind }).click(); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375, kind); }
    await page.waitForTimeout(3000); const look = () => page.locator("#view").evaluate((c) => c.toDataURL()), before = await look(); await page.waitForTimeout(500); assert.equal(await look(), before); await page.getByRole("button", { name: "Play" }).click(); await page.waitForTimeout(500); assert.notEqual(await look(), before); await done();
  },
};

let failed = 0;
for (const [name, run] of Object.entries(tests)) { if (process.argv[2] && !name.includes(process.argv[2])) continue; try { await run(); console.log(`ok  ${name}`); } catch (error) { failed++; console.log(`FAIL  ${name}\n${error.message}`); } finally { await Promise.all(browser.contexts().map((context) => context.close())); } }
await browser.close();
process.exit(failed ? 1 : 0);
