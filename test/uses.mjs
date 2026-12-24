// Uses the five use cases, the stream page and the agent buddy like a visitor. `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const at = (path) => new URL(`../${path}`, import.meta.url);
// Chrome's stand-in microphone beeps once a second.
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
const open = async (url, options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url);
  return { page, press: (name) => page.getByRole("button", { name, exact: true }).click(), done: async () => { assert.deepEqual(errors, []); await context.close(); } };
};
const uses = at("site/uses.html").href;

const tests = {
  async "voice: listens, thinks, then says it back"() {
    const { page, press, done } = await open(uses);
    await press("Talk to it");
    for (const mood of ["listening", "thinking", "talking"]) await page.locator(`#voice canvas[aria-label="Pip, ${mood}"]`).waitFor({ timeout: 12000 });
    await page.locator('#voice canvas[aria-label="Pip"]').waitFor({ timeout: 12000 }); await done();
  },
  async "stream: talks with the microphone, and the link carries the character"() {
    const { page, press, done } = await open(uses);
    await page.locator("#stream").getByRole("button", { name: "Chrome" }).click(); await page.getByRole("link", { name: "Open it with your mic" }).click();
    assert.match(page.url(), /stream\.html#svg=.*finish=chrome/);
    // The stand-in microphone's quiet gaps are too short to catch by looking, so the page notes every change.
    await page.evaluate(() => { window.said = []; new MutationObserver(() => said.push(document.querySelector("#me").getAttribute("aria-label"))).observe(document.querySelector("#me"), { attributeFilter: ["aria-label"] }); });
    await press("Use your mic"); await page.waitForFunction(() => said.includes("Miso, talking") && said.lastIndexOf("Miso") > said.indexOf("Miso, talking"), undefined, { timeout: 8000 });
    await page.keyboard.press("2"); await page.locator('#me[aria-label="Miso, worried"]').waitFor(); await done();
  },
  async "streak: worries near the end, breaks at zero, and a lesson saves it"() {
    const { page, press, done } = await open(uses), flame = (mood) => page.locator(`#streak canvas[aria-label="Streak${mood}"]`).waitFor();
    await page.locator("#streak input").fill("20"); await flame(""); await page.locator("#streak input").fill("3"); await flame(", worried"); assert.equal(await page.locator("figure[data-earned]").count(), 1);
    await press("Do today’s lesson"); await flame(", done"); await page.getByText("30 days. See you tomorrow").waitFor(); assert.equal(await page.locator("figure[data-earned]").count(), 2); await flame("");
    await page.locator("#streak input").fill("0"); await flame(", error"); await done();
  },
  async "icons: every one moves when pressed"() {
    const { page, done } = await open(uses), pixels = (icon) => icon.locator("canvas").evaluate((c) => c.toDataURL());
    await page.locator("#icons").scrollIntoViewIfNeeded(); await page.waitForTimeout(5500);
    for (const [name, says] of [["Notify me", "Ring"], ["Add to bag", "Caught it"], ["Like", "Liked"], ["Upload", "Sent"], ["Delete", "Gulp"]]) { const icon = page.locator(".react", { hasText: name }), before = await pixels(icon); await icon.click(); await page.getByText(says, { exact: true }).waitFor(); await page.waitForTimeout(120); assert.notEqual(await pixels(page.locator(".react", { hasText: says })), before, name); } await done();
  },
  async "your own drawing appears in the first three"() {
    const { page, press, done } = await open(uses);
    await page.setInputFiles("#file", { name: "ring.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#e11" stroke-width="4"><circle cx="12" cy="12" r="9"/></svg>') });
    await page.locator('#voice canvas[aria-label^="ring"]').waitFor(); await page.locator('#stream canvas[aria-label^="ring"]').waitFor(); await press("Back to ours"); await page.locator('#voice canvas[aria-label^="Pip"]').waitFor(); await done();
  },
  async "explainer: a page arrives, and each broken part fails in its own way"() {
    const { page, press, done } = await open(at("site/explain.html").href), part = (id, state) => page.locator(`[data-part=${id}][data-state=${state}]`).waitFor({ timeout: 12000 });
    await press("Open a page"); await part("server", "thinking"); await part("database", "working"); await part("browser", "done");
    await press("Break the database"); await press("Open a page"); await page.getByText("Error 500", { exact: true }).waitFor({ timeout: 12000 }); await part("server", "worried"); await press("Fix the database");
    await page.locator("input[type=range]").fill("950"); await part("server", "error"); await press("Open a page"); await page.getByText("There are too many visitors, so the server fell over.").waitFor({ timeout: 12000 });
    await page.locator("input[type=range]").fill("700"); await part("server", "worried"); await done();
  },
  async "game: ends when it hits something, can be survived, and anything can run"() {
    const { page, press, done } = await open(at("site/game.html").href);
    await press("Play"); await page.locator('.mm-game-runner canvas[aria-label="Shoe, error"]').waitFor({ timeout: 9000 }); await page.getByText("That’s your best yet").waitFor();
    await press("🍕"); await page.locator('.mm-game-runner canvas[aria-label="🍕"]').waitFor(); await press("Anything else");
    await page.setInputFiles("#file", { name: "ring.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#e11" stroke-width="4"><circle cx="12" cy="12" r="9"/></svg>') });
    await page.locator('.mm-game-runner canvas[aria-label="ring"]').waitFor(); await press("Play");
    // Jumps when something is just ahead, for ten seconds.
    const alive = await page.evaluate(() => new Promise((end) => {
      const game = document.querySelector(".mm-game"), me = document.querySelector(".mm-game-runner"), from = performance.now();
      const watch = setInterval(() => {
        if (game.dataset.phase !== "running" || performance.now() - from > 10000) { clearInterval(watch); end(game.dataset.phase === "running"); return; }
        const { right } = me.getBoundingClientRect();
        if ([...document.querySelectorAll("[data-block]")].some((el) => Math.abs(el.getBoundingClientRect().left - right) < 24)) dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
      }, 8);
    }));
    assert.ok(alive); await done();
  },
  async "phones: nothing scrolls sideways"() {
    for (const name of ["uses", "stream", "index", "explain", "game", "make"]) { const { page, done } = await open(at(`site/${name}.html`).href, { viewport: { width: 375, height: 780 } }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375, name); await done(); }
  },
  async "agent buddy: follows each session, and only answers this computer"() {
    const server = spawn(process.execPath, [fileURLToPath(at("examples/agent-buddy.mjs")), "", "4799"]), url = "http://127.0.0.1:4799";
    try {
      await once(server.stdout, "data");
      const say = (session_id, cwd, hook_event_name, more = {}) => fetch(`${url}/hook`, { method: "POST", body: JSON.stringify({ session_id, cwd, hook_event_name, ...more }) }).then((r) => assert.equal(r.status, 204));
      const { page, done } = await open(url), row = (name, words) => page.locator("li", { hasText: name }).getByText(words, { exact: true }).waitFor();
      await say("a", "/work/checkout", "UserPromptSubmit"); await row("checkout", "Thinking"); await say("a", "/work/checkout", "PreToolUse", { tool_name: "Edit" }); await row("checkout", "Using Edit");
      await say("b", "/work/docs", "Stop"); await row("docs", "Finished"); await say("a", "/work/checkout", "PermissionRequest", { tool_name: "Bash" }); await row("checkout", "Needs your OK"); assert.equal(await page.title(), "Needs your OK: checkout");
      await say("a", "/work/checkout", "Notification", { notification_type: "idle_prompt" }); await row("checkout", "Needs your OK");
      await say("a", "/work/checkout", "SessionEnd"); await page.locator("li", { hasText: "checkout" }).waitFor({ state: "detached" });
      const { request } = await import("node:http"), foreign = await new Promise((next) => request(`${url}/events`, { headers: { host: "evil.example" } }, (r) => next(r.statusCode)).end()); assert.equal(foreign, 403); await done();
    } finally { server.kill(); }
  },
  async "agent buddy: your own drawing is used, and can't run code"() {
    const folder = mkdtempSync(join(tmpdir(), "moodmark-")), file = join(folder, "ring.svg");
    writeFileSync(file, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><!--</SCRIPT><script>window.ran = true</script>--><circle cx="12" cy="12" r="9" fill="#e00000"/></svg>');
    const server = spawn(process.execPath, [fileURLToPath(at("examples/agent-buddy.mjs")), file, "4798"]), url = "http://127.0.0.1:4798";
    try {
      await once(server.stdout, "data"); await fetch(`${url}/hook`, { method: "POST", body: JSON.stringify({ session_id: "a", cwd: "/work/docs", hook_event_name: "SessionStart" }) });
      const { page, done } = await open(url); await page.locator("li canvas").waitFor(); await page.waitForTimeout(600);
      assert.equal(await page.evaluate(() => window.ran), undefined);
      const [r, g] = await page.locator("li canvas").evaluate((c) => c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data); assert.ok(r > 120 && g < 90, `${r},${g}`); await done();
    } finally { server.kill(); rmSync(folder, { recursive: true }); }
  },
};

let failed = 0;
for (const [name, run] of Object.entries(tests)) if (name.includes(process.argv[2] ?? "")) try { await run(); console.log("ok   ", name); } catch (error) { failed++; console.log("FAIL ", name); console.log(error.message ?? error); }
await browser.close();
if (failed) process.exit(1);
