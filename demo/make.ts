import { canClear, makeLoop, makeVideo } from "./film";
import { plain } from "./own";
import { ACTS, explain, launch, story, type Act, type Explain, type Launch, type Part } from "./films";
import { drawScene, pace, prepare, type Scene } from "./scene";
import { DANCES, FRAMES, PALETTES, sticker, type Dance, type Frame } from "./templates";
import { el, emoji, fontsReady, pickThing, picture } from "./picker";
import { shape, thing, tidy, type Thing } from "./things";

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
await fontsReady;

const t = thing;
type Sticker = { word: string; thing?: Thing; dance: Dance };
type Kind = "launch" | "story" | "sticker" | "explain";
interface Made { launch: Launch; story: { parts: Part[] }; sticker: Sticker; explain: Explain }
type Idea<K extends Kind> = { name: string; colors: number; frame?: Frame; make: () => Made[K] };
const IDEAS: { [K in Kind]: Idea<K>[] } = {
  launch: [
    { name: "App launch", colors: 0, make: () => ({ thing: t("Rocket"), name: "Potluck", picture: t("Phone"), line: "Dinner plans in one tap", end: "Out today", tick: true }) },
    { name: "Shop sale", colors: 1, make: () => ({ thing: t("Shoe"), name: "50% off", picture: t("Parcel"), line: "Every running shoe", end: "Ends Sunday", tick: false }) },
    { name: "Birthday", colors: 4, make: () => ({ thing: emoji("🎂"), name: "Mia is 7", picture: emoji("🎈"), line: "Party at our house", end: "Saturday, 3pm", tick: false }) },
    { name: "New song", colors: 5, make: () => ({ thing: emoji("🎧"), name: "Night bus", picture: emoji("💿"), line: "My first single", end: "Friday", tick: false }) },
  ],
  story: [
    { name: "The coffee run", colors: 0, make: () => ({ parts: [{ a: t("Rocket"), b: t("Coffee"), act: "meet", line: "Rocket wanted a coffee." }, { a: t("Rocket"), b: t("Coffee"), act: "chase", line: "Coffee had other plans." }, { a: t("Coffee"), b: t("Trophy"), act: "win", line: "Coffee won." }] }) },
    { name: "A plant’s day", colors: 0, make: () => ({ parts: [{ a: t("Cloud"), b: t("Plant"), act: "meet", line: "It rained on Monday." }, { a: t("Sun"), b: t("Plant"), act: "grow", line: "The sun came out on Tuesday." }, { a: t("Plant"), b: t("House"), act: "bump", line: "By Friday it needed a bigger house." }] }) },
    { name: "Cat and fish", colors: 0, make: () => ({ parts: [{ a: emoji("🐈"), b: emoji("🐟"), act: "meet", line: "The cat met a fish." }, { a: emoji("🐈"), b: emoji("🐟"), act: "chase", line: "The fish did not want to be friends." }, { a: emoji("🐟"), b: emoji("🐈"), act: "bump", line: "The fish was stronger." }] }) },
  ],
  sticker: [
    { name: "New video", colors: 1, make: () => ({ word: "NEW", dance: "jump" }) },
    { name: "Follow me", colors: 2, make: () => ({ word: "Follow", thing: emoji("👋"), dance: "wave" }) },
    { name: "Pizza time", colors: 3, make: () => ({ word: "", thing: emoji("🍕"), dance: "spin" }) },
    { name: "Reaction", colors: 4, make: () => ({ word: "WHAT", dance: "shout" }) },
  ],
  explain: [
    { name: "A parcel’s trip", colors: 2, make: () => ({ title: "How your parcel reaches you", carry: t("Parcel"), trouble: -1, stops: [{ thing: t("Phone"), name: "You", line: "You tap Buy." }, { thing: t("Van"), name: "Van", line: "The van collects it at six." }, { thing: t("House"), name: "Home", line: "It’s on your step by lunch." }] }) },
    { name: "Van trouble", colors: 1, make: () => ({ title: "What if the van breaks down?", carry: t("Parcel"), trouble: 1, stops: [{ thing: t("Phone"), name: "You", line: "You tap Buy." }, { thing: t("Van"), name: "Van", line: "The van won’t start, so your parcel waits." }, { thing: t("House"), name: "Home", line: "It’s on your step by lunch." }] }) },
    { name: "Seed to cup", colors: 3, make: () => ({ title: "Where coffee comes from", carry: emoji("🫘"), trouble: -1, stops: [{ thing: t("Plant"), name: "Farm", line: "Coffee starts as a seed in a fruit." }, { thing: emoji("🔥"), name: "Roaster", line: "Heat turns the green seeds brown." }, { thing: t("Coffee"), name: "Cup", line: "Hot water does the rest." }] }) },
    { name: "Paying by card", colors: 5, make: () => ({ title: "What happens when you tap your card", carry: t("Coin"), trouble: -1, stops: [{ thing: emoji("💳"), name: "Card", line: "Your card says who you are." }, { thing: emoji("🏦"), name: "Bank", line: "Your bank checks there’s enough." }, { thing: emoji("🏪"), name: "Shop", line: "The shop hears yes in about a second." }] }) },
  ],
};
const ABOUT: Record<Kind, [title: string, says: string]> = {
  launch: ["Announce something", "Type the words and pick the things. You get a short video to post."],
  story: ["Tell a tiny story", "Pick who’s in each scene and what they do. Anything can be a character."],
  sticker: ["Make a sticker", "A loop with nothing behind it, to put over your own video or in a message."],
  explain: ["Explain how it works", "Something travels from stop to stop, and each stop says what it does."],
};

let kind = "launch" as Kind, made: Made[Kind] = IDEAS.launch[0]!.make(), palette = PALETTES[0]!, frame: Frame = "wide", scene: Scene = compose(), playing = !matchMedia("(prefers-reduced-motion: reduce)").matches, clock = 0, last = 0, job = 0, busy = false, stale = true;
const speed = pace();
const view = $<HTMLCanvasElement>("view"), g = view.getContext("2d")!;
const say = (text: string, bad = false) => { $("say").textContent = text; $("say").toggleAttribute("data-bad", bad); };

function compose(bg?: string): Scene {
  if (kind === "launch") return launch(made as Launch, frame, palette);
  if (kind === "story") return story(made as Made["story"], frame);
  if (kind === "explain") return explain(made as Explain, frame, palette);
  return sticker(made as Sticker, "square", palette, bg);
}
let waiting = 0;
/** Something changed: show it, and drop any file being made from the old choices. */
function change() {
  job++; stale = true;
  scene = compose();
  const { needs } = scene, mine = ++waiting;
  tidy(needs);
  needs.forEach((svg) => void shape(svg).then(() => { stale = true; }, (error) => { if (mine === waiting) say(plain(error), true); }));
  view.toggleAttribute("data-clear", kind === "sticker");
  view.setAttribute("aria-label", `Preview: ${title() || ABOUT[kind][0]}`);
  colors.forEach((b, i) => b.setAttribute("aria-pressed", String(PALETTES[i] === palette)));
  shapes.forEach((b, i) => b.setAttribute("aria-pressed", String(Object.keys(FRAMES)[i] === frame)));
  if (!busy) say(kind === "sticker" ? "Loops every 2.4 seconds" : `${scene.length.toFixed(1)} seconds, ${scene.w} × ${scene.h}`);
}
const title = () => ({ launch: () => (made as Launch).name, story: () => (made as Made["story"]).parts[0]!.line, sticker: () => (made as Sticker).word || (made as Sticker).thing?.name || "", explain: () => (made as Explain).title })[kind]();

const colors = PALETTES.map((p) => { const b = el("button", { type: "button", ariaLabel: p.name, onclick: () => { palette = p; change(); } }); b.style.background = `linear-gradient(90deg,${p.a} 50%,${p.b} 50%)`; $("colors").append(b); return b; });
const shapes = (Object.keys(FRAMES) as Frame[]).map((key) => { const b = el("button", { type: "button", textContent: FRAMES[key][0], onclick: () => { frame = key; change(); } }); $("shapes").querySelector(".set")!.append(b); return b; });

/** A button that shows a thing and opens the picker. */
function pick(label: string, now: Thing | undefined, use: (next: Thing) => void) {
  const face = el("i", {}, now ? picture(now.svg) : "+"), button = el("button", { type: "button", className: "pick", ariaLabel: `${label}: ${now?.name ?? "none"}. Change it` }, label, face);
  button.onclick = () => pickThing(label, (next) => { use(next); face.replaceChildren(picture(next.svg)); button.ariaLabel = `${label}: ${next.name}. Change it`; change(); });
  return button;
}
const field = (label: string, value: string, maxLength: number, use: (next: string) => void) => { const input = el("input", { value, maxLength, autocomplete: "off" }); input.oninput = () => { use(input.value); change(); }; return el("label", { className: "field" }, label, input); };
const choice = <K extends string>(label: string, options: Record<K, string>, value: K, use: (next: K) => void) => { const select = el("select", {}, ...Object.entries<string>(options).map(([key, text]) => el("option", { value: key, textContent: text }))); select.value = value; select.onchange = () => { use(select.value as K); change(); }; return el("label", { className: "field" }, label, select); };
const row = (...children: Node[]) => el("div", { className: "row" }, ...children);
const group = (name: string, ...children: Node[]) => { const box = el("fieldset", { className: "card" }, ...children); box.setAttribute("aria-label", name); return box; };
/** Changes which fields there are, then draws them again. */
const again = (edit: () => void) => () => { edit(); fields(); change(); };

function fields() {
  const out: Node[] = [];
  if (kind === "launch") {
    const it = made as Launch, tick = el("input", { type: "checkbox", checked: it.tick }); tick.onchange = () => { it.tick = tick.checked; change(); };
    out.push(row(pick("Opens with", it.thing, (next) => { it.thing = next; }), field("First words", it.name, 24, (v) => { it.name = v; })), row(pick("Then shows", it.picture, (next) => { it.picture = next; }), field("Middle words", it.line, 40, (v) => { it.line = v; })), field("Last words", it.end, 24, (v) => { it.end = v; }), el("label", { className: "check" }, tick, "Turn into a tick at the end"));
  } else if (kind === "story") {
    const { parts } = made as Made["story"];
    parts.forEach((part, i) => out.push(group(`Scene ${i + 1}`, field(`Scene ${i + 1}`, part.line, 48, (v) => { part.line = v; }), el("div", { className: "things" }, pick("Who", part.a, (next) => { part.a = next; }), choice<Act>("Does what", ACTS, part.act, (v) => { part.act = v; }), pick("To", part.b, (next) => { part.b = next; })), ...(parts.length > 1 ? [el("button", { type: "button", className: "drop", textContent: `Remove scene ${i + 1}`, onclick: again(() => parts.splice(i, 1)) })] : []))));
    if (parts.length < 5) out.push(el("div", { className: "set" }, el("button", { type: "button", textContent: "Add a scene", onclick: again(() => parts.push({ ...parts.at(-1)!, act: "grow", line: "And then…" })) })));
  } else if (kind === "sticker") {
    const it = made as Sticker;
    out.push(row(pick("Thing", it.thing, (next) => { it.thing = next; }), field("Word", it.word, 14, (v) => { it.word = v; })), ...(it.thing ? [el("button", { type: "button", className: "drop", textContent: "Remove the thing", onclick: again(() => { it.thing = undefined; it.word ||= "NEW"; }) })] : []), choice<Dance>("Move", DANCES, it.dance, (v) => { it.dance = v; }));
  } else {
    const it = made as Explain, { stops } = it;
    out.push(row(pick("What travels", it.carry, (next) => { it.carry = next; }), field("Question", it.title, 48, (v) => { it.title = v; })));
    stops.forEach((stop, i) => out.push(group(`Stop ${i + 1}`, el("div", { className: "things" }, pick(`Stop ${i + 1}`, stop.thing, (next) => { stop.thing = next; }), field("Name", stop.name, 14, (v) => { stop.name = v; })), field("What happens here", stop.line, 60, (v) => { stop.line = v; }), ...(stops.length > 2 ? [el("button", { type: "button", className: "drop", textContent: `Remove stop ${i + 1}`, onclick: again(() => { stops.splice(i, 1); it.trouble = -1; }) })] : []))));
    if (stops.length < 4) out.push(el("div", { className: "set" }, el("button", { type: "button", textContent: "Add a stop", onclick: again(() => stops.push({ thing: t("Bulb"), name: "Next", line: "Say what happens here." })) })));
    out.push(choice("Goes wrong at", { "-1": "Nowhere", ...Object.fromEntries(stops.map((stop, i) => [i, `Stop ${i + 1}, ${stop.name}`])) } as Record<string, string>, String(it.trouble), (v) => { it.trouble = Number(v); }));
  }
  $("fields").replaceChildren(...out);
}

let link = "";
async function save(button: HTMLButtonElement, suffix: string, film: (stop: { stale(): boolean; onProgress(part: number): void }) => Promise<Blob | undefined>) {
  const mine = ++job, buttons = [...$("save").querySelectorAll("button")], text = button.textContent!, name = title().toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || kind;
  busy = true; buttons.forEach((b) => (b.disabled = true));
  try {
    button.textContent = "Getting ready…";
    await prepare(scene);
    const file = await film({ stale: () => mine !== job, onProgress: (part) => { button.textContent = `Making it, ${Math.round(part * 100)}%`; } });
    if (!file) { say("You changed something, so that one was dropped. Download again when you’re ready."); return; }
    URL.revokeObjectURL(link); link = URL.createObjectURL(file);
    const a = el("a", { href: link, download: `${name}${suffix}` }); a.click();
    say(`${a.download} saved, ${file.size > 1e6 ? `${(file.size / 1e6).toFixed(1)} MB` : `${Math.round(file.size / 1000)} KB`}`);
  } catch (error) { say(plain(error), true); } finally { busy = false; button.textContent = text; buttons.forEach((b) => (b.disabled = false)); stale = true; }
}
async function buttons() {
  const add = (text: string, suffix: string, film: Parameters<typeof save>[2]) => { const b = el("button", { type: "button", textContent: text }); b.onclick = () => void save(b, suffix, film); return b; };
  if (kind !== "sticker") { $("save").replaceChildren(add("Download video", ".mp4", (stop) => makeVideo(scene, { side: Math.max(scene.w, scene.h), fps: 30, ...stop }))); return; }
  const clear = await canClear();
  if (kind !== "sticker") return;
  $("save").replaceChildren(add("Download GIF", ".gif", (stop) => makeLoop(scene, { side: 480, fps: 25, ...stop })), ...(clear ? [add("See-through WebM", ".webm", (stop) => makeVideo(scene, { side: 1080, fps: 30, ...stop }, true))] : []), add("Green screen MP4", "-green.mp4", (stop) => makeVideo(compose("#00b140"), { side: 1080, fps: 30, ...stop })));
}

function start(idea: Idea<Kind>) {
  made = idea.make(); palette = PALETTES[idea.colors]!; clock = 0;
  $("ideas").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === idea.name)));
  fields(); change();
}
function open() {
  const asked = location.hash.slice(1); kind = asked in IDEAS ? (asked as Kind) : "launch";
  const [head, says] = ABOUT[kind], list = IDEAS[kind] as Idea<Kind>[];
  document.querySelector("h1")!.textContent = head; document.querySelector(".lede")!.textContent = says;
  document.querySelectorAll<HTMLAnchorElement>("#kinds a").forEach((a) => (a.hash === `#${kind}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("ideas").replaceChildren(...list.map((idea) => el("button", { type: "button", textContent: idea.name, onclick: () => start(idea) })));
  $("shapes").hidden = kind === "sticker"; $("colors").parentElement!.hidden = kind === "story"; $("colors").previousElementSibling!.textContent = kind === "sticker" ? "Colors" : "Train and letters";
  start(list[0]!); void buttons();
}
addEventListener("hashchange", open);

const mark = () => { $("play").textContent = playing ? "Pause" : "Play"; };
$("play").onclick = () => { playing = !playing; mark(); };
mark(); open();

(function tick(time: number) {
  requestAnimationFrame(tick);
  if (playing && last) clock = (clock + Math.min(0.1, (time - last) / 1000)) % scene.length;
  if (playing && !busy && !stale) speed.tick(time);
  last = time;
  if (busy || (!playing && !stale)) return;
  // The preview fits its space; the file is always full size.
  const box = $("stage"), pad = getComputedStyle(box), room = box.clientWidth - parseFloat(pad.paddingLeft) * 2, high = innerWidth > 900 ? innerHeight - 140 : innerHeight * 0.38, fit = Math.min(room / scene.w, high / scene.h), scale = Math.min(devicePixelRatio, speed.side() / (Math.max(scene.w, scene.h) * fit)), w = Math.round(scene.w * fit * scale), h = Math.round(scene.h * fit * scale);
  if (view.width !== w || view.height !== h) { view.width = w; view.height = h; view.style.width = `${scene.w * fit}px`; }
  try { stale = !drawScene(g, scene, playing || clock ? clock : scene.poster, false); } catch (error) { say(plain(error), true); }
})(0);
