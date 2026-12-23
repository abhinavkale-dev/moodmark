import { moodmark, STATES } from "../dist/index.js";
import { LOGOS } from "./logos.js";

const $ = (q) => document.querySelector(q), wait = (ms) => new Promise((done) => setTimeout(done, ms));

// A canvas whose logo can be swapped while it keeps its state.
function slot(canvas, logo, options) {
  let mark, state = "idle";
  const use = (next) => { mark?.destroy(); mark = moodmark(canvas, next.svg, { ...options, state, label: next.name }); return mark; };
  use(logo);
  return { canvas, use, set: (next) => mark.set((state = next)), reveal: () => { state = "idle"; mark.reveal(); }, ready: () => mark.ready };
}

function stateButtons(root, pick) {
  const buttons = STATES.map((state) => { const b = document.createElement("button"); b.textContent = state[0].toUpperCase() + state.slice(1); b.onclick = () => pick(state); root.append(b); return b; });
  return (state) => buttons.forEach((b, i) => (b.ariaPressed = STATES[i] === state));
}

const uses = ["#c1", "#c2", "#c3"].map((q) => slot($(q), LOGOS[0]));
const everywhere = (logo, button) => { uses.forEach((s) => s.use(logo)); document.querySelectorAll("#stage button").forEach((b) => (b.ariaPressed = b === button)); };

const stage = LOGOS.map((logo, i) => {
  const button = document.createElement("button");
  button.innerHTML = `<canvas></canvas><b>${logo.name}</b><small>${logo.note}</small>`;
  button.ariaPressed = !i;
  button.onclick = () => everywhere(logo, button);
  $("#stage").append(button);
  return slot(button.firstChild, logo);
});
let touring = !matchMedia("(prefers-reduced-motion: reduce)").matches;
const press = stateButtons($("#states"), (state) => { touring = false; show(state); });
const show = (state) => { stage.forEach((s, i) => setTimeout(() => s.set(state), i * 70)); press(state); };
show("idle");
(async () => {
  const tour = [["idle", 1400], ["listening", 2800], ["thinking", 5200], ["working", 3200], ["done", 3200], ["error", 2800]];
  await wait(300);
  while (touring) for (const [state, ms] of tour) { if (!touring) return; show(state); await wait(ms); }
})();

const mine = slot($("#mine"), { ...LOGOS[0], name: "Your logo" });
const pressMine = stateButtons($("#mystates"), (state) => { mine.set(state); pressMine(state); });
pressMine("idle");
let good = { ...LOGOS[0], name: "Your logo" };
async function bring(svg) {
  const logo = { svg, name: "Your logo" };
  $("#err").textContent = "";
  try {
    if (!svg.trim().startsWith("<")) throw new Error("Paste SVG code. It starts with <svg.");
    await mine.use(logo).ready;
    good = logo;
    mine.reveal();
    pressMine("idle");
    mine.canvas.scrollIntoView({ block: "nearest" });
    everywhere(logo);
  } catch (error) { mine.use(good); $("#err").textContent = error.message.replace("moodmark: ", "").replace(/^./, (c) => c.toUpperCase()); }
}
$("#code").value = LOGOS[0].svg;
$("#go").onclick = () => bring($("#code").value);
$("#open").onclick = () => $("#file").click();
$("#file").onchange = async ({ target }) => { if (target.files[0]) bring(($("#code").value = await target.files[0].text())); };
$("#install").onclick = async () => { await navigator.clipboard.writeText("npm install moodmark"); $("#copied").textContent = "Copied"; await wait(1500); $("#copied").textContent = "Copy"; };

const [chatLogo, jobLogo, loadLogo] = uses, say = $("#say");
let run = 0;
async function chat() {
  const me = ++run, stale = () => me !== run;
  say.className = "wait"; say.textContent = "Thinking"; chatLogo.set("thinking");
  await wait(3600); if (stale()) return;
  say.textContent = "Reading 14 changes"; chatLogo.set("working");
  await wait(2200); if (stale()) return;
  say.className = ""; say.textContent = "";
  for (const word of "Uploads now resume after a lost connection, search is faster, and dark mode follows your system.".split(" ")) { say.textContent += word + " "; await wait(55); if (stale()) return; }
  chatLogo.set("done");
}
$("#ask").onclick = chat;
new IntersectionObserver(([entry], self) => { if (entry.isIntersecting) { self.disconnect(); chat(); } }, { threshold: 0.4 }).observe($(".chat"));

let publishing = false, tries = 0;
$("#job").onclick = async () => {
  if (publishing) return;
  publishing = true;
  jobLogo.set("working"); $("#joblabel").textContent = "Publishing";
  await wait(2400);
  const failed = ++tries % 2;
  jobLogo.set(failed ? "error" : "done");
  $("#joblabel").textContent = failed ? "Try again" : "Published";
  $("#jobnote").textContent = failed ? "The connection dropped" : "Your site is live";
  publishing = false;
};
(async () => { while (true) { loadLogo.set("working"); for (let i = 0; i <= 100; i += 2) { $("#pct").textContent = `Loading ${i}%`; await wait(80); } loadLogo.set("done"); $("#pct").textContent = "Ready"; await wait(3400); } })();
