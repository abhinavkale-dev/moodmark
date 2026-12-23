import { FINISHES, moodmark, type Finish, type Moodmark, type State } from "moodmark";
import { MISO } from "./characters";
import { openMic } from "./mic";
import { recall, takeLogo } from "./own";

const $ = <E extends HTMLElement>(q: string) => document.querySelector<E>(q)!;
// Everything about the character is after the # in the link, so it never reaches a server.
const link = new URLSearchParams(location.hash.slice(1)), kept = recall() ?? MISO;
let svg = link.get("svg") ?? kept.svg, name = link.get("name") ?? kept.name, finish = (link.get("finish") ?? "ceramic") as Finish, mark: Moodmark | undefined, loud = 0, heard = 0, mood: State | undefined, shown: State = "idle", mic: Awaited<ReturnType<typeof openMic>> | undefined;
const say = (text: string) => ($("#say").textContent = text);

document.body.toggleAttribute("data-obs", "obsstudio" in window);
async function wear() {
  mark?.destroy();
  mark = moodmark($<HTMLCanvasElement>("#me"), svg, { label: name, finish, state: shown, follow: false, level: () => loud });
  link.set("svg", svg); link.set("name", name); link.set("finish", finish);
  history.replaceState(null, "", `#${link}`);
  document.querySelectorAll("#finishes button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent!.toLowerCase() === finish)));
  await mark.ready;
}
for (const one of FINISHES) $("#finishes").append(Object.assign(document.createElement("button"), { type: "button", textContent: one[0]!.toUpperCase() + one.slice(1), onclick: () => { finish = one; void wear(); } }));

async function start() {
  try { mic = await openMic(); $("#start").hidden = true; say("Talk, and it talks."); } catch { say("Allow the microphone in your browser, then try again."); }
}
$("#start").onclick = start;
$("#copy").onclick = async () => { try { await navigator.clipboard.writeText(location.href); say("Copied. Paste it into an OBS browser source."); } catch { say("Copy the address of this page into an OBS browser source."); } };
const MOODS: Record<string, State> = { 1: "done", 2: "worried", 3: "error" };
addEventListener("keydown", ({ key }) => { if (MOODS[key]) { mood = mood === MOODS[key] ? undefined : MOODS[key]; if (mood === "done") setTimeout(() => { if (mood === "done") mood = undefined; }, 2600); } });

// Falls slower than it rises, so short gaps between words don't close the mouth.
setInterval(() => {
  const now = mic?.level() ?? 0;
  loud = Math.max(now, loud * 0.8);
  if (now > 0.06) heard = performance.now();
  const next: State = mood ?? (heard && performance.now() - heard < 350 ? "talking" : "idle");
  if (next !== shown) mark?.set((shown = next));
}, 33);

takeLogo($("#give"), document.body, async (own) => { const before = { svg, name }; ({ svg, name } = own); try { await wear(); } catch (error) { ({ svg, name } = before); await wear(); throw error; } }, say);
wear().catch((error: Error) => say(error.message.replace("moodmark: ", "")));
if (document.body.hasAttribute("data-obs")) void start();
