// Runs the GitHub Action the way a build machine does: no graphics chip, a real Git remote, GitHub's event files.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { LOGOS } from "../demo/logos.js";

const root = mkdtempSync(join(tmpdir(), "moodmark-test-")), work = join(root, "work"), bare = join(root, "pollen/app.git"), repo = "pollen/app";
mkdirSync(work); mkdirSync(bare, { recursive: true });
const git = (...args) => execFileSync("git", ["-C", bare, "-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1e8 });
git("init", "-q", "--bare"); writeFileSync(join(work, "logo.svg"), LOGOS[1].svg);
const show = (name, branch = "moodmark") => git("show", `${branch}:${name}`), state = () => JSON.parse(show("state.json"));

let id = 100;
const ci = (status, conclusion = null, more = {}) => ({ repository: { full_name: repo, default_branch: "main" }, workflow_run: { id: ++id, event: "push", status, conclusion, head_branch: "main", head_repository: { full_name: repo }, ...more } });
const run = (event, inputs = {}) => new Promise((done) => {
  const file = join(root, `event-${++id}.json`), started = Date.now(); let out = ""; writeFileSync(file, JSON.stringify(event));
  const all = { logo: "logo.svg", state: "auto", finish: "plastic", color: "#7d8590", size: "96", branch: "moodmark", token: "secret-token", ...inputs };
  const child = spawn(process.execPath, ["action/run.mjs"], { env: { ...process.env, GITHUB_EVENT_PATH: file, GITHUB_WORKSPACE: work, GITHUB_REPOSITORY: repo, GITHUB_SERVER_URL: `file://${root}`, GITHUB_STEP_SUMMARY: join(root, "summary.md"), ...Object.fromEntries(Object.entries(all).map(([k, v]) => [`INPUT_${k.toUpperCase()}`, v])) } });
  child.stdout.on("data", (d) => (out += d)); child.stderr.on("data", (d) => (out += d)); child.on("close", (code) => done({ code, out, ms: Date.now() - started }));
});

const tests = {
  async "the committed page matches the source"() {
    const { outputFiles } = await build({ entryPoints: ["action/render.ts"], bundle: true, minify: true, format: "esm", target: "es2022", write: false });
    assert.equal(readFileSync("action/page.js", "utf8"), outputFiles[0].text, "run npm run action");
  },
  async "the first run draws every picture and says how to use it"() {
    const { code, out } = await run(ci("in_progress")); assert.equal(code, 0, out);
    assert.equal(state().state, "running"); assert.deepEqual(show("logo.webp"), show("running.webp")); assert.match(readFileSync(join(root, "summary.md"), "utf8"), /<img src=".*logo\.webp" width="48"/); assert.doesNotMatch(out, /secret-token/);
  },
  async "a cancelled first run shows the logo at rest"() { await run(ci("completed", "cancelled")); assert.deepEqual(show("logo.webp"), show("idle.webp")); },
  async "passing, running, cancelled: back to passing, without drawing again"() {
    for (const [event, want] of [[ci("completed", "success"), "passing"], [ci("in_progress"), "running"], [ci("completed", "cancelled"), "passing"], [ci("completed", "failure"), "failing"], [ci("completed", "timed_out"), "failing"]]) {
      const { code, out, ms } = await run(event); assert.equal(code, 0, out); assert.deepEqual(show("logo.webp"), show(`${want}.webp`), want); assert.doesNotMatch(out, /Drew/); assert.ok(ms < 5000, `${ms} ms`);
    }
    assert.equal(git("rev-list", "--count", "moodmark").toString().trim(), "1");
  },
  async "pull requests, forks, other branches and older runs change nothing"() {
    const before = git("rev-parse", "moodmark").toString();
    for (const more of [{ event: "pull_request" }, { head_repository: { full_name: "someone/app" } }, { head_branch: "try" }, { id: 1 }]) assert.equal((await run(ci("completed", "success", more))).code, 0);
    assert.equal(git("rev-parse", "moodmark").toString(), before);
  },
  async "the pictures move, loop and keep soft see-through edges"() {
    const browser = await chromium.launch({ channel: "chrome" }), page = await browser.newPage(); await page.goto("chrome://version");
    for (const [name, count] of [["passing", 140], ["failing", 100], ["running", 50], ["idle", 1]]) {
      const got = await page.evaluate(async (b64) => {
        const decoder = new ImageDecoder({ type: "image/webp", data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }); await decoder.tracks.ready; await decoder.completed; const { frameCount, repetitionCount } = decoder.tracks.selectedTrack;
        const pixels = async (frameIndex) => { const { image } = await decoder.decode({ frameIndex }), c = new OffscreenCanvas(image.displayWidth, image.displayHeight), g = c.getContext("2d"); g.drawImage(image, 0, 0); return { data: g.getImageData(0, 0, c.width, c.height).data, ms: image.duration / 1000, w: c.width }; };
        const change = (a, b) => { let sum = 0; for (let i = 3; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]) / 255; return sum / (a.length / 4); };
        const all = []; for (let i = 0; i < frameCount; i++) all.push(await pixels(i)); const { data, ms, w } = all[0]; let soft = 0, solid = 0; for (let i = 3; i < data.length; i += 4) { if (data[i] === 255) solid++; else if (data[i]) soft++; }
        const steps = all.map((f, i) => change(f.data, all[(i + 1) % all.length].data));
        return { frameCount, loops: repetitionCount, ms, w, soft, solid, corner: data[3], seam: steps.at(-1), biggest: Math.max(...steps) };
      }, show(`${name}.webp`).toString("base64"));
      assert.equal(got.frameCount, count, name); assert.equal(got.w, 96); assert.equal(got.corner, 0); assert.ok(got.soft > 20 && got.solid > 500, JSON.stringify(got));
      if (count > 1) { assert.equal(got.loops, Infinity); assert.equal(got.ms, 40); assert.ok(got.biggest > 0.001 && got.biggest < 0.12 && got.seam <= got.biggest, `${name} ${JSON.stringify(got)}`); }
    }
    await browser.close();
  },
  async "clear errors, and never over someone else's branch"() {
    git("update-ref", "refs/heads/notes", git("commit-tree", "-m", "notes", execFileSync("git", ["-C", bare, "mktree"], { input: `100644 blob ${execFileSync("git", ["-C", bare, "hash-object", "-w", "--stdin"], { input: "hi" }).toString().trim()}\tnotes.md\n` }).toString().trim()).toString().trim());
    writeFileSync(join(work, "broken.svg"), "not a picture");
    for (const [inputs, words] of [[{ logo: "none.svg" }, /No logo at "none.svg"/], [{ branch: "main" }, /branch can’t be "main"/], [{ branch: "notes" }, /aren’t moodmark’s \(notes.md\)/], [{ size: "9999" }, /size must be/], [{ finish: "gold" }, /finish must be/], [{ state: "happy" }, /state must be/], [{ logo: "broken.svg" }, /::error::.*SVG/]]) {
      const { code, out } = await run(ci("completed", "success"), inputs); assert.equal(code, 1, out); assert.match(out, words);
    }
    assert.equal(show("notes.md", "notes").toString(), "hi");
  },
};

let failed = 0;
for (const [name, test] of Object.entries(tests)) try { await test(); console.log(`ok   ${name}`); } catch (error) { failed++; console.log(`FAIL ${name}\n     ${error.message}`); }
rmSync(root, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
