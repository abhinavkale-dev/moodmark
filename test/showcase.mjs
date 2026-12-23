// Plays every showcase scene in real Chrome. `npm run build && npm run site` first.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const url = new URL("../site/showcase.html", import.meta.url).href;
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const open = async (id, options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url);
  const scene = page.locator(`#${id}`);
  await scene.evaluate((el) => el.lastElementChild.scrollIntoView({ block: "center" }));
  return { page, scene, see: (text, timeout = 9000) => scene.getByText(text, { exact: true }).locator("visible=true").first().waitFor({ timeout }), press: (name) => scene.getByRole("button", { name, exact: true }).click(), done: async () => { assert.deepEqual(errors, []); await context.close(); } };
};

const tests = {
  async "booking: tours the brands, then books in the one you pick"() {
    const { see, press, done } = await open("booking");
    await see("Book a class"); await press("Harbour Books"); await see("Book a reading");
    await press("20:00"); await press("Book seat"); await see("Seat booked for 20:00"); await done();
  },
  async "stream: a click stops the tour"() {
    const { page, see, press, done } = await open("stream");
    await press("Be right back"); await page.waitForTimeout(2600); await see("Back in a minute", 100); await done();
  },
  async "checkout: pays by itself, declines, then recovers"() {
    const { scene, see, press, done } = await open("checkout"), paper = scene.locator(".paper");
    await see("Paid. Order again"); assert.equal(await paper.getAttribute("aria-hidden"), "false");
    await scene.getByLabel("Ending 0002").check(); await press("Pay Rs 540"); await see("Your bank said no. Nothing was charged. Pick another card.");
    assert.equal(await paper.getAttribute("aria-hidden"), "true");
    await scene.getByLabel("Ending 4242").check(); await press("Pay Rs 540"); await see("Paid. Order again"); await done();
  },
  async "call: fills in the notes and can be replayed"() {
    const { scene, see, press, done } = await open("call");
    await see("Tomorrow at 9:40, Dr Okafor", 20000); await see("Biscuit is booked in. See you tomorrow.");
    await press("Play the call again"); await scene.getByText("Not asked yet").nth(2).waitFor(); await done();
  },
  async "startup: opens, and opens again"() {
    const { scene, press, done } = await open("startup"), splash = scene.locator(".mm-splash");
    await splash.waitFor({ state: "detached" }); await press("Restart app"); await splash.waitFor(); await splash.waitFor({ state: "detached" }); await done();
  },
  async "support: answers, takes a question, closes"() {
    const { scene, see, press, done } = await open("support");
    await scene.getByText("Most likely too much water").waitFor(); await scene.locator("textarea").fill("Is it safe for cats?"); await press("Send");
    await see("Is it safe for cats?"); await scene.getByText("This is a sample chat").waitFor(); await press("Close help"); assert.equal(await scene.locator(".chat[inert]").count(), 1); await done();
  },
  async "phone width fits, reduced motion lands on the result"() {
    const { page, see, done } = await open("checkout", { viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375); await see("Paid. Order again", 1500); await done();
  },
};

let failed = 0;
await Promise.all(Object.entries(tests).map(async ([name, run]) => { try { await run(); console.log(`ok    ${name}`); } catch (error) { failed++; console.log(`FAIL  ${name}\n${error.message}`); } }));
await browser.close();
process.exitCode = failed ? 1 : 0;
