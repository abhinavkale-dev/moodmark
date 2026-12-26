// Uses the landing page like a visitor. `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const site = new URL("../site/index.html", import.meta.url), ring = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><circle cx="12" cy="12" r="9"/></svg>');
const open = async (options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options }), page = await context.newPage(), errors = [], asked = [];
  // Files load the way they do on the web. Pages read straight from disk may not load scripts.
  await page.route("http://moodmark.localhost/**", (r) => { const file = new URL(`.${new URL(r.request().url()).pathname}`, site); asked.push(file.href); return existsSync(file) ? r.fulfill({ path: fileURLToPath(file) }) : r.fulfill({ status: 404, body: "" }); });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("http://moodmark.localhost/index.html"); await page.locator("#give").waitFor();
  return { page, asked, press: (name) => page.getByRole("button", { name, exact: true }).click(), see: (words, ms = 6000) => page.getByText(words, { exact: true }).first().waitFor({ timeout: ms }), code: (q) => page.locator(`${q} .code pre`).textContent(), done: async () => { assert.deepEqual(errors, []); await context.close(); } };
};
const upload = (page, name, buffer, mimeType = "image/svg+xml") => page.setInputFiles("#file", { name, mimeType, buffer });
const picture = (page, q) => page.locator(q).evaluate((c) => c.toDataURL());
const buy = async ({ press, see, code }) => {
  await see("Your bag is empty"); await press("Add to bag"); await see("1 plant in your bag"); await press("Add to bag"); await see("2 plants in your bag"); assert.match(await code("#shop"), /"bag" play=\{items\}/);
  await press("Pay £48"); await see("Paid £48"); assert.match(await code("#shop"), /"check" play=\{paid\}/); await press("Send it out"); await see("On its way"); await press("Shop again"); await see("Your bag is empty");
  await press("Add to bag"); await press("Empty"); await see("Your bag is empty"); await press("Save"); await see("Saved"); await press("Alerts"); await see("Alerts on");
};

const tests = {
  async "shop: buying a plant plays each icon, and the code follows"() {
    const use = await open(), { page, press, done } = use, bag = ".scene > canvas:first-of-type"; await page.waitForTimeout(900);
    const rest = await picture(page, bag); await press("Add to bag"); await page.waitForTimeout(300); assert.notEqual(await picture(page, bag), rest); await page.waitForTimeout(2600); assert.equal(await picture(page, bag), rest); await press("Empty"); await buy(use); await done();
  },
  async "less motion: every demo still says what happened"() { const use = await open({ reducedMotion: "reduce" }); await buy(use); await use.press("Ask about the weather"); await use.press("Find me a flight to Lisbon"); await use.page.getByText("£86.").waitFor(); assert.ok(await use.page.locator("#clips video").evaluateAll((all) => all.every((v) => v.paused))); await use.done(); },
  async "icons: all fifty are there, and a press plays one"() {
    const { page, done } = await open(); assert.equal(await page.locator("#grid button").count(), 50); const star = page.getByRole("button", { name: "Play star", exact: true }); await star.scrollIntoViewIfNeeded(); await page.waitForTimeout(2000);
    const q = '[aria-label="Play star"] canvas', rest = await picture(page, q); await star.click(); await page.waitForTimeout(350); assert.notEqual(await picture(page, q), rest); await done();
  },
  async "apps: a streak worries, a button fails and recovers, an upload finishes"() {
    const { page, press, see, code, done } = await open(); const hours = page.getByLabel("Hours left today");
    await hours.fill("2"); await see("29 days, 2 hours left"); assert.match(await code("#apps"), /state="worried" level=\{0\.78\}/); await hours.fill("0"); await see("Your streak is gone"); await hours.fill("5"); await press("Do today’s lesson"); await see("30 days. See you tomorrow");
    await page.getByLabel("Pretend the internet is down").check(); await press("Publish"); await page.getByRole("button", { name: "Try again" }).waitFor(); await page.getByLabel("Pretend the internet is down").uncheck(); await press("Try again"); await page.getByRole("button", { name: "Published" }).waitFor(); assert.match(await code("#apps"), /<ActionButton/); await page.locator("#apps .code a", { hasText: "Get the file" }).waitFor();
    await page.setInputFiles(".mm-upload input", { name: "plant.svg", mimeType: "image/svg+xml", buffer: ring }); await page.locator('.mm-upload[data-phase="done"]').waitFor(); await done();
  },
  async "logo: states, finishes, and a clear message when a file isn't an SVG"() {
    const { page, press, code, done } = await open(); await press("Worried"); await press("Chrome"); assert.equal(await code("#logo"), '<Moodmark svg="/logo.svg" state="worried" finish="chrome" />');
    const before = await page.locator("#stage").evaluate((el) => getComputedStyle(el).backgroundColor), paper = () => page.locator("#stage").evaluate((el) => getComputedStyle(el).backgroundColor);
    await upload(page, "logo.png", Buffer.from("\x89PNG"), "image/png"); await page.getByText("That isn’t an SVG").waitFor(); await upload(page, "bad.svg", Buffer.from("<svg><oops")); await page.waitForFunction(() => { const t = document.querySelector("#say").textContent; return t && !t.startsWith("That isn’t"); }); assert.equal(await paper(), before);
    await upload(page, "ring.svg", ring); await page.getByText("That’s yours").waitFor(); assert.equal(await page.locator('main canvas[aria-label^="ring"]').count(), 3); assert.equal(await page.locator(".logos [aria-pressed=true]").count(), 0); await page.waitForTimeout(500); assert.notEqual(await paper(), before);
    await page.reload(); await page.locator('#stage canvas[aria-label^="ring"]').waitFor(); await press("ghostlight"); await page.locator('#stage canvas[aria-label^="ghostlight"]').waitFor(); await page.reload(); await page.locator('#stage canvas[aria-label^="Fern"]').waitFor(); await done();
  },
  async "text stays readable on any logo's colours"() {
    const { page, done } = await open({ reducedMotion: "reduce" });
    for (const color of ["#000", "#fff", "#ffe600", "#0a5", "#e11", "#13f", "#f9c", "#777", "#7b2ff7", "#00e5ff"]) {
      await upload(page, `${color}.svg`, Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path fill="${color}" d="M0 0h9v9H0z"/></svg>`)); await page.locator(`#stage canvas[aria-label^="${color}"]`).waitFor();
      for (const q of [".voice", ".agents"]) {
        const ratio = await page.locator(q).evaluate((el) => { const g = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), light = (css) => { g.fillStyle = css; g.fillRect(0, 0, 1, 1); const [r, gr, b] = [...g.getImageData(0, 0, 1, 1).data].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * gr + 0.0722 * b; }, s = getComputedStyle(el), [a, b] = [light(s.color), light(s.backgroundColor)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); });
        assert.ok(ratio >= 7, `${color} ${q}: ${ratio.toFixed(1)}`);
      }
    }
    await done();
  },
  async "ai: the voice agent and the chat go through every step"() {
    const { page, press, see, code, done } = await open(); await press("Ask about the weather"); for (const words of ["I’m listening", "Hmm, let me see", "It’s sunny until six", "Hi. What’s up?"]) await see(words);
    await press("Find me a flight to Lisbon"); await see("Searching flights"); assert.match(await code("#ai"), /status="working" note="Searching flights"/); await page.getByText("£86.").waitFor(); await press("Book the 9:40 one"); await press("Book it"); await page.getByText("seat 14A.").waitFor(); await press("Book the 9:40 one"); await press("Don’t book"); await page.getByText("booked anything.").waitFor(); await press("Make it fail"); await press("Try again"); await see("Searching flights"); await done();
  },
  async "developers: agents, build, tab icon and system"() {
    const { page, press, see, done } = await open(), tab = () => page.locator("link[rel=icon]").last().getAttribute("href"), first = await tab();
    await press("Say yes to checkout"); await page.getByRole("button", { name: "Start again" }).waitFor(); await press("Start again"); await see("Needs your OK"); await press("Failing"); await see("The build is failing");
    await press("Run a job"); await page.waitForTimeout(900); assert.notEqual(await tab(), first); await press("Open the page"); await see("Page is open", 9000); await page.getByLabel("Unplug the database").check(); await press("Open the page"); await see("Can’t open", 9000); await see("Finished. The tab says so too", 9000); await done();
  },
  async "clips play on screen, and every link and anchor leads somewhere"() {
    const { page, done } = await open(); await page.locator("#clips").evaluate((el) => el.scrollIntoView()); await page.waitForFunction(() => [...document.querySelectorAll("#clips video")].every((clip) => !clip.paused && clip.currentTime > 0.2), undefined, { timeout: 8000 });
    const links = await page.locator("a").evaluateAll((all) => all.map((a) => a.getAttribute("href"))); assert.ok(links.length > 20);
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8").match(/^#+ .*/gm).map((h) => h.replace(/^#+ /, "").toLowerCase().replace(/[^\w -]/g, "").replaceAll(" ", "-"));
    for (const link of links) { const [file, hash] = link.split("#"); if (link.startsWith("./")) assert.ok(existsSync(new URL(file, site)), link); else if (hash) assert.ok(readme.includes(hash), link); }
    for (const [file, id] of [["uses.html", "voice"], ["uses.html", "stream"], ["uses.html", "streak"], ["components.html", "toast"], ["components.html", "splash"]]) { await page.goto(new URL(`${file}#${id}`, site).href); await page.locator(`#${id}`).waitFor(); } await done();
  },
  async "copying gives the code, not the label"() {
    const { page, done } = await open({ permissions: ["clipboard-read", "clipboard-write"] }), copied = () => page.evaluate(() => navigator.clipboard.readText());
    await page.locator(".start .copy button").click(); await page.getByText("Copied").waitFor(); assert.equal(await copied(), "npm install moodmark"); await page.locator("#install .code button").first().click(); assert.equal(await copied(), 'import { Icon } from "moodmark/icons/react";\n\n<Icon name="bag" play={items} />'); await page.locator("#shop .code button").click(); assert.equal(await copied(), '<Icon name="bag" play={items} />'); await done();
  },
  async "keyboard: everything can be reached, seen and used"() {
    const { page, see, done } = await open({ reducedMotion: "reduce" }), wanted = await page.locator("a, button:enabled, input:not([hidden]):enabled").count(), reached = new Set();
    for (let i = 0; i < wanted + 20; i++) { await page.keyboard.press("Tab"); const spot = await page.evaluate(() => { const e = document.activeElement; if (e === document.body) return; e.dataset.n ??= String(document.querySelectorAll("[data-n]").length); const ring = e.matches(".mm-hidden") ? e.nextElementSibling.querySelector("label") : e; return [e.dataset.n, getComputedStyle(ring).outlineStyle, e.matches("a, button, input")]; }); if (spot) { assert.notEqual(spot[1], "none"); if (spot[2]) reached.add(spot[0]); } }
    assert.equal(reached.size, wanted); await page.getByRole("button", { name: "Add to bag" }).focus(); await page.keyboard.press("Enter"); await see("1 plant in your bag"); await page.getByLabel("Hours left today").focus(); await page.keyboard.press("ArrowLeft"); await see("29 days, 19 hours left"); await done();
  },
  async "worlds: without motion, the number changes the picture"() {
    const { page, press, done } = await open({ reducedMotion: "reduce" }), img = page.locator(".world img"), look = async () => { await page.waitForFunction(() => { const i = document.querySelector(".world img"); return i.complete && i.naturalWidth === 1200; }); return (await img.screenshot()).toString("base64"); };
    await img.scrollIntoViewIfNeeded(); for (const name of ["Island", "Desert", "Cabin"]) { await press(name); const from = await look(); await page.locator(".world input").fill("100"); await page.getByText("100%", { exact: true }).waitFor(); assert.notEqual(await look(), from); } assert.equal(await page.locator(".world canvas[data-on]").count(), 0); await done();
  },
  async "worlds: the real one loads when you get there, and moves"() {
    const { page, press, asked, done } = await open(), alive = page.locator(".world canvas[data-on]"), shot = async () => (await page.locator(".world .view").screenshot()).toString("base64"); await page.waitForTimeout(500); assert.ok(!asked.some((u) => u.endsWith("live.js")), "nothing heavy at the top of the page");
    await page.locator(".world").scrollIntoViewIfNeeded(); await alive.waitFor(); await page.waitForTimeout(600); const from = await shot(); await page.waitForTimeout(300); assert.notEqual(await shot(), from);
    // Quick changes of mind end on the last pick.
    await press("Desert"); await press("Cabin"); await press("Desert"); await alive.waitFor({ timeout: 40000 }); await page.locator(".world input").fill("93"); await page.getByText("93%", { exact: true }).waitFor(); await done();
  },
  async "clips: phones load only the small files, computers only the big ones"() {
    for (const [phone, options] of [[true, { viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true }], [true, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], [false, {}]]) {
      const { page, asked, done } = await open(options), clips = page.locator("#clips video"); for (const clip of await clips.all()) { await clip.scrollIntoViewIfNeeded(); await clip.evaluate((v) => new Promise((go) => { if (v.currentTime > 0.2) go(); else v.ontimeupdate = () => v.currentTime > 0.2 && go(); })); }
      const got = [...new Set(asked.filter((u) => u.endsWith(".mp4")).map((u) => u.split("/").pop()))].sort(); assert.deepEqual(got, ["donut", "explain", "story"].map((c) => `${c}${phone ? "-phone" : ""}.mp4`)); await done();
    }
  },
  async "worlds: a phone shows a picture until you ask"() {
    const { page, asked, done } = await open({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true }), wake = page.getByRole("button", { name: "Make it move" }); await wake.scrollIntoViewIfNeeded(); await page.waitForTimeout(800); assert.ok(!asked.some((u) => u.endsWith("live.js")));
    assert.ok((await wake.boundingBox()).height >= 40); await wake.tap(); await page.locator(".world canvas[data-on]").waitFor({ timeout: 40000 }); assert.equal(await page.getByRole("button", { name: /Make it move|Waking up/ }).count(), 0); await done();
  },
  async "phone: fits, big enough to tap, and works by touch"() {
    for (const width of [320, 390]) {
      const { page, see, done } = await open({ viewport: { width, height: 740 }, hasTouch: true, isMobile: true }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const small = await page.locator("button, .btn, .go, nav a, footer a").evaluateAll((all) => all.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 40 || r.width < 36; }).map((e) => e.textContent || e.ariaLabel)); assert.deepEqual(small, []);
      await page.getByRole("button", { name: "Add to bag" }).tap(); await see("1 plant in your bag"); await page.getByRole("button", { name: "Pay £24" }).tap(); await see("Paid £24"); await done();
    }
  },
};

const only = process.argv[2], lanes = Object.entries(tests).filter(([name]) => !only || name.includes(only)); let failed = 0;
// Two at a time: more would starve the animations being timed.
await Promise.all([0, 1].map(async () => { for (let next; (next = lanes.shift()); ) { const [name, run] = next; try { await run(); console.log(`ok    ${name}`); } catch (error) { failed++; console.log(`FAIL  ${name}\n${error.message}`); } } }));
await browser.close();
process.exitCode = failed ? 1 : 0;
