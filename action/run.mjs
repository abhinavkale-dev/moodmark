// Shows a workflow's status as a moving logo. Draws every picture once, then only swaps files.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const { env } = process, STATES = ["passing", "failing", "running"], PICTURES = [...STATES, "idle"], FINISHES = ["plastic", "ceramic", "metal", "chrome", "glass"];
const OURS = new Set([".git", "logo.webp", "state.json", ...PICTURES.map((name) => `${name}.webp`)]);
const CHROMES = [env.CHROME_PATH, "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"];
const input = (name) => (env[`INPUT_${name.toUpperCase()}`] ?? "").trim();
const page = readFileSync(new URL("page.js", import.meta.url), "utf8");

/** What the run that started us means for the logo. Undefined: nothing to do. */
function read(event) {
  const run = event.workflow_run;
  if (input("state") !== "auto") return { state: input("state") };
  if (!run) return { state: "settled" };
  // Pull requests and forks must not change the README's logo.
  if (run.event.startsWith("pull_request") || run.head_branch !== event.repository.default_branch || run.head_repository.full_name !== event.repository.full_name) return;
  if (run.status !== "completed") return { state: "running", run: run.id };
  const state = { success: "passing", failure: "failing", timed_out: "failing", startup_failure: "failing" }[run.conclusion];
  return { state: state ?? "settled", run: run.id }; // cancelled or skipped: back to the last real answer
}

async function draw(job, folder) {
  const chrome = CHROMES.find((path) => path && existsSync(path));
  if (!chrome) throw new Error("Google Chrome isn’t installed here. Use runs-on: ubuntu-latest, or set CHROME_PATH.");
  const profile = mkdtempSync(join(tmpdir(), "moodmark-chrome-"));
  let browser, log = "", timer, server;
  try {
    await new Promise((done, fail) => {
      server = createServer(async (request, response) => {
        if (request.method === "GET") {
          if (request.url === "/job") response.setHeader("content-type", "application/json").end(JSON.stringify(job));
          else if (request.url === "/page.js") response.setHeader("content-type", "text/javascript").end(page);
          else response.setHeader("content-type", "text/html").end('<!doctype html><meta charset="utf-8"><script type="module" src="/page.js"></script>');
          return;
        }
        const parts = [];
        for await (const part of request) parts.push(part);
        const body = Buffer.concat(parts), name = request.url.slice(1);
        if (PICTURES.includes(name)) { writeFileSync(join(folder, `${name}.webp`), body); console.log(`Drew ${name}.webp (${Math.round(body.length / 1024)} KB)`); }
        response.end();
        if (name === "done") done();
        if (name === "error") fail(new Error(body.toString()));
      });
      server.listen(0, "127.0.0.1", () => {
        browser = spawn(chrome, ["--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-first-run", "--disable-extensions", `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`]);
        browser.stderr.on("data", (text) => (log = (log + text).slice(-2000)));
        browser.on("error", fail);
        browser.on("exit", (code) => fail(new Error(`Chrome stopped early (${code}).\n${log}`)));
      });
      timer = setTimeout(() => fail(new Error(`Drawing took more than 10 minutes. Try a smaller size.\n${log}`)), 600_000);
    });
  } finally {
    clearTimeout(timer);
    server.closeAllConnections();
    server.close();
    if (browser?.pid && browser.exitCode === null) await new Promise((closed) => { browser.once("exit", closed); browser.kill(); });
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

async function main() {
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8")), branch = input("branch"), size = Number(input("size")), finish = input("finish"), color = input("color");
  if (![...STATES, "auto"].includes(input("state"))) throw new Error(`state must be auto, ${STATES.join(", ")}. Got "${input("state")}".`);
  if (!FINISHES.includes(finish)) throw new Error(`finish must be ${FINISHES.join(", ")}. Got "${finish}".`);
  if (!Number.isInteger(size) || size < 64 || size > 480) throw new Error(`size must be a whole number from 64 to 480. Got "${input("size")}".`);
  if (branch === event.repository.default_branch) throw new Error(`branch can’t be "${branch}": everything on it is replaced. Use a branch of its own.`);
  const file = resolve(env.GITHUB_WORKSPACE, input("logo"));
  if (!existsSync(file)) throw new Error(`No logo at "${input("logo")}". Is actions/checkout before this step?`);

  const now = read(event);
  if (!now) return console.log("This run was for a pull request, a fork or another branch, so the logo stays as it is.");

  const svg = readFileSync(file, "utf8"), key = createHash("sha256").update(JSON.stringify([svg, finish, color, size, page])).digest("hex");
  const folder = mkdtempSync(join(tmpdir(), "moodmark-")), remote = `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}.git`;
  // The token goes through the environment, so it never shows up in a process list.
  const login = { ...env, GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `http.${env.GITHUB_SERVER_URL}/.extraheader`, GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${input("token")}`).toString("base64")}` };
  const git = (...args) => execFileSync("git", args, { cwd: folder, env: login, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
  try {
    git("init", "-q", "-b", branch);
    const old = git("ls-remote", "--heads", remote, `refs/heads/${branch}`).split("\t")[0];
    let saved = {};
    if (old) {
      git("fetch", "-q", "--depth=1", remote, `refs/heads/${branch}`);
      const strange = git("ls-tree", "--name-only", "FETCH_HEAD").split("\n").filter((name) => !OURS.has(name));
      if (strange.length) throw new Error(`The branch "${branch}" has files that aren’t moodmark’s (${strange.slice(0, 3).join(", ")}). Set branch to another name.`);
      git("checkout", "-q", "FETCH_HEAD", "--", ".");
      saved = JSON.parse(readFileSync(join(folder, "state.json"), "utf8"));
    }
    if (now.run && now.run < saved.run) return console.log("A newer run has already set the logo.");

    const state = now.state === "settled" ? saved.settled ?? "idle" : now.state, fresh = saved.key !== key;
    if (!fresh && saved.state === state) return console.log(`The logo already shows ${state}.`);
    if (fresh) await draw({ svg, color, finish, size }, folder);
    copyFileSync(join(folder, `${state}.webp`), join(folder, "logo.webp"));
    writeFileSync(join(folder, "state.json"), JSON.stringify({ key, state, settled: state === "running" ? saved.settled : state, run: now.run ?? saved.run }));

    // One commit without a parent, so old pictures don't pile up in the repository.
    git("add", "--", ...readdirSync(folder).filter((name) => name !== ".git"));
    git("-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com", "-c", "commit.gpgsign=false", "commit", "-q", "-m", `chore: show ${state}`);
    git("push", "-q", `--force-with-lease=refs/heads/${branch}:${old}`, remote, `HEAD:refs/heads/${branch}`);

    const picture = env.GITHUB_SERVER_URL === "https://github.com" ? `https://raw.githubusercontent.com/${env.GITHUB_REPOSITORY}/${branch}/logo.webp` : `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/raw/${branch}/logo.webp`;
    console.log(`The logo now shows ${state}: ${picture}`);
    if (fresh && env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `Your logo is ready. Paste this into your README:\n\n\`\`\`html\n<img src="${picture}" width="${size / 2}" alt="Build status">\n\`\`\`\n`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

main().catch((error) => { console.log(`::error::${error.message.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")}`); process.exitCode = 1; });
