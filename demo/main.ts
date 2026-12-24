import { FINISHES, moodmark, STATES, type Finish, type Moodmark, type Options, type State } from "moodmark";
import { tabIcon } from "moodmark/tab";
import { BRANDS } from "./brands";
import { roll } from "./roll";
import { colorsFor, forget, recall, takeLogo } from "./own";
import { thing } from "./things";
import { tiles } from "./tiles";

const $ = <E extends HTMLElement>(q: string) => document.querySelector<E>(q)!;
type Logo = { name: string; svg: string; bg: string; ink: string };
const LOGOS: Logo[] = [
  { ...BRANDS.stream, bg: "#17505c", ink: "#fff" }, { ...BRANDS.plant, bg: "#ffd3c0", ink: "#123c25" }, { ...BRANDS.tape, bg: "#ffb27a", ink: "#2a1206" }, { ...BRANDS.vet, bg: "#1c3f9e", ink: "#fff" },
  { ...BRANDS.tea, bg: "#c9efb0", ink: "#143d27" }, { ...BRANDS.books, bg: "#cfe3ff", ink: "#0c1f5c" }, { ...BRANDS.gym, bg: "#e3e6eb", ink: "#16181d" }, { ...BRANDS.cafe, bg: "#ffe27a", ink: "#4a1f00" },
];
const WORDS: Record<State, [chat: string, tab: string, save: string]> = {
  idle: ["Ask me anything", "Inbox", "Save"], listening: ["I’m listening", "Listening", "Save"], thinking: ["Reading your question", "Thinking", "Saving"],
  talking: ["Here’s what I found", "Talking", "Saving"], worried: ["Can I delete this file?", "Needs you", "Save again?"],
  working: ["Checking three files", "Working", "Saving"], done: ["Here’s your answer", "Finished", "Saved"], error: ["I lost the connection", "Needs you", "Didn’t save"],
};

let logo = LOGOS[0]!, state: State = "idle", finish: Finish = "plastic", touring = !matchMedia("(prefers-reduced-motion: reduce)").matches, attempt = 0;

/** A canvas whose logo can be swapped while it keeps its state. */
function slot(canvas: HTMLCanvasElement, options: Options = {}) {
  let mark: Moodmark | undefined;
  return { use(next: Logo) { mark?.destroy(); mark = moodmark(canvas, next.svg, { state, finish, ...options, label: next.name }); return mark.ready; }, set: (next: State) => mark?.set(next), finish: (next: Finish) => mark?.finish(next), light: (x: number, y: number) => mark?.light(x, y), reveal: () => mark?.reveal() };
}
const loudness = $<HTMLInputElement>("#voice input"), voice = slot($("#voice canvas"), { state: "listening", level: () => loudness.valueAsNumber });
const slots = ["#big", ".chat canvas", ".tab canvas", ".save canvas"].map((q) => slot($(q)));
const words = [".chat span", ".tab span", ".save span"].map((q) => $(q));
let tab: ReturnType<typeof tabIcon> | undefined;
let open!: () => void;
const wearTiles = tiles($("#tiles"), $("#jobs"), new Promise<void>((done) => (open = done)));

/** Makes one button per choice and returns a function that marks the chosen one. */
function choices<T>(root: HTMLElement, list: readonly T[], look: (item: T, button: HTMLButtonElement) => void, pick: (item: T) => void) {
  const buttons = list.map((item) => { const button = Object.assign(document.createElement("button"), { type: "button", onclick: () => pick(item) }); look(item, button); root.append(button); return button; });
  return (chosen?: T) => buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(list[i] === chosen)));
}

const INSTALL = { npm: "npm install moodmark", pnpm: "pnpm add moodmark", yarn: "yarn add moodmark", bun: "bun add moodmark" };
const USE = {
  React: () => `import { Moodmark } from "moodmark/react";\n\n<Moodmark svg="/logo.svg" state="‹${state}›"${finish === "plastic" ? "" : ` finish="${finish}"`} />`,
  JavaScript: () => `import { moodmark } from "moodmark";\n\nconst logo = moodmark(canvas, "/logo.svg"${finish === "plastic" ? "" : `, { finish: "${finish}" }`});\nlogo.set("‹${state}›");`,
};
let manager: keyof typeof INSTALL = "npm", language: keyof typeof USE = "React";
/** Writes code, colouring the part between ‹ and ›. */
function code(section: string, text: string) {
  const [before, live, after] = text.split(/[‹›]/), pre = $(`${section} pre`);
  pre.textContent = before!;
  if (live) pre.append(Object.assign(document.createElement("mark"), { textContent: live }), after!);
}
const install = () => { markManager(manager); code("#install", INSTALL[manager]); };
const usage = () => { markLanguage(language); code("#usage", USE[language]()); };
const markManager = choices<keyof typeof INSTALL>($("#install .tabs"), Object.keys(INSTALL) as (typeof manager)[], (name, b) => (b.textContent = name), (name) => { manager = name; install(); });
const markLanguage = choices<keyof typeof USE>($("#usage .tabs"), Object.keys(USE) as (typeof language)[], (name, b) => (b.textContent = name), (name) => { language = name; usage(); });
document.querySelectorAll<HTMLElement>(".code").forEach((box) => {
  const button = box.querySelector("button")!;
  button.onclick = async () => {
    try { await navigator.clipboard.writeText(box.querySelector("pre")!.textContent!); button.textContent = "Copied"; } catch { button.textContent = "Select it"; getSelection()!.selectAllChildren(box.querySelector("pre")!); }
    setTimeout(() => (button.textContent = "Copy"), 1600);
  };
});

const markState = choices($("#states"), STATES, (name, b) => (b.textContent = name[0]!.toUpperCase() + name.slice(1)), (name) => { touring = false; show(name); });
function show(next: State) {
  state = next;
  slots.forEach((s) => s.set(next)); tab?.set(next); markState(next); usage();
  words.forEach((word, i) => (word.textContent = WORDS[next][i]!));
}
const markFinish = choices($("#finishes"), FINISHES, (name, b) => (b.textContent = name[0]!.toUpperCase() + name.slice(1)), (name) => { finish = name; [...slots, voice].forEach((s) => s.finish(name)); markFinish(name); usage(); });
markFinish(finish);
// The light follows the pointer.
$("#hero").addEventListener("pointermove", ({ clientX, clientY }) => { const box = $("#big").getBoundingClientRect(), at = (v: number) => Math.max(-1, Math.min(1, v)); slots[0]!.light(at(((clientX - box.x) / box.width) * 2 - 1), at(1 - ((clientY - box.y) / box.height) * 2)); });
$("#poke").onclick = () => { touring = false; show(STATES[(STATES.indexOf(state) + 1) % STATES.length]!); };

const markLogo = choices($("#logos"), LOGOS, (item, b) => { b.innerHTML = item.svg; b.ariaLabel = item.name; b.firstElementChild!.setAttribute("aria-hidden", "true"); }, (item) => { attempt++; forget(); $("#say").textContent = ""; wearTiles(); void wear(item); });
async function wear(next: Logo) {
  logo = next;
  const { style } = document.documentElement;
  style.setProperty("--bg", next.bg); style.setProperty("--ink", next.ink);
  $<HTMLMetaElement>("meta[name=theme-color]").content = next.bg;
  markLogo(next);
  // The big logo first, then the small ones and the tiles.
  await slots[0]!.use(next).finally(open);
  if (logo !== next) return;
  tab?.destroy(); tab = tabIcon(next.svg, { state });
  await Promise.all([tab.ready, ...[...slots.slice(1), voice].map((s) => s.use(next))]);
}

takeLogo($("#give button"), $("#hero"), async (own) => {
  const mine = ++attempt, colors = await colorsFor(own.svg);
  if (mine !== attempt) return;
  touring = false; show("idle");
  await wear({ ...own, ...colors });
  wearTiles({ ...own, ...colors });
  slots[0]!.reveal();
  $("#say").replaceChildren("That’s yours. It’s in the examples below too. ", Object.assign(document.createElement("a"), { href: "./jobs.html", textContent: "See it do nine jobs" }));
}, (message) => ($("#say").textContent = message));

// Clips play only while they're on screen, and stay still when motion is unwelcome.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { const seen = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => { const clip = target as HTMLVideoElement; if (isIntersecting) void clip.play().catch(() => {}); else clip.pause(); }), { threshold: 0.4 }); document.querySelectorAll("#clips video").forEach((clip) => seen.observe(clip)); }
$("#game-art").innerHTML = ["Shoe", "Parcel"].map((name) => `<img alt="" src="data:image/svg+xml,${encodeURIComponent(thing(name).svg)}">`).join("");

const drive = $<HTMLButtonElement>("#roll");
drive.onclick = () => { touring = false; drive.disabled = true; const free = () => { drive.disabled = false; }; roll({ onEnd: free }).catch((error: Error) => { free(); $("#say").textContent = error.message; }); };

const speak = () => code("#level", `<Moodmark svg="/logo.svg" state="listening" level={‹${loudness.valueAsNumber.toFixed(2)}›} />`);
loudness.oninput = speak;

const kept = recall();
if (kept) { const own = { ...kept, ...(await colorsFor(kept.svg)) }; logo = own; wearTiles(own); }
void wear(logo); install(); speak(); show("idle");
// Shows every state once, then rests.
const TOUR: [State, number][] = [["idle", 1400], ["listening", 2600], ["thinking", 3600], ["working", 2600], ["done", 3000], ["idle", 0]];
for (const [next, ms] of TOUR) { if (!touring) break; show(next); await new Promise((done) => setTimeout(done, ms)); }
