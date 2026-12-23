import type { Shape } from "../src/shape";
import { borrow } from "../src/shapes";
import { BRANDS } from "./brands";
import { forget, recall, takeLogo } from "./own";
import { frame, makeGif, paint, type Look } from "./gif";
import { MOVES } from "./moves";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SIZES = { emoji: { name: "Emoji", size: 128, fps: 20, limit: 128 * 1024 }, readme: { name: "README", size: 256, fps: 25 }, big: { name: "Big", size: 512, fps: 25 } } as const;
const COLORS = ["#ffffff", "#ffd95c", "#ffb9a3", "#bfe3c4", "#bcd8ff", "#16181d"];
const REPO = "https://github.com/abhinavkale-dev/moodmark";

let shape: Shape | undefined, name = "ghostlight", free = () => {}, move = "jump", size: keyof typeof SIZES = "readme", background: string | undefined = "#bcd8ff", edge = "#ffffff";
let crop: ReturnType<typeof frame> | undefined, job = 0, loading = 0, link = "";
const calm = matchMedia("(prefers-reduced-motion: reduce)"), view = $<HTMLCanvasElement>("view"), g = view.getContext("2d")!;
const look = (): Look => ({ shape: shape!, move: MOVES[move]!, background, edge });
const say = (text: string, bad = false) => { $("say").textContent = text; $("say").toggleAttribute("data-bad", bad); };

function choices<K extends string>(root: string, keys: readonly K[], text: (key: K) => string, now: () => K, pick: (key: K) => void) {
  const buttons = keys.map((key) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text(key); b.onclick = () => { pick(key); change(); }; $(root).append(b); return b; });
  return () => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(keys[i] === now())));
}
const marks = [
  choices("moves", Object.keys(MOVES), (key) => MOVES[key]!.name, () => move, (key) => { move = key; }),
  choices("sizes", Object.keys(SIZES) as (keyof typeof SIZES)[], (key) => SIZES[key].name, () => size, (key) => { size = key; if (key === "emoji") background = undefined; }),
  choices("edges", ["#ffffff", "#16181d"], (key) => (key === "#ffffff" ? "Light" : "Dark"), () => edge, (key) => { edge = key; }),
];
const swatches = [undefined, ...COLORS].map((color) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", color ? `Background ${color}` : "See-through background"); if (color) b.style.background = color; b.onclick = () => { background = color; change(); }; $("colors").append(b); return b; });
$("colors").append($("own"));
$<HTMLInputElement>("own-color").oninput = ({ target }) => { background = (target as HTMLInputElement).value; change(); };

/** Something changed: drop any GIF made from the old choices. */
function change() {
  job++;
  marks.forEach((mark) => mark());
  swatches.forEach((b, i) => b.setAttribute("aria-pressed", String(background === [undefined, ...COLORS][i])));
  $("own").toggleAttribute("data-on", !!background && !COLORS.includes(background));
  $("edge-row").hidden = !!background;
  $("stage").style.background = background ?? "";
  $("stage").toggleAttribute("data-clear", !background);
  $("stage").toggleAttribute("data-dark", !background && edge !== "#ffffff");
  $("made").hidden = true;
  $<HTMLButtonElement>("make").disabled = !shape;
  $("make").textContent = "Download GIF";
  say(`${SIZES[size].size} × ${SIZES[size].size} pixels, ${MOVES[move]!.length} second loop`);
  if (!shape) return;
  try { crop = frame(look()); } catch (error) { crop = undefined; $<HTMLButtonElement>("make").disabled = true; say((error as Error).message, true); }
}

async function load(svg: string, called: string) {
  const mine = ++loading, next = borrow(svg, "#16181d");
  let loaded: Shape;
  try { loaded = await next.shape; } catch (error) { next.free(); throw error; }
  if (mine !== loading) return next.free();
  free(); ({ free } = next); shape = loaded; name = called;
  document.querySelectorAll("#samples button").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("aria-label") === called)));
  change();
}

async function make() {
  const mine = ++job, { size: px, fps, ...rest } = SIZES[size], button = $<HTMLButtonElement>("make"), limit = "limit" in rest ? rest.limit : undefined;
  button.disabled = true;
  try {
    const bytes = await makeGif(look(), { size: px, fps, limit, stale: () => mine !== job, onProgress: (part) => { button.textContent = `Making ${Math.round(part * 100)}%`; } });
    if (!bytes || mine !== job) return;
    const file = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "logo"}-${move}.gif`;
    URL.revokeObjectURL(link);
    link = URL.createObjectURL(new Blob([bytes], { type: "image/gif" }));
    const a = Object.assign(document.createElement("a"), { href: link, download: file });
    a.click();
    $<HTMLImageElement>("result").src = link;
    $("made").hidden = false;
    $("snippet").textContent = `<a href="${REPO}"><img src="${file}" width="${Math.min(px, 160)}" alt="${name.replace(/[&"<>]/g, "")}"></a>`;
    say(`${file} saved, ${Math.round(bytes.length / 1024)} KB`);
  } catch (error) { say((error as Error).message, true); }
  if (mine === job) { button.disabled = false; button.textContent = "Download GIF"; }
}

$("make").onclick = make;
$("copy").onclick = async () => { await navigator.clipboard.writeText($("snippet").textContent!); $("copy").textContent = "Copied"; setTimeout(() => { $("copy").textContent = "Copy README line"; }, 1500); };
takeLogo($("open"), $("stage"), (own) => load(own.svg, own.name), (message) => say(message, true));

for (const { name: called, svg } of Object.values(BRANDS)) { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", called); b.innerHTML = svg; b.onclick = () => { forget(); void load(svg, called); }; $("samples").append(b); }
const kept = recall() ?? BRANDS.stream;
void load(kept.svg, kept.name);

(function play(time: number) {
  requestAnimationFrame(play);
  if (!shape || !crop) return;
  const px = Math.round(view.clientWidth * Math.min(2, devicePixelRatio));
  if (view.width !== px) view.width = view.height = px;
  const { length } = MOVES[move]!;
  try { paint(g, look(), crop, calm.matches ? 0.25 : (time / 1000 / length) % 1); } catch { /* the 3D view is being restored; try the next frame */ }
})(performance.now());
