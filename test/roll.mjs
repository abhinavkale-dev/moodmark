// Drives the steamroller over real pages. `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] }), script = readFileSync(new URL("../site/roll.js", import.meta.url), "utf8");
const open = async (file, options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.route("http://moodmark.localhost/**", (r) => { const path = fileURLToPath(new URL(`../site${new URL(r.request().url()).pathname}`, import.meta.url)); return existsSync(path) ? r.fulfill({ path }) : r.fulfill({ status: 404, body: "" }); });
  await page.goto(`http://moodmark.localhost/${file}`); await page.waitForTimeout(1200);
  const bar = page.locator("html > div").last(), start = async () => { if (file === "index.html") await page.locator("#roll").click(); else await page.addScriptTag({ content: script }); };
  return { page, bar, start, riding: () => page.waitForFunction(() => document.body.style.transform.length > 10, null, { timeout: 20000 }), solid: () => page.getByText("Your page is solid").waitFor({ timeout: 20000 }), done: async () => { assert.deepEqual(errors, []); await context.close(); } };
};
/** How many letters are hidden behind a solid one. */
const hidden = (page) => page.evaluate(() => CSS.highlights.get("moodmark-flat")?.size ?? 0);
const page0 = (page) => page.evaluate(() => [document.documentElement.style.cssText, document.body.style.cssText, [...document.querySelectorAll("body svg,body canvas,body img")].filter((e) => e.style.opacity === "0").length, document.documentElement.scrollWidth, document.documentElement.scrollHeight, document.documentElement.children.length, scrollY]);

const tests = {
  async "landing: letters turn solid as it passes, Stop rests, and flat puts everything back"() {
    const { page, start, riding, solid, done } = await open("index.html"), before = await page0(page);
    await start(); await riding(); assert.ok(await page.locator("#roll").isDisabled()); await page.waitForTimeout(6000); const some = await hidden(page); assert.ok(some > 60, String(some));
    await page.getByRole("button", { name: "Stop", exact: true }).click(); await solid();
    const now = await page0(page); assert.equal(now[1], before[1]); assert.equal(now[3], before[3]); assert.equal(now[4], before[4]);
    await page.getByRole("button", { name: "Make it flat" }).click(); assert.equal(await hidden(page), 0); assert.deepEqual((await page0(page)).slice(0, 6), before.slice(0, 6));
    assert.ok(await page.locator("#roll").isEnabled()); await start(); await riding(); await page.keyboard.press("Escape"); await solid(); await page.keyboard.press("Escape"); assert.equal(await hidden(page), 0); await done();
  },
  async "arrow keys take the wheel, and only what it covers turns solid"() {
    const { page, start, riding, done } = await open("uses.html"); await start(); await riding(); await page.waitForTimeout(700);
    await page.keyboard.down("ArrowUp"); await page.getByText("You’re driving").waitFor(); await page.waitForTimeout(2200); await page.keyboard.up("ArrowUp"); await page.waitForTimeout(1500);
    const parked = await hidden(page); assert.ok(parked > 3, String(parked)); await page.waitForTimeout(1200); assert.equal(await hidden(page), parked); await done();
  },
  async "other pages: it drives over them and gives them back"() {
    for (const file of ["components.html", "maker.html"]) { const { page, start, riding, solid, done } = await open(file), before = await page0(page); await start(); await riding(); await page.waitForTimeout(4000); assert.ok((await hidden(page)) > 5, file); await page.keyboard.press("Escape"); await solid(); await page.getByRole("button", { name: "Make it flat" }).click(); assert.deepEqual((await page0(page)).slice(0, 4), before.slice(0, 4), file); await done(); }
  },
  async "words that change afterwards are never covered by the old ones"() {
    const { page, start, solid, done } = await open("index.html", { reducedMotion: "reduce" }); await start(); await solid(); const all = await hidden(page);
    const words = page.locator(".readme [role=status]"), covered = () => words.evaluate((el) => [...CSS.highlights.get("moodmark-flat")].filter((range) => !range.collapsed && el.contains(range.startContainer)).length); assert.equal(await covered(), 17);
    await page.getByRole("button", { name: "Failing", exact: true }).click(); await page.waitForTimeout(300); assert.equal(await words.textContent(), "The build is failing"); assert.equal(await covered(), 10); assert.ok((await hidden(page)) <= all); await done();
  },
  async "phone: fits, and without motion it turns solid with no drive"() {
    const { page, start, solid, done } = await open("index.html", { viewport: { width: 375, height: 780 }, deviceScaleFactor: 2, reducedMotion: "reduce" }); await start(); await solid();
    assert.ok((await hidden(page)) > 300); assert.equal(await page.evaluate(() => document.body.style.transform), ""); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375); await done();
  },
  async "a finger steers it on a phone"() {
    const { page, bar, start, riding, done } = await open("index.html", { viewport: { width: 375, height: 780 }, hasTouch: true, isMobile: true }); await start(); await riding(); await page.getByText("Hold to steer").waitFor();
    const box = await bar.boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= 375, JSON.stringify(box));
    await page.dispatchEvent("body", "pointerdown", { pointerType: "touch", clientX: 190, clientY: 600, bubbles: true }); await page.waitForTimeout(1800); await page.dispatchEvent("body", "pointerup", { pointerType: "touch", bubbles: true }); assert.ok((await hidden(page)) > 0); await done();
  },
};

let failed = 0;
for (const [name, run] of Object.entries(tests)) { if (process.argv[2] && !name.includes(process.argv[2])) continue; try { await run(); console.log(`ok  ${name}`); } catch (error) { failed++; console.log(`FAIL  ${name}\n${error.message}`); } finally { await Promise.all(browser.contexts().map((context) => context.close())); } }
await browser.close();
process.exit(failed ? 1 : 0);
