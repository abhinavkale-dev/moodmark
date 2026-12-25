// Shows the worlds one at a time, each with its number and its code.
import type { World, WorldOptions } from "moodmark/worlds";
import cabin from "./places/cabin";
import cabinCode from "./places/cabin.ts?raw";
import desert from "./places/desert";
import desertCode from "./places/desert.ts?raw";
import { BALL, CAT, HEAD, HEART, SPRAYED } from "./places/drawings";
import island from "./places/island";
import islandCode from "./places/island.ts?raw";
import shore from "./places/shore";
import shoreCode from "./places/shore.ts?raw";
import { BROWSER, DATABASE, FERN, MISO, PIP, SERVER } from "./characters";

type Make = (canvas: HTMLCanvasElement, more?: WorldOptions) => Promise<World>;
const PLACES: Record<string, { name: string; what: string; start: number; make: Make; code: string }> = {
  desert: { name: "Desert", what: "Launch", start: 0.6, make: desert, code: desertCode },
  island: { name: "Island", what: "Savings goal", start: 0.35, make: island, code: islandCode },
  cabin: { name: "Cabin", what: "Work done today", start: 0.7, make: cabin, code: cabinCode },
  shore: { name: "Shore", what: "Water", start: 0.7, make: shore, code: shoreCode },
};
const $ = <E extends HTMLElement>(q: string) => document.querySelector<E>(q)!, query = new URLSearchParams(location.search), number = $<HTMLInputElement>("#number"), code = $("#code");
let live: World | undefined, turn = 0;

// Drawings are kept in their own file, so the copied code gets the ones it uses.
const DRAWN: Record<string, string> = { BALL, CAT, HEAD, HEART, SPRAYED };
const PEOPLE: Record<string, { svg: string }> = { BROWSER, DATABASE, FERN, MISO, PIP, SERVER };
const whole = (text: string) => text.replace(/import \{ (.*) \} from "\.\/drawings";\n/, (_, names: string) => names.split(", ").map((n) => `const ${n} = \`${DRAWN[n]}\`;\n`).join("")).replace(/import \{ (.*) \} from "\.\.\/characters";\n/, (_, names: string) => names.split(", ").map((n) => `const ${n} = { svg: \`${PEOPLE[n]!.svg}\` };\n`).join(""));

async function open(id: string) {
  const place = PLACES[id]!, mine = ++turn, canvas = document.createElement("canvas"), bar = $("#wait"), fill = $("#wait i");
  for (const b of document.querySelectorAll<HTMLElement>("#names button")) b.setAttribute("aria-pressed", String(b.dataset.id === id));
  live?.destroy(); live = undefined; canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", `${place.name}. Drag to turn it.`); $("#stage").replaceChildren(canvas); bar.hidden = false; fill.style.transform = "scaleX(0)";
  $("#what").textContent = place.what; number.value = String(place.start * 100); say(); $("#code pre").textContent = place.code; code.hidden = true; tell();
  try {
    const world = await place.make(canvas, { saved: query.has("fresh") ? undefined : `./light/${id}.light`, progress: (k) => { if (mine === turn) fill.style.transform = `scaleX(${k})`; } });
    if (mine !== turn) return world.destroy();
    live = world; world.set(Number(number.value) / 100); canvas.className = "on"; bar.hidden = true; document.body.dataset.ready = id;
  } catch (e) { if (mine !== turn) return; bar.hidden = true; const p = document.createElement("p"); p.style.cssText = "color:#fff;padding:24px"; p.textContent = "This browser couldn't draw the world. Try one with WebGL 2 turned on."; $("#stage").replaceChildren(p); console.error(e); }
}
const say = () => { $("#shown").textContent = `${number.value}%`; };
number.addEventListener("input", () => { say(); live?.set(Number(number.value) / 100); });
const tell = () => { const id = document.querySelector<HTMLElement>("#names [aria-pressed=true]")!.dataset.id!; $("#show").textContent = code.hidden ? `Show the code (${PLACES[id]!.code.trim().split("\n").length} lines)` : "Hide the code"; $("#show").setAttribute("aria-expanded", String(!code.hidden)); };
$("#show").addEventListener("click", () => { code.hidden = !code.hidden; tell(); });
$("#copy").addEventListener("click", async () => { const id = document.querySelector<HTMLElement>("#names [aria-pressed=true]")!.dataset.id!, b = $("#copy"); try { await navigator.clipboard.writeText(whole(PLACES[id]!.code)); b.textContent = "Copied"; } catch { b.textContent = "Couldn't copy. Select the code instead."; } setTimeout(() => { b.textContent = "Copy code"; }, 1600); });
for (const [id, p] of Object.entries(PLACES)) { const b = document.createElement("button"); b.type = "button"; b.dataset.id = id; b.textContent = p.name; b.addEventListener("click", () => void open(id)); $("#names").append(b); }
Object.assign(window, { world: () => live, make: (id: string, canvas: HTMLCanvasElement, more: WorldOptions) => PLACES[id]!.make(canvas, more) });
void open(PLACES[query.get("world") ?? ""] ? query.get("world")! : "desert");
