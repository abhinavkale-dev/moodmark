// Chats like a visitor, on the real AI SDK. `npm run build && npm run site` first. SHOTS=folder saves pictures.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const open = async (options = {}) => {
  const context = await browser.newContext({ viewport: { width: 760, height: 860 }, deviceScaleFactor: 2, colorScheme: "light", ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(new URL("../site/chat.html", import.meta.url).href);
  // Writes down every mood of the newest reply, and every time its text moves down or up the page.
  await page.evaluate(() => { window.moods = []; window.notes = []; const look = () => { const reply = [...document.querySelectorAll(".mm-reply")].at(-1), mood = reply?.querySelector("canvas")?.getAttribute("aria-label")?.split(", ")[1] ?? (reply ? "idle" : undefined), note = reply?.querySelector(".mm-note")?.textContent; if (mood && moods.at(-1)?.mood !== mood) moods.push({ mood, at: performance.now() }); if (note && notes.at(-1) !== note) notes.push(note); requestAnimationFrame(look); }; look(); });
  const shot = (name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/chat-${name}.png` });
  return { page, shot, press: (name) => page.getByRole("button", { name, exact: true }).click(), mood: (name) => page.locator(`.turn:last-child canvas[aria-label="Pip, ${name}"]`).waitFor({ timeout: 15000 }), text: (t) => page.getByText(t).waitFor({ timeout: 15000 }), moods: () => page.evaluate(() => moods.map((m) => m.mood).join(" ")), notes: () => page.evaluate(() => notes.join(" | ")), clear: () => page.evaluate(() => { moods.length = notes.length = 0; }), done: async () => { assert.deepEqual(errors, []); await context.close(); } };
};

const tests = {
  async "thinks, uses tools, talks while the words arrive, then ticks"() {
    const { page, shot, press, mood, moods, notes, done } = await open(); await page.waitForTimeout(600); await shot("hello");
    await press("Find me a flight to Lisbon"); await mood("thinking"); await page.waitForTimeout(500); await shot("thinking"); await mood("working"); await page.waitForTimeout(700); await shot("working"); await mood("talking"); await page.waitForTimeout(900); await shot("talking"); await mood("done"); await page.waitForTimeout(900); await shot("done");
    assert.equal(await moods(), "thinking working thinking talking done"); assert.equal(await notes(), "Thinking | Searching flights | Comparing prices | Thinking");
    const kept = await page.evaluate(() => window.moods.slice(1).map((m, i) => m.at - window.moods[i].at)); assert.ok(Math.min(...kept) > 400, `a mood lasted ${Math.min(...kept)} ms`); await done();
  },
  async "asks before paying: yes books it, no doesn't"() {
    for (const [answer, words, want] of [["Book it", "You’re booked", "working thinking talking done"], ["Don’t book", "I haven’t booked anything", "talking done"]]) {
      const { page, shot, press, mood, text, moods, clear, done } = await open(); await press("Book the 9:40 one"); await mood("worried"); await text("Needs your OK"); await page.waitForTimeout(500); if (answer === "Book it") await shot("asking");
      assert.ok(!(await moods()).includes("done")); await clear(); await press(answer); await text(words); await mood("done"); assert.ok((await moods()).endsWith(want), await moods()); assert.equal(await page.getByRole("button", { name: "Book it" }).count(), 0); await done();
    }
  },
  async "a failed tool slumps, and trying again works"() {
    const { page, shot, press, mood, text, done } = await open(); await press("What’s the weather there?"); await mood("error"); await text("Something went wrong"); await page.waitForTimeout(1500); await shot("error"); await press("Try again"); await mood("working"); await text("Mild and sunny"); await mood("done"); await done();
  },
  async "stopping goes quiet, with no tick"() {
    for (const when of ["thinking", "working", "talking"]) {
      const { page, press, mood, moods, done } = await open(); await press("Find me a flight to Lisbon"); await mood(when); await press("Stop"); await page.waitForTimeout(1200); assert.ok((await moods()).endsWith("idle"), `${when}: ${await moods()}`); assert.ok(!(await moods()).includes("done")); await done();
    }
  },
  async "older replies keep a still logo, and one live logo stays with the newest"() {
    const { page, press, mood, text, done } = await open(); await page.getByRole("textbox").fill("Hello"); await page.keyboard.press("Enter"); await text("This is a sample chat"); await mood("done"); await press("Book the 9:40 one"); await mood("worried");
    assert.equal(await page.locator(".turn:first-child canvas").count(), 0); assert.equal(await page.locator(".turn:first-child .mm-reply > img").count(), 1); assert.equal(await page.locator(".turn canvas").count(), 1); await done();
  },
  async "the words never jump, on a phone in the dark"() {
    const { page, shot, press, mood, done } = await open({ viewport: { width: 375, height: 760 }, colorScheme: "dark" });
    await page.evaluate(() => { window.tops = new Set(); const look = () => { const reply = document.querySelector(".mm-reply"), words = reply?.querySelector(".words"); if (words) tops.add(Math.round(words.getBoundingClientRect().top - reply.getBoundingClientRect().top)); requestAnimationFrame(look); }; look(); });
    const still = async () => { const tops = await page.evaluate(() => [...window.tops]); assert.equal(tops.length, 1, `text was at ${tops}`); };
    await press("Book the 9:40 one"); await mood("worried"); await page.waitForTimeout(300); await press("Book it"); await mood("working"); await page.waitForTimeout(500); await shot("booking"); await mood("done"); await still();
    await page.reload(); await page.evaluate(() => { window.tops = new Set(); }); await press("Find me a flight to Lisbon"); await page.waitForTimeout(6500); await shot("phone"); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await done();
  },
};

let failed = 0;
await Promise.all([0, 1].map(async (lane) => { for (const [name, test] of Object.entries(tests).filter((_, i) => i % 2 === lane)) try { await test(); console.log(`ok   ${name}`); } catch (error) { failed++; console.log(`FAIL ${name}\n     ${error.message}`); } }));
await browser.close();
process.exit(failed ? 1 : 0);
