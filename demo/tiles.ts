import { moodmark, type Finish, type Moodmark, type State } from "moodmark";
import { BRANDS } from "./brands";
import { BROWSER, DATABASE, FERN, ICONS, MISO, PIP, SERVER } from "./characters";
import { REACT, perform } from "./icons";
import type { Own } from "./own";

/** One moment: a state for each logo, what the tile says, and for how long. */
type Step = [states: State[], words: string[], ms: number];
type Tile = { id: string; title: string; page: string; bg: string; ink: string; logos: { name: string; svg: string }[]; finish?: Finish; level?: () => number; fixed?: boolean; steps: Step[] };
const one = (state: State, words: string, ms = 2000): Step => [[state], [words], ms];
const seconds = () => performance.now() / 1000;
const speech = () => Math.max(0, Math.sin(seconds() * 9.1) * Math.sin(seconds() * 3.7 + 1) * 0.6 + 0.4), beat = () => Math.exp(-((seconds() / 0.54) % 1) * 4);

export const MAIN: Tile[] = [
  { id: "voice", title: "A face for your voice agent", page: "uses", bg: "#bfe3ff", ink: "#0b2a52", logos: [PIP], finish: "ceramic", level: speech, steps: [one("idle", "Ask me anything", 600), one("listening", "I’m listening", 2200), one("thinking", "Hmm", 1500), one("talking", "Here’s what I found", 2400), one("idle", "Ask me anything", 0)] },
  { id: "stream", title: "A character for your stream", page: "uses", bg: "#8fd3ff", ink: "#0b3b5c", logos: [MISO], finish: "ceramic", level: speech, steps: [one("talking", "", 3000), one("done", "", 2600), one("idle", "", 0)] },
  { id: "buddy", title: "What your coding agents are doing", page: "uses", bg: "#e4f3d8", ink: "#143d27", logos: [FERN, FERN, FERN], steps: [[["thinking", "working", "idle"], ["Thinking", "Editing", "Resting"], 1800], [["working", "working", "thinking"], ["Editing", "Editing", "Thinking"], 1600], [["worried", "done", "working"], ["Needs you", "Finished", "Editing"], 3000], [["done", "idle", "idle"], ["Finished", "Resting", "Resting"], 0]] },
  { id: "streak", title: "A streak that worries", page: "uses", bg: "#232a5c", ink: "#fff", logos: [{ name: "Streak", svg: ICONS.flame }], fixed: true, level: () => 0.8, steps: [one("idle", "29 days, 20 hours left", 1200), one("worried", "29 days, 2 hours left", 2600), one("done", "30 days", 2600), one("idle", "30 days", 0)] },
  { id: "explain", title: "A system that explains itself", page: "explain", bg: "#dfe5f0", ink: "#17181c", logos: [BROWSER, SERVER, DATABASE], fixed: true, steps: [[["working", "idle", "idle"], ["Asking", "Ready", "Ready"], 1500], [["thinking", "thinking", "idle"], ["Waiting", "Reading", "Ready"], 1500], [["thinking", "worried", "error"], ["Waiting", "Uh oh", "Down"], 2400], [["error", "worried", "error"], ["Error 500", "Uh oh", "Down"], 2200], [["idle", "idle", "idle"], ["Ready", "Ready", "Ready"], 0]] },
  { id: "game", title: "A game for your 404 page", page: "game", bg: "#ffd9e4", ink: "#3b0f22", logos: [BRANDS.tape], steps: [one("working", "Running", 1500), one("error", "312 m", 2200), one("done", "Your best yet", 2600), one("idle", "This page ran away", 0)] },
];
export const JOBS: Tile[] = [
  { id: "login", title: "Log in", page: "jobs", bg: "#cfe3ff", ink: "#0c1f5c", logos: [BRANDS.books], steps: [one("working", "Checking", 1000), one("error", "Wrong password", 2000), one("working", "Checking", 1000), one("done", "Welcome back", 2600), one("idle", "Enter your password", 0)] },
  { id: "lost", title: "Say a page is missing", page: "jobs", bg: "#17505c", ink: "#fff", logos: [BRANDS.stream], steps: [one("thinking", "Looking for it", 1800), one("error", "This page has passed on", 2600), one("idle", "404", 0)] },
  { id: "player", title: "Play music", page: "jobs", bg: "#ffb27a", ink: "#2a1206", logos: [BRANDS.tape], level: beat, steps: [one("listening", "Playing", 4300), one("idle", "Paused", 0)] },
  { id: "till", title: "Take a card", page: "jobs", bg: "#e3e6eb", ink: "#16181d", logos: [BRANDS.gym], level: () => 0.6, steps: [one("listening", "Got it", 900), one("working", "Paying", 1500), one("done", "Come on in", 2600), one("idle", "Day pass, £9", 0)] },
  { id: "quiz", title: "Mark an answer", page: "jobs", bg: "#ffe27a", ink: "#4a1f00", logos: [BRANDS.cafe], steps: [one("error", "No, luna is moon", 2200), one("done", "Yes, sol", 2600), one("idle", "“Sun” in Spanish?", 0)] },
  { id: "uptime", title: "Tell you the site is down", page: "jobs", bg: "#ffd3c0", ink: "#123c25", logos: [BRANDS.plant], steps: [one("error", "The shop is down", 2200), one("working", "Restarting", 1300), one("done", "Back up", 2600), one("idle", "Everything is up", 0)] },
  { id: "group", title: "Show who’s talking", page: "jobs", bg: "#efe6ff", ink: "#2c1458", logos: [BRANDS.tea, BRANDS.vet, BRANDS.gym], fixed: true, level: speech, steps: [[["talking", "idle", "idle"], ["Is the tea order in?"], 1700], [["idle", "idle", "talking"], ["It went out at six"], 1700], [["idle", "talking", "idle"], ["The dogs can smell it"], 1700], [["idle", "idle", "idle"], ["Nobody’s talking"], 0]] },
  { id: "board", title: "Announce a sale", page: "jobs", bg: "#c9efb0", ink: "#143d27", logos: [BRANDS.tea], steps: [one("done", "Leather bag, £140", 2600), one("idle", "£2,450 today", 0)] },
  { id: "timer", title: "Tell you to take a break", page: "jobs", bg: "#1c3f9e", ink: "#fff", logos: [BRANDS.vet], steps: [one("thinking", "Focus", 3200), one("done", "Walk the dog", 2600), one("idle", "Five seconds", 0)] },
];

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) => { const el = Object.assign(document.createElement(tag), props); el.append(...children); return el; };
const shown = new Set<Element>(), turns: { root: Element; play: () => Promise<unknown>; touched: boolean }[] = [];
const watch = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => (isIntersecting ? shown.add(target) : shown.delete(target))), { threshold: 0.6 });

/** Each logo takes a moment to shape, so it waits until its place is close to the screen. */
let first: Promise<void>;
const near = (place: Element, start: () => void) => new IntersectionObserver((entries, self) => { if (entries.some((entry) => entry.isIntersecting)) { self.disconnect(); void first.then(start); } }, { rootMargin: "600px" }).observe(place);

/** A live tile. Press it to play it; the caption opens the full example. */
function build(tile: Tile) {
  const { id, title, page, bg, ink, logos, finish, level, fixed, steps } = tile, rest = steps.at(-1)!, several = rest[1].length > 1;
  const canvases = logos.map(() => make("canvas")), words = rest[1].map((text) => make("span", { textContent: text }));
  const button = make("button", { type: "button", className: `tile ${id}`, ariaLabel: `Play: ${title}` });
  if (id === "stream") button.append(make("i"), make("i"), make("i"));
  button.append(make("span", { className: "cast" }, ...canvases.map((canvas, i) => (several ? make("span", {}, canvas, words[i]!) : canvas))));
  if (!several && rest[1][0]) button.append(words[0]!);
  const root = make("article", { id: `use-${id}` }, button, make("a", { href: `./${page}.html#${id}`, textContent: title }));
  let marks: Moodmark[] = [], own: Own | undefined, run = 0;
  const show = ([states, text]: Step) => { marks.forEach((mark, i) => mark.set(states[i]!)); words.forEach((word, i) => (word.textContent = text[i]!)); };
  const draw = () => { marks.forEach((mark) => mark.destroy()); marks = logos.map((logo, i) => moodmark(canvases[i]!, own?.svg ?? logo.svg, { label: own?.name ?? logo.name, finish, level, state: rest[0][i] })); marks.forEach((mark) => mark.ready.catch(console.error)); };
  const color = (back: string, front: string) => { button.style.background = back; button.style.color = front; };
  const play = async () => { const mine = ++run; for (const step of steps) { if (mine !== run) return; show(step); await new Promise((done) => setTimeout(done, step[2])); } };
  const turn = { root: button, play, touched: false };
  button.onclick = () => { turn.touched = true; void play(); };
  near(button, draw);
  color(bg, ink); watch.observe(button); turns.push(turn);
  return { root, wear(next?: Own & { bg: string; ink: string }) { if (fixed) return; own = next; if (id !== "stream") color(next?.bg ?? bg, next?.ink ?? ink); if (marks.length) draw(); } };
}

/** The row of icons that react when pressed. */
function icons() {
  const row = make("div", { className: "icons" });
  const plays = REACT.map((react) => {
    const canvas = make("canvas"), item = make("span", { className: "item" }), button = make("button", { type: "button", ariaLabel: react.name }, canvas, item);
    let mark: Moodmark | undefined;
    near(row, () => { mark = moodmark(canvas, ICONS[react.icon], { label: react.name, shadow: false, follow: false }); mark.ready.catch(console.error); });
    button.style.background = react.bg; row.append(button);
    const play = () => { if (mark) perform(react, mark, canvas, item); };
    button.onclick = () => { turn.touched = true; play(); };
    return play;
  });
  const turn = { root: row, touched: false, play: async () => { for (const play of plays) { play(); await new Promise((done) => setTimeout(done, 700)); } } };
  watch.observe(row); turns.push(turn);
  return make("article", { id: "use-icons" }, row, make("a", { href: "./uses.html#icons", textContent: "Icons that react when you press them" }));
}

/** `after` is when the page's big logo is up, so the tiles never hold it back. */
export function tiles(main: Element, jobs: Element, after: Promise<void>) {
  first = after;
  const made = [...MAIN.map(build), ...JOBS.map(build)];
  main.append(...made.slice(0, MAIN.length).map(({ root }) => root), icons());
  jobs.append(...made.slice(MAIN.length).map(({ root }) => root));
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) void (async () => {
    // One tile performs at a time. A tile you have pressed is yours, so it stops performing by itself.
    for (let i = 0; ; i++) {
      const turn = turns[i % turns.length]!;
      if (!document.hidden && !turn.touched && shown.has(turn.root)) await turn.play();
      await new Promise((done) => setTimeout(done, 120));
    }
  })();
  return (own?: Own & { bg: string; ink: string }) => made.forEach((tile) => tile.wear(own));
}
