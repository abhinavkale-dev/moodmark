import { ICONS, icon, type Icon, type IconName } from "moodmark/icons";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, el = <K extends keyof HTMLElementTagNameMap>(tag: K, more: object = {}, ...inside: (Node | string)[]) => { const e = document.createElement(tag); Object.assign(e, more); e.append(...inside); return e; };
/** The name people see, then other words they might search for. */
const WORDS: Record<IconName, [name: string, more: string]> = {
  bell: ["Bell", "notification alert ring"], bag: ["Bag", "shop shopping buy store"], heart: ["Heart", "like love favorite"], lock: ["Lock", "private password security login"], house: ["House", "home"], camera: ["Camera", "photo picture"], rocket: ["Rocket", "launch ship startup fast"], calendar: ["Calendar", "date event schedule"], mail: ["Mail", "email letter inbox contact"], bin: ["Bin", "trash delete remove"], search: ["Search", "find magnifier"], settings: ["Settings", "gear options preferences"],
  check: ["Check", "success done tick yes complete"], warning: ["Warning", "error alert danger problem"], star: ["Star", "favorite rating review"], chat: ["Chat", "message comment talk support"], phone: ["Phone", "mobile app call"], pin: ["Pin", "map location place address"], clock: ["Clock", "time alarm reminder"], gift: ["Gift", "present reward bonus birthday"], cart: ["Cart", "shop shopping checkout buy"], card: ["Card", "payment credit pay billing"], coin: ["Coin", "money points credits price"], trophy: ["Trophy", "win award prize"], crown: ["Crown", "premium pro king vip"], shield: ["Shield", "security safe protect"], key: ["Key", "password access login api"], user: ["User", "profile account person avatar"], eye: ["Eye", "view show see watch"], folder: ["Folder", "files project"],
  file: ["File", "document page text"], play: ["Play", "video start watch"], music: ["Music", "song audio sound note"], mic: ["Mic", "microphone voice record podcast"], bolt: ["Bolt", "fast lightning energy power"], sun: ["Sun", "light day weather theme"], moon: ["Moon", "dark night sleep theme"], cloud: ["Cloud", "upload storage weather backup"], download: ["Download", "save install get"], fire: ["Fire", "hot streak trending popular"], coffee: ["Coffee", "break cup drink"], send: ["Send", "paper plane message share"], globe: ["Globe", "world web language website"], chart: ["Chart", "analytics stats growth graph"], bulb: ["Bulb", "idea tip light"], book: ["Book", "docs read learn guide"], robot: ["Robot", "ai bot assistant"], target: ["Target", "goal focus"], truck: ["Truck", "delivery shipping order"], box: ["Box", "package product delivery"],
};
const name = (icon: IconName) => WORDS[icon][0];
const press = (list: Iterable<Element>, on: Element) => { for (const b of list) b.setAttribute("aria-pressed", String(b === on)); };
let chosen: IconName = "bell", color: string | undefined, react = true;
const made = {} as Record<IconName, Icon>, tiles = {} as Record<IconName, HTMLButtonElement>;

function show() {
  $("name").textContent = name(chosen);
  $("code").textContent = react ? `import { Icon } from "moodmark/icons/react";\n\n<Icon name="${chosen}"${color ? ` color="${color}"` : ""} />` : `import { icon } from "moodmark/icons";\n\nconst ${chosen} = icon(canvas, "${chosen}"${color ? `, { color: "${color}" }` : ""});\n${chosen}.play();`;
  press(Object.values(tiles), tiles[chosen]);
}
for (const id of ICONS) {
  const canvas = el("canvas"), tile = (tiles[id] = el("button", { type: "button" }, canvas, name(id))); $("grid").append(tile); made[id] = icon(canvas, id);
  made[id].ready.catch((why: Error) => { $("name").textContent = why.message; });
  tile.addEventListener("click", () => { if (chosen === id || matchMedia("(hover:none)").matches) made[id].play(); chosen = id; show(); });
}
$<HTMLInputElement>("find").addEventListener("input", (e) => {
  const words = (e.target as HTMLInputElement).value.trim().toLowerCase().split(/\s+/); let left = 0;
  for (const id of ICONS) { const all = `${id} ${WORDS[id][1]}`.split(" "), fits = words.every((w) => all.some((a) => a.startsWith(w))); tiles[id].hidden = !fits; if (fits) left++; }
  $("none").hidden = left > 0; $("wanted").textContent = `“${(e.target as HTMLInputElement).value.trim()}”`;
});

const tint = (to: string | undefined, on: Element) => { color = to; press($("colors").children, on); for (const id of ICONS) made[id].color(to); show(); };
const swatch = (label: string, paint: string, to?: string) => { const b = el("button", { type: "button", ariaLabel: label, title: label }, el("i")); b.style.setProperty("--c", paint); b.addEventListener("click", () => tint(to, b)); $("colors").append(b); return b; };
const own = swatch("Original colors", "conic-gradient(#ffc019 0 25%,#ff3d68 0 50%,#3b7bff 0 75%,#22b573 0)"); own.setAttribute("aria-pressed", "true");
for (const [label, c] of [["Blue", "#3b7bff"], ["Orange", "#ff6a2b"], ["Green", "#22b573"], ["Purple", "#8b5cf6"], ["Pink", "#ff4fa0"], ["Graphite", "#3a4356"]] as const) swatch(label, c, c);
const input = el("input", { type: "color", value: "#00b8a9", ariaLabel: "Your own color" }), mine = el("label", { title: "Your own color" }, el("i"), input); mine.style.setProperty("--c", "conic-gradient(from 90deg,red,#ff0,#0f0,#0ff,#00f,#f0f,red)");
input.addEventListener("input", () => { mine.style.setProperty("--c", input.value); tint(input.value, mine); }); $("colors").append(mine);

const kinds = [...$("kind").children]; kinds.forEach((b, i) => b.addEventListener("click", () => { react = !i; press(kinds, b); show(); }));
const said = (button: HTMLElement, text: string, back: string) => { button.textContent = text; setTimeout(() => { button.textContent = back; }, 1400); };
$("copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("code").textContent!); said($("copy"), "Copied", "Copy code"); } catch { getSelection()!.selectAllChildren($("code")); said($("copy"), "Press ⌘C or Ctrl+C", "Copy code"); } });
$("save").addEventListener("click", async () => { const url = URL.createObjectURL(await made[chosen].picture()), a = el("a", { href: url, download: `${chosen}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); });

/** A small piece of a real app: an icon that plays when its number changes. */
function app(name: IconName, title: string, line: (n: number) => string, action: string) {
  const canvas = el("canvas"), note = el("span", { textContent: line(0) }), button = el("button", { type: "button", className: "act" }), section = el("section", {}, canvas, el("div", {}, el("strong", { textContent: title }), note), button); let n = 0;
  button.append(action); $("apps").append(section); const mark = icon(canvas, name, { hover: false });
  button.addEventListener("click", () => { note.textContent = line(++n); mark.play(); });
}
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
app("bell", "Notifications", (n) => (n ? many(n, "new message") : "Nothing new"), "Send one");
app("bag", "Your bag", (n) => (n ? many(n, "item") : "Empty"), "Add to bag");
app("lock", "Private notes", (n) => (n ? `Locked ${n === 1 ? "once" : `${n} times`}` : "Protected"), "Lock");
app("bin", "Recycle bin", (n) => (n ? many(n, "file") : "Empty"), "Delete file");
app("mail", "Inbox", (n) => (n ? many(n, "letter") : "All read"), "New letter");
app("rocket", "Version 2.0", (n) => (n ? `Shipped ${n === 1 ? "once" : `${n} times`}` : "Ready to ship"), "Ship it");
show();
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { const seen = new IntersectionObserver((all) => all.forEach(({ target, isIntersecting }) => { const clip = target as HTMLVideoElement; if (isIntersecting) void clip.play().catch(() => {}); else clip.pause(); }), { threshold: 0.4 }); document.querySelectorAll("#more video").forEach((clip) => seen.observe(clip)); }
