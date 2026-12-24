// Types words into the built city page and checks what goes up. Run `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const page404 = { status: 404, body: "" }, html = readFileSync(new URL("../site/city.html", import.meta.url));
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const open = async (query = "", options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"], ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.route("http://city.localhost/**", (r) => (new URL(r.request().url()).pathname === "/city.html" ? r.fulfill({ contentType: "text/html", body: html }) : r.fulfill(page404)));
  await page.goto(`http://city.localhost/city.html${query}`); await page.waitForFunction(() => document.querySelector("#view").getAttribute("aria-label").includes("spell")); return { page, errors, context };
};
const spelled = (page) => page.getAttribute("#view", "aria-label").then((l) => l.split("spell ")[1]);
const type = async (page, text) => { await page.fill("#word", text); await page.press("#word", "Enter"); };
try {
  await Promise.all([
    (async () => {
      const { page, errors, context } = await open(); assert.equal(await spelled(page), "MOOD MARK");
      for (const [typed, up, url] of [["crème brûlée", "CREME BRULEE", "CREME BRULEE"], ["i ❤️ you", "I♥ YOU", null], ["don’t panic!", "DON'T PANIC!", null], ["supercalifragilisticexp", "SUPERCALIF RAGILISTIC", null], ["7", "7", "7"]]) { await type(page, typed); const got = await spelled(page); assert.equal(got.replaceAll(" ", ""), up.replaceAll(" ", ""), typed); if (url) assert.equal(new URL(page.url()).searchParams.get("w"), url); }
      await type(page, "🚕🚕"); assert.match(await page.textContent("#note"), /can build letters/); assert.equal(await spelled(page), "7");
      await page.click("#link"); assert.match(await page.evaluate(() => navigator.clipboard.readText()), /\?w=7$/); assert.deepEqual(errors, []); await context.close(); console.log("ok typing, odd words and the link");
    })(),
    (async () => {
      const { page, errors, context } = await open("?w=hi+mum", { reducedMotion: "reduce" }); assert.equal(await spelled(page), "HI MUM"); assert.equal(await page.inputValue("#word"), "HI MUM");
      const shot = () => page.locator("#stage").screenshot(), a = await shot(); await page.waitForTimeout(400); assert.ok(a.equals(await shot()), "holds still for less motion");
      const [file] = await Promise.all([page.waitForEvent("download"), page.click("#picture")]); assert.equal(file.suggestedFilename(), "hi-mum.png"); const png = readFileSync(await file.path()); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1920, 1080]);
      assert.deepEqual(errors, []); await context.close(); console.log("ok less motion and the picture");
    })(),
  ]);
  await Promise.all([["every frame 33 ms, however few pixels", 0, 1280], ["slower with more pixels", 55, 1000]].map(async ([what, perScreen, width]) => { // Fewer pixels only where that helps.
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await context.newPage(); let least = 1280;
    await page.addInitScript((perScreen) => { window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), perScreen ? perScreen * (document.querySelector("#view").width / 1280) ** 2 : 33); }, perScreen);
    await page.route("http://city.localhost/**", (r) => r.fulfill({ contentType: "text/html", body: html })); await page.goto("http://city.localhost/city.html");
    for (let i = 0; i < 44; i++) { await page.waitForTimeout(250); least = Math.min(least, await page.evaluate(() => document.querySelector("#view").width)); }
    const end = await page.evaluate(() => document.querySelector("#view").width); assert.ok(least < 1000, `${what}: tries fewer pixels`); assert.ok(perScreen ? end < width : end === width, `${what}: ends at ${end}`); await context.close();
  })); console.log("ok sharpness: fewer pixels only where that helps");
  { // The video starts from the park, so it is about as long as the build.
    const { page, errors, context } = await open("?w=HI"), [file] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click("#video")]), film = readFileSync(await file.path()); assert.equal(file.suggestedFilename(), "hi.mp4"); assert.equal(film.toString("latin1", 4, 8), "ftyp"); assert.ok(film.length > 5e6); assert.equal(await page.isEnabled("#go"), true); assert.deepEqual(errors, []); await context.close(); console.log("ok the video");
  }
  { // The old word must really come down: its middle turns from red roof to grey yard, then the new one goes up.
    const { page, errors, context } = await open("?w=MOOD+MARK"), red = async () => { const shot = (await page.locator("#stage").screenshot()).toString("base64"); return page.evaluate(async (data) => { const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode(); const c = Object.assign(document.createElement("canvas"), { width: 1280, height: 800 }), g = c.getContext("2d"); g.drawImage(image, 0, 0); const { data: px } = g.getImageData(300, 160, 640, 400); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 190 && px[i + 1] < 110 && px[i + 2] < 100) n++; return n / 256000; }, shot); };
    const until = async (ok, what) => { for (let i = 0; i < 60; i++) { if (ok(await red())) return; await page.waitForTimeout(250); } assert.fail(what); };
    await until((v) => v > 0.2, "the first word goes up"); await type(page, "I"); await until((v) => v < 0.02, "the old word comes down"); await until((v) => v > 0.03, "the new word goes up"); assert.deepEqual(errors, []); await context.close(); console.log("ok one word replaces another");
  }
  for (const [width, height] of [[375, 812], [390, 664], [844, 390], [768, 1024], [1440, 900]]) { const { page, context } = await open("?w=HELLO", { viewport: { width, height } }); assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll("button,input")].filter((e) => { const b = e.getBoundingClientRect(); return b.height < 44 || b.left < 0 || b.right > innerWidth || e.scrollWidth > e.clientWidth + 1; }).length]), [0, 0], `${width}x${height}`); await context.close(); }
  console.log("ok five screen sizes");
} finally { await browser.close(); }
