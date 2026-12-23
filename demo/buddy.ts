import { moodmark, type Moodmark, type State } from "moodmark";
import { tabIcon } from "moodmark/tab";
import { FERN } from "./characters";

type Agent = { id: string; name: string; state: State; note: string };
const own = document.querySelector("#character")!.textContent!, SVG = own ? (JSON.parse(own) as string) : FERN.svg;
const list = document.querySelector("#agents")!, hint = document.querySelector<HTMLElement>("#hint")!, rows = new Map<string, { row: HTMLLIElement; note: Element; mark: Moodmark; state: State }>();
const URGENT: State[] = ["worried", "error", "working", "thinking", "done", "idle"];
const tab = tabIcon(SVG);
tab.ready.catch(console.error);

function show(agents: Agent[]) {
  hint.hidden = agents.length > 0;
  for (const [id, { row, mark }] of rows) if (!agents.some((agent) => agent.id === id)) { mark.destroy(); row.remove(); rows.delete(id); }
  for (const { id, name, state, note } of agents) {
    let mine = rows.get(id);
    if (!mine) {
      const row = document.createElement("li"), canvas = document.createElement("canvas"), title = Object.assign(document.createElement("strong"), { textContent: name }), text = Object.assign(document.createElement("span"), { role: "status" }), words = document.createElement("div");
      words.append(title, text); row.append(canvas, words); list.append(row);
      const mark = moodmark(canvas, SVG, { label: name, state });
      mark.ready.catch(console.error);
      rows.set(id, (mine = { row, note: text, mark, state }));
    }
    if (mine.state !== state) mine.mark.set((mine.state = state));
    mine.note.textContent = note; mine.row.dataset.mood = state;
  }
  const top = URGENT.find((state) => agents.some((agent) => agent.state === state)) ?? "idle", first = agents.find((agent) => agent.state === top);
  tab.set(top);
  document.title = first && top !== "idle" ? `${first.note}: ${first.name}` : "Agent buddy";
}

const events = new EventSource("/events");
events.onmessage = ({ data }) => { document.body.removeAttribute("data-lost"); show(JSON.parse(data) as Agent[]); };
events.onerror = () => document.body.setAttribute("data-lost", "");
