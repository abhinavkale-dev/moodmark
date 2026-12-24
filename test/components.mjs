// Drives every ready-made component in real Chrome. `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const url = new URL("../site/components.html", import.meta.url).href;
const args = ["--use-angle=metal", "--enable-gpu", "--use-fake-device-for-media-stream"];
const [browser, denied] = await Promise.all([chromium.launch({ channel: "chrome", args: [...args, "--use-fake-ui-for-media-stream"] }), chromium.launch({ channel: "chrome", args: [...args, "--deny-permission-prompts"] })]);

const open = async (options = {}, from = browser) => {
  const context = await from.newContext({ viewport: { width: 1280, height: 900 }, ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(() => { const real = MediaDevices.prototype.getUserMedia; window.tracks = []; MediaDevices.prototype.getUserMedia = async function (o) { const s = await real.call(this, o); window.tracks.push(...s.getTracks()); return s; }; });
  await page.goto(url);
  return { page, errors, done: async () => { assert.deepEqual(errors, []); await context.close(); } };
};
const see = (page, area, text, timeout = 9000) => page.locator(`#${area}`).getByText(text, { exact: true }).locator("visible=true").first().waitFor({ timeout });
const file = { name: "quarterly-report.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7") };

const tests = {
  async "chat: Enter sends, Shift+Enter does not, reply finishes"() {
    const { page, done } = await open(), box = page.locator("#chat textarea");
    await box.fill("One"); await box.press("Shift+Enter"); assert.equal(await box.inputValue(), "One\n");
    await box.press("Enter"); assert.equal(await box.inputValue(), "");
    await see(page, "chat", "Thinking"); await see(page, "chat", "Reading 14 files");
    await page.locator("#chat canvas[data-state=done], #chat .turn:last-child canvas").first().waitFor();
    await page.waitForFunction(() => document.querySelector("#chat .log").textContent.includes("reply is complete."), null, { timeout: 9000 });
    await done();
  },
  async "chat: stop, then send again, shows only the new reply"() {
    const { page, done } = await open(), box = page.locator("#chat textarea");
    await box.fill("First"); await box.press("Enter"); await page.locator("#chat").getByRole("button", { name: "Stop" }).click(); await see(page, "chat", "Stopped");
    await box.fill("Second"); await box.press("Enter");
    await page.waitForFunction(() => document.querySelector("#chat .log").textContent.includes("reply is complete."), null, { timeout: 12000 });
    const text = await page.locator("#chat .turn", { hasText: "First" }).innerText(); assert.ok(!text.includes("sample reply"), text);
    await done();
  },
  async "agent run: logo lands on each step, restart mid-run is clean"() {
    const { page, done } = await open(); await page.locator("#agent").scrollIntoViewIfNeeded(); await see(page, "agent", "2 pages");
    await page.locator("#agent").getByRole("button", { name: "Run again" }).click(); assert.equal(await page.locator("#agent small").count(), 0);
    for (let i = 0; i < 2; i++) { await page.waitForFunction((n) => document.querySelectorAll("#agent [data-step]")[n].getAttribute("aria-current") === "step", i); await page.waitForTimeout(750); const [logo, row] = await page.evaluate((n) => [document.querySelector("#agent .mm-run-logo"), document.querySelectorAll("#agent [data-step]")[n]].map((e) => { const r = e.getBoundingClientRect(); return r.y + r.height / 2; }), i); assert.ok(Math.abs(logo - row) < 1, `${logo} ${row}`); }
    await see(page, "agent", "212 passed", 14000); await done();
  },
  async "voice: hears the microphone, then releases it"() {
    const { page, done } = await open(), button = page.locator("#voice .mm-voice button");
    await button.click(); await see(page, "voice", "Listening"); assert.equal(await button.getAttribute("aria-pressed"), "true"); await see(page, "voice", "0:01");
    await button.click(); await see(page, "voice", "Thinking"); assert.deepEqual(await page.evaluate(() => window.tracks.map((t) => t.readyState)), ["ended"]); await see(page, "voice", "Tap to talk"); await done();
  },
  async "voice: refused microphone says what to do"() {
    const { page, done } = await open({}, denied); await page.locator("#voice .mm-voice button").click(); await see(page, "voice", "Allow the microphone in your browser, then try again."); await done();
  },
  async "upload: drop, progress, cancel, choose again"() {
    const { page, done } = await open(), box = page.locator("#upload .mm-upload"); await box.scrollIntoViewIfNeeded();
    const data = await page.evaluateHandle(() => { const d = new DataTransfer(); d.items.add(new File(["x"], "photo.png", { type: "image/png" })); return d; });
    await box.dispatchEvent("dragover", { dataTransfer: data }); await see(page, "upload", "Let go to upload"); await box.dispatchEvent("drop", { dataTransfer: data }); await see(page, "upload", "photo.png");
    await page.waitForFunction(() => +document.querySelector("#upload [role=progressbar]").ariaValueNow > 20); await page.locator("#upload").getByRole("button", { name: "Cancel" }).click(); await see(page, "upload", "Drop a file here");
    await page.waitForTimeout(400); await see(page, "upload", "Drop a file here"); await page.locator("#upload input").setInputFiles(file); await see(page, "upload", "Uploaded"); await done();
  },
  async "action button: one run per click, fails, retries, keeps its width"() {
    const { page, done } = await open(), button = page.locator("#button .mm-action").nth(1); await button.scrollIntoViewIfNeeded(); const width = async () => (await button.boundingBox()).width, first = await width();
    await button.focus(); await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); assert.equal(await button.getAttribute("aria-label"), "Saving"); assert.equal(await width(), first);
    await page.waitForFunction(() => document.querySelectorAll("#button .mm-action")[1].ariaLabel === "Try again"); assert.equal(await width(), first);
    await button.click(); await page.waitForFunction(() => document.querySelectorAll("#button .mm-action")[1].ariaLabel === "Saved"); await page.waitForFunction(() => document.querySelectorAll("#button .mm-action")[1].ariaLabel === "Save, fails once"); await done();
  },
  async "toast: fails, retries, closes itself, waits while pointed at"() {
    const { page, done } = await open(), toast = page.locator("#toast .mm-toast"); await page.locator("#toast").getByRole("button", { name: "Export, but fail" }).click(); await see(page, "toast", "The export stopped");
    await toast.getByRole("button", { name: "Try again" }).click(); await see(page, "toast", "Report ready"); await toast.hover(); await page.waitForTimeout(4400); assert.equal(await toast.count(), 1);
    await page.mouse.move(5, 5); await toast.waitFor({ state: "detached", timeout: 6000 }); await done();
  },
  async "toast: still closes itself after a keyboard retry, and after closing and reopening"() {
    const { page, done } = await open(), toast = page.locator("#toast .mm-toast"), start = page.locator("#toast").getByRole("button", { name: "Export, but fail" }); await start.focus(); await page.keyboard.press("Enter"); await see(page, "toast", "The export stopped");
    await toast.getByRole("button", { name: "Try again" }).focus(); await page.keyboard.press("Enter"); await see(page, "toast", "Report ready"); await toast.waitFor({ state: "detached", timeout: 6000 });
    await page.locator("#toast").getByRole("button", { name: "Export report" }).click(); await toast.getByRole("button", { name: "Close" }).click(); await toast.waitFor({ state: "detached" }); await page.mouse.move(5, 5);
    await page.locator("#toast").getByRole("button", { name: "Export report" }).press("Enter"); await see(page, "toast", "Report ready"); await toast.waitFor({ state: "detached", timeout: 6000 }); await done();
  },
  async "tab icon: working, then a tick, then the page's own icon"() {
    const { page, done } = await open(), href = () => page.evaluate(() => document.querySelector("link[rel~=icon]").href); await page.locator("#tab").scrollIntoViewIfNeeded(); assert.match(await href(), /^data:image\/svg/);
    await page.locator("#tab").getByRole("button", { name: "Start a job" }).click(); await see(page, "tab", "Now switch to another tab"); await page.waitForFunction(() => document.querySelector("link[rel~=icon]").href.startsWith("data:image/png") && document.querySelector("#tab .tab img").src.startsWith("data:image/png"), null, { timeout: 5000 }); assert.equal(await page.locator("#tab .tab img").getAttribute("src").then((s) => s.slice(0, 14)), "data:image/png");
    await see(page, "tab", "Done. The tick waits until you’re back"); await page.waitForFunction(() => document.querySelector("link[rel~=icon]").href.startsWith("data:image/svg"), null, { timeout: 5000 }); await done();
  },
  async "splash: lands exactly on the header logo, even when restarted"() {
    const { page, done } = await open(); await page.locator("#splash").scrollIntoViewIfNeeded(); await page.locator("#splash .mm-splash").waitFor({ state: "detached", timeout: 9000 });
    await page.locator("#splash").getByRole("button", { name: "Load again" }).click(); await page.waitForFunction(() => document.querySelector("#splash .mm-splash")?.dataset.ready === "true");
    const gap = await page.evaluate(async () => { const fly = document.querySelector("#splash .mm-splash > div"), run = fly.getAnimations()[0]; run.pause(); run.currentTime = 699.99; const a = fly.getBoundingClientRect(), b = document.querySelector("#splash .app-bar span").getBoundingClientRect(); run.play(); return Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(a.width - b.width); });
    assert.ok(gap < 1, String(gap)); await page.locator("#splash .mm-splash").waitFor({ state: "detached" }); assert.equal(await page.locator("#splash .app-bar span").evaluate((e) => getComputedStyle(e).visibility), "visible"); await done();
  },
  async "system map: a request goes through, or a part is down"() {
    const { page, done } = await open(), map = page.locator("#map"), part = (id, state) => map.locator(`[data-part=${id}][data-state=${state}]`).waitFor(); await map.scrollIntoViewIfNeeded();
    await map.getByRole("button", { name: "Send a request" }).click(); await part("server", "working"); await part("database", "done"); await part("browser", "done");
    await map.getByRole("button", { name: "Send it, but fail" }).click(); await part("database", "error"); await map.getByText("Down", { exact: true }).waitFor(); await done();
  },
  async "your logo, bad file, dark, copy"() {
    const { page, done } = await open({ permissions: ["clipboard-read", "clipboard-write"] }), pick = page.locator(".picker input");
    await pick.setInputFiles({ name: "notes.svg", mimeType: "image/svg+xml", buffer: Buffer.from("hello") }); await page.getByRole("alert").waitFor();
    await pick.setInputFiles({ name: "mark.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#0a7" d="M12 2 22 20H2z"/></svg>') }); await page.getByRole("button", { name: "Your logo" }).waitFor(); assert.equal(await page.getByRole("alert").count(), 0);
    await page.getByRole("button", { name: "Dark" }).click(); assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
    await page.locator("#agent .copy").click(); assert.match(await page.evaluate(() => navigator.clipboard.readText()), /export function AgentRun/); await done();
  },
  async "phone: nothing overflows and every target is at least 40px"() {
    const { page, done } = await open({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }); await page.locator("#toast").getByRole("button", { name: "Export report" }).click(); await see(page, "toast", "Report ready");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("button, a, label")].map((e) => [e.textContent || e.ariaLabel, e.getBoundingClientRect()]).filter(([, r]) => r.height && (r.height < 40 || r.width < 40)).map(([t, r]) => `${t} ${r.width}x${r.height}`)), []); await done();
  },
  async "reduced motion: splash fades without flying"() {
    const { page, done } = await open({ reducedMotion: "reduce" }); await page.locator("#splash").scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelector("#splash .mm-splash")?.dataset.ready === "true"); const frames = await page.evaluate(() => document.querySelector("#splash .mm-splash > div").getAnimations()[0].effect.getKeyframes().some((k) => k.transform)); assert.equal(frames, false); await page.locator("#splash .mm-splash").waitFor({ state: "detached" }); await done();
  },
};

const list = Object.entries(tests).filter(([name]) => name.includes(process.argv[2] ?? "")); // `node test/components.mjs splash` runs a part
let failed = 0;
// four pages at a time keeps the GPU from slowing the timers
await Promise.all(Array.from({ length: 4 }, async () => { for (let next; (next = list.shift()); ) try { await next[1](); console.log(`ok    ${next[0]}`); } catch (e) { failed++; console.log(`FAIL  ${next[0]}\n      ${e.message.split("\n").slice(0, 4).join("\n      ")}`); } }));
await Promise.all([browser.close(), denied.close()]);
process.exit(failed ? 1 : 0);
