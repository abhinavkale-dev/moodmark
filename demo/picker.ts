import "./picker.css";
import { plain } from "./own";
import { glyph, letters, LIBRARY, readThing, shape, type Thing } from "./things";

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => { const made = Object.assign(document.createElement(tag), props) as HTMLElementTagNameMap[K]; made.append(...children); return made; };
export const picture = (svg: string) => el("img", { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, alt: "" });
/** Letters are shaped from the page's font, so wait for this before making any. */
export const fontsReady = Promise.all(["800 40px Inter", "700 40px Inter"].map((font) => document.fonts.load(font)));
/** One emoji or letter, drawn by the visitor's own system. */
export const emoji = (text: string): Thing => { const first = letters(text.trim())[0]; if (!first) throw new Error("Type an emoji or a letter first."); return { name: first, svg: glyph(first, "#16181d")!.svg }; };

const NOTE = "Pictures stay on your computer.";
let chosen: (thing: Thing) => void = () => {}, turn = 0;
const heading = el("h2"), shelf = el("div", { className: "shelf" }), input = el("input", { maxLength: 12, autocomplete: "off" }), own = el("form", {}, el("label", {}, "Or type an emoji or a letter", input), el("button", { textContent: "Use it" }));
const file = el("input", { type: "file", accept: "image/*,.svg", hidden: true, id: "file" }), upload = el("button", { type: "button", textContent: "Upload a picture or SVG", onclick: () => file.click() }), hint = el("p", { role: "status" });
const dialog = el("dialog", { id: "picker" }, heading, shelf, own, el("div", { className: "more" }, upload, el("button", { type: "button", textContent: "Cancel", onclick: () => dialog.close() })), hint, file);
const say = (text: string, bad = false) => { hint.textContent = text; hint.toggleAttribute("data-bad", bad); };
async function choose(find: () => Thing | Promise<Thing>) {
  const mine = ++turn;
  say("Making it solid…");
  try { const found = await find(); await shape(found.svg); if (mine !== turn || !dialog.open) return; dialog.close(); chosen(found); } catch (error) { if (mine === turn) say(plain(error), true); }
}
shelf.append(...LIBRARY.map((item) => el("button", { type: "button", ariaLabel: item.name, onclick: () => void choose(() => item) }, picture(item.svg))));
own.onsubmit = (event) => { event.preventDefault(); void choose(() => emoji(input.value)); };
file.onchange = () => { const [first] = file.files ?? []; file.value = ""; if (first) void choose(() => readThing(first)); };
document.body.append(dialog);

/** Opens the window for picking a drawing, an emoji, a letter or a picture. */
export function pickThing(label: string, use: (thing: Thing) => void) { chosen = use; turn++; heading.textContent = label; dialog.setAttribute("aria-label", label); input.value = ""; say(NOTE); dialog.showModal(); }
