import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { FINISHES, STATES, type Finish } from "moodmark";
import { ICONS, type IconName } from "moodmark/icons";
import type { World } from "moodmark/worlds";
import { Icon } from "moodmark/icons/react";
import { Moodmark, type MoodmarkProps, type State } from "moodmark/react";
import { tabIcon } from "moodmark/tab";
import { ActionButton } from "../components/action-button";
import { AssistantMessage, type ReplyStatus } from "../components/assistant-message";
import { SystemMap, type SystemMapProps } from "../components/system-map";
import { UploadBox } from "../components/upload-box";
import { BRANDS } from "./brands";
import { BROWSER, DATABASE, FERN, ICONS as DRAWN, SERVER } from "./characters";
import { colorsFor, forget, recall, takeLogo, type Own } from "./own";
import { roll } from "./roll";
import { useScript } from "./script";

const $ = <E extends HTMLElement>(q: string) => document.querySelector<E>(q)!;
const pause = (ms: number) => new Promise<void>((next) => setTimeout(next, ms));
const title = (word: string) => word[0]!.toUpperCase() + word.slice(1);
const fluid = { width: undefined, height: undefined };

async function copy(button: HTMLButtonElement, text: string, from: HTMLElement) {
  try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { getSelection()!.selectAllChildren(from); button.textContent = "Select it"; }
  setTimeout(() => (button.textContent = "Copy"), 1600);
}
/** Code for whatever was pressed last. The part between ‹ and › is what changed. */
function Code({ children }: { children: string }) {
  const pre = useRef<HTMLPreElement>(null), [before, live, after] = children.split(/[‹›]/);
  return <div className="code"><pre ref={pre} tabIndex={0} aria-label="Code for what you pressed">{before}{live && <mark>{live}</mark>}{after}</pre>{/^<(?!Icon|Moodmark)/.test(children) && <a href="./components.html">Get the file</a>}<button type="button" onClick={(e) => copy(e.currentTarget, pre.current!.textContent!, pre.current!)}>Copy</button></div>;
}
function Options<T extends string>({ label, list, value, onPick }: { label: string; list: readonly T[]; value?: T; onPick: (item: T) => void }) {
  return <div className="opts" role="group" aria-label={label}>{list.map((item) => <button key={item} type="button" aria-pressed={item === value} onClick={() => onPick(item)}>{title(item)}</button>)}</div>;
}
/** A logo as wide as its stylesheet says. */
const Mark = (props: MoodmarkProps) => <Moodmark {...props} style={fluid} />;

type Shown = "bag" | "card" | "check" | "truck";
const PRICE = 24, SHOWN: Shown[] = ["bag", "card", "check", "truck"], plants = (n: number) => `${n} ${n === 1 ? "plant" : "plants"}`;
function Shop() {
  const [items, setItems] = useState(0), [shown, setShown] = useState<Shown>("bag"), [plays, setPlays] = useState<Partial<Record<IconName, number>>>({}), [liked, setLiked] = useState(false), [ring, setRing] = useState(false), [code, setCode] = useState('<Icon name="bag" play={‹items›} />'), [landed, setLanded] = useState(0), run = useScript();
  const play = (name: IconName, when: string) => { setPlays((all) => ({ ...all, [name]: (all[name] ?? 0) + 1 })); setCode(`<Icon name="${name}" play={‹${when}›} />`); };
  // The number changes when the plant lands in the bag, not when you press.
  useEffect(() => { const timer = setTimeout(() => setLanded(items), items > landed ? 420 : 0); return () => clearTimeout(timer); }, [items]);
  const pay = () => run(async (wait) => { setShown("card"); play("card", "payment"); await wait(1500); setShown("check"); play("check", "paid"); });
  const total = `£${items * PRICE}`;
  const [line, note] = shown === "card" ? ["Paying", `${total} for ${plants(items)}`] : shown === "check" ? [`Paid ${total}`, "Your order is ready to go"] : shown === "truck" ? ["On its way", "Arrives on Tuesday"] : ["Monstera, £24", items ? `${plants(items)} in your bag` : "Your bag is empty"];
  return <>
    <div className="shop"><div className="scene">
      {SHOWN.map((name) => <Icon key={name} name={name} className={name === shown ? "on" : undefined} play={plays[name]} hover={false} style={fluid} />)}
      <span className="count" data-on={(shown === "bag" && landed > 0) || undefined} aria-hidden>{landed || 1}</span>
      <div className="extras">
        <button type="button" aria-pressed={liked} onClick={() => { setLiked(!liked); play("heart", "liked"); }}><Icon name="heart" size={62} play={plays.heart} hover={false} color={liked ? undefined : "#9fb2cc"} />{liked ? "Saved" : "Save"}</button>
        <button type="button" aria-pressed={ring} onClick={() => { setRing(!ring); play("bell", "alerts"); }}><Icon name="bell" size={62} play={plays.bell} hover={false} color={ring ? undefined : "#9fb2cc"} />{ring ? "Alerts on" : "Alerts"}</button>
        <button type="button" disabled={shown !== "bag" || !items} onClick={() => { setItems(0); play("bin", "removed"); }}><Icon name="bin" size={62} play={plays.bin} hover={false} />Empty</button>
      </div></div>
      <div className="till"><div role="status"><strong>{line}</strong><span>{note}</span></div><div className="acts">
        {(shown === "bag" || shown === "card") && <><button type="button" className="btn pale" disabled={shown === "card"} onClick={() => { setItems(items + 1); play("bag", "items"); }}>Add to bag</button><button type="button" className="btn" disabled={!items || shown === "card"} onClick={pay}>{items ? `Pay ${total}` : "Pay"}</button></>}
        {shown === "check" && <button type="button" className="btn" onClick={() => { setShown("truck"); play("truck", "shipped"); }}>Send it out</button>}
        {shown === "truck" && <button type="button" className="btn" onClick={() => { setItems(0); setLanded(0); setShown("bag"); setCode('<Icon name="bag" play={‹items›} />'); }}>Shop again</button>}
      </div></div></div>
    <Code>{code}</Code>
  </>;
}
function Grid() {
  const [plays, setPlays] = useState<Partial<Record<IconName, number>>>({});
  return ICONS.map((name) => <button key={name} type="button" aria-label={`Play ${name}`} onClick={() => setPlays((all) => ({ ...all, [name]: (all[name] ?? 0) + 1 }))}><Icon name={name} play={plays[name]} style={fluid} /></button>);
}

function Apps() {
  const [left, setLeft] = useState(20), [days, setDays] = useState(29), [won, setWon] = useState(false), offline = useRef<HTMLInputElement>(null), [code, setCode] = useState(""), run = useScript();
  const mood: State = won ? "done" : left === 0 ? "error" : left <= 8 ? "worried" : "idle", streak = (state: State, hours: number) => `<Moodmark svg="/flame.svg" state="‹${state}›"${state === "worried" ? ` level={${(1 - hours / 9).toFixed(2)}}` : ""} />`;
  const learn = () => run(async (wait) => { setWon(true); setDays(left ? days + 1 : 1); setCode(streak("done", 0)); await wait(3000); setWon(false); setLeft(24); });
  const work = async (ms: number, tick?: (amount: number) => void, signal?: AbortSignal) => { for (let i = 1; i <= 20 && !signal?.aborted; i++) { await pause(ms / 20); if (offline.current!.checked && i === 12) throw new Error("offline"); tick?.(i / 20); } };
  return <>
    <div className="pair apps">
      <div className="panel streak"><h3>Streaks that worry</h3><p>The less time is left, the more it shivers. Drag the slider.</p>
        <Mark svg={DRAWN.flame} label="Streak" finish="ceramic" className="big" state={mood} level={1 - left / 9} />
        <div className="foot"><output role="status">{won ? `${days} days. See you tomorrow` : left ? `${days} days, ${left} ${left === 1 ? "hour" : "hours"} left` : "Your streak is gone"}</output>
          <label>Hours left today<input type="range" min={0} max={24} value={left} onChange={(e) => { const hours = e.target.valueAsNumber; run(async () => {}); setWon(false); setLeft(hours); setCode(streak(hours === 0 ? "error" : hours <= 8 ? "worried" : "idle", hours)); }} /></label>
          <button type="button" className="btn" disabled={won} onClick={learn}>Do today’s lesson</button></div></div>
      <div className="panel"><h3>Uploads you can watch</h3><UploadBox logo={DRAWN.rocket} label="Upload" onUpload={(_, { progress, signal }) => { setCode('<UploadBox logo="/rocket.svg" label="Upload" onUpload={‹upload›} />'); return work(2400, progress, signal); }} /></div>
      <div className="panel save"><h3>Buttons that finish the job</h3><ActionButton logo={BRANDS.plant.svg} label="Potted" working="Publishing" done="Published" onAction={() => { setCode('<ActionButton logo="/logo.svg" label="Potted" onAction={‹publish›}>\n  Publish\n</ActionButton>'); return work(2000); }}>Publish</ActionButton>
        <label className="fail"><input ref={offline} type="checkbox" />Pretend the internet is down</label></div>
    </div>
    <Code>{code || streak("idle", 20)}</Code>
  </>;
}

type Logo = Own & { bg: string; ink: string };
const LOGOS: Logo[] = [{ ...FERN, bg: "#cdeeb4", ink: "#143d27" }, { ...BRANDS.tape, bg: "#ffc79f", ink: "#2a1206" }, { ...BRANDS.stream, bg: "#17505c", ink: "#fff" }, { ...BRANDS.plant, bg: "#ffd3c0", ink: "#123c25" }, { ...BRANDS.vet, bg: "#1c3f9e", ink: "#fff" }, { ...BRANDS.books, bg: "#cfe3ff", ink: "#0c1f5c" }, { ...BRANDS.cafe, bg: "#ffe27a", ink: "#4a1f00" }];
const picture = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
function Living({ logo }: { logo: Logo }) {
  const [state, setState] = useState<State>("idle"), [finish, setFinish] = useState<Finish>("plastic");
  return <>
    <div className="panel"><div id="stage"><Mark svg={logo.svg} label={logo.name} state={state} finish={finish} /></div>
      <div className="dress"><div><b>Logo</b><div className="opts logos" role="group" aria-label="Logo">{LOGOS.map((one) => <button key={one.name} type="button" aria-label={one.name} aria-pressed={one.name === logo.name} onClick={() => { forget(); $("#say").textContent = ""; void wear(one); }}><img src={picture(one.svg)} alt="" width={36} height={36} /></button>)}</div></div>
        <div><b>What’s happening</b><Options label="State" list={STATES} value={state} onPick={setState} /></div><div><b>Made of</b><Options label="Finish" list={FINISHES} value={finish} onPick={setFinish} /></div>
        <div><button type="button" id="give" className="btn">Try it with your logo</button><p id="say" role="status" /></div></div></div>
    <Code>{`<Moodmark svg="/logo.svg" state="‹${state}›"${finish === "plastic" ? "" : ` finish="${finish}"`} />`}</Code>
  </>;
}

const speech = (t: number) => Math.max(0, Math.sin(t * 9.1) * Math.sin(t * 3.7 + 1) * 0.6 + 0.4);
const SAYS: Partial<Record<State, string>> = { idle: "Hi. What’s up?", listening: "I’m listening", thinking: "Hmm, let me see", talking: "It’s sunny until six" };
const FLIGHT = "Three flights go tomorrow. The cheapest leaves at 9:40 and costs £86.", BOOKED = "Done. You’re on the 9:40, seat 14A.";
interface Reply { ask: string; status: ReplyStatus; note?: string; text?: string }
function Ai({ logo }: { logo: Logo }) {
  const [voice, setVoice] = useState<State>("idle"), [reply, setReply] = useState<Reply>(), [code, setCode] = useState<string>(), speak = useScript(), chat = useScript(), loud = () => speech(performance.now() / 1000), busy = !!reply && !["done", "error", "asking"].includes(reply.status);
  const say = (next: Reply) => { setReply(next); setCode(`<AssistantMessage logo="/logo.svg" label="${/["<{]/.test(logo.name) ? "Logo" : logo.name}" status="‹${next.status}›"${next.note ? ` note="${next.note}"` : ""} />`); };
  const write = async (wait: (ms: number) => Promise<void>, ask: string, text: string) => { const words = text.split(" "); for (let i = 1; i <= words.length; i++) { say({ ask, status: "writing", text: words.slice(0, i).join(" ") }); await wait(85); } say({ ask, status: "done", text }); };
  const find = (ask: string) => chat(async (wait) => { say({ ask, status: "thinking", note: "Thinking" }); await wait(1300); say({ ask, status: "working", note: "Searching flights" }); await wait(2000); await write(wait, ask, FLIGHT); });
  const book = (ask: string) => chat(async (wait) => { say({ ask, status: "thinking", note: "Thinking" }); await wait(1200); say({ ask, status: "asking", note: "Needs your OK" }); });
  const yes = (ask: string) => chat(async (wait) => { say({ ask, status: "working", note: "Booking your seat" }); await wait(1900); await write(wait, ask, BOOKED); });
  const fail = (ask: string) => chat(async (wait) => { say({ ask, status: "thinking", note: "Thinking" }); await wait(1500); say({ ask, status: "error", note: "Something went wrong" }); });
  const mood = (state: State) => { setVoice(state); setCode(`<Moodmark svg="/logo.svg" state="‹${state}›"${state === "idle" || state === "thinking" ? "" : " level={volume}"} />`); };
  const talk = () => speak(async (wait) => { mood("listening"); await wait(2200); mood("thinking"); await wait(1700); mood("talking"); await wait(3000); mood("idle"); });
  return <>
    <div className="pair ai">
      <div className="panel voice"><h3>A face for a voice agent</h3><Mark svg={logo.svg} label={logo.name} finish="ceramic" state={voice} level={voice === "listening" || voice === "talking" ? loud : undefined} /><output role="status">{SAYS[voice]}</output><button type="button" className="btn light" disabled={voice !== "idle"} onClick={talk}>Ask about the weather</button><a className="go" href="./uses.html#voice">Try it with your microphone</a></div>
      <div className="panel chat"><h3>A chat that thinks out loud</h3><div className="log">{reply ? <><p className="ask">{reply.ask}</p><AssistantMessage logo={logo.svg} label={logo.name} status={reply.status} note={reply.note} level={reply.status === "writing" ? loud : undefined} onRetry={() => find(reply.ask)}>{reply.text && <p>{reply.text}</p>}{reply.status === "asking" && <><p>Book the 9:40 for £86 with your saved card?</p><div className="side"><button type="button" className="mm-button mm-primary" onClick={() => yes(reply.ask)}>Book it</button><button type="button" className="mm-button" onClick={() => chat(async (wait) => write(wait, reply.ask, "No problem. I haven’t booked anything."))}>Don’t book</button></div></>}</AssistantMessage></> : <div className="hello"><Mark svg={logo.svg} label={logo.name} />Where to next?</div>}</div>
        <div className="asks">{([["Find me a flight to Lisbon", find], ["Book the 9:40 one", book], ["Make it fail", fail]] as const).map(([ask, go]) => <button key={ask} type="button" className="btn pale" disabled={busy} onClick={() => go(ask)}>{ask}</button>)}</div></div>
    </div>
    <Code>{code ?? '<Moodmark svg="/logo.svg" state="‹idle›" />'}</Code>
  </>;
}

const DOING: Partial<Record<State, string>> = { idle: "Resting", working: "Editing files", worried: "Needs your OK", done: "Finished" };
const BUILD = { passing: "done", failing: "error", running: "working" } as const, SYSTEM = [BROWSER, SERVER, DATABASE].map((part) => ({ id: part.id, name: part.name, logo: part.svg }));
function Dev({ logo }: { logo: Logo }) {
  const [agents, setAgents] = useState<State[]>(["worried", "working", "done"]), [build, setBuild] = useState<keyof typeof BUILD>("passing"), [job, setJob] = useState<State>("idle"), [broken, setBroken] = useState(false), [map, setMap] = useState<{ states: State[]; notes: string[]; travel?: SystemMapProps["travel"] }>({ states: ["idle", "idle", "idle"], notes: ["Ready", "Ready", "Ready"] }), agent = useScript(), trip = useScript(), tab = useRef<ReturnType<typeof tabIcon> | undefined>(undefined);
  const put = (at: number, state: State) => setAgents((all) => all.map((old, i) => (i === at ? state : old)));
  useEffect(() => () => { tab.current?.destroy(); tab.current = undefined; setJob("idle"); }, [logo.svg]);
  const start = async () => { const mine = (tab.current ??= tabIcon(logo.svg)); setJob("working"); mine.set("working"); await pause(7000); if (tab.current === mine) { mine.set("done"); setJob("done"); } };
  const visit = (down: boolean) => trip(async (wait) => {
    const go = (from: string, to: string, states: State[], notes: string[], failed = false) => setMap({ states, notes, travel: { from, to, failed } });
    go("browser", "server", ["listening", "idle", "idle"], ["Asking", "Ready", "Ready"]); await wait(1200);
    go("server", "database", ["idle", "thinking", "idle"], ["Waiting", "Looking it up", down ? "Asleep" : "Ready"]); await wait(1200);
    go("database", "server", ["idle", "idle", down ? "error" : "working"], ["Waiting", "Waiting", down ? "Not answering" : "Found it"], down); await wait(1500);
    go("server", "browser", down ? ["idle", "worried", "error"] : ["idle", "done", "idle"], down ? ["Waiting", "No data", "Not answering"] : ["Waiting", "Sending", "Ready"], down); await wait(1200);
    setMap({ states: down ? ["error", "worried", "error"] : ["done", "idle", "idle"], notes: down ? ["Can’t open", "No data", "Not answering"] : ["Page is open", "Ready", "Ready"] });
  });
  return <div className="rows">
    <div className="row"><div><h3>A buddy for coding agents</h3><p>One for each Claude Code session. It worries when it needs you.</p><div className="side"><button type="button" className="btn" disabled={agents[0] === "working"} onClick={() => agent(async (wait) => { if (agents[0] !== "worried") { setAgents(["worried", "working", "done"]); return; } put(0, "working"); await wait(2000); put(0, "done"); })}>{agents[0] === "done" ? "Start again" : "Say yes to checkout"}</button><a className="go" href="https://github.com/abhinavkale-dev/moodmark#more-than-a-logo">Set it up</a></div></div>
      <ul className="agents">{["checkout", "docs", "mobile"].map((name, i) => <li key={name}><Mark svg={logo.svg} label={name} state={agents[i]} /><strong>{name}</strong><span role="status">{DOING[agents[i]!]}</span></li>)}</ul></div>
    <div className="row"><div><h3>A README that shows your build</h3><p>A tick when it passes, a slump when it fails. One GitHub Action keeps it fresh.</p><Options label="Build" list={["passing", "failing", "running"] as const} value={build} onPick={setBuild} /></div>
      <div><div className="readme"><Mark svg={logo.svg} label="Build" state={BUILD[build]} /><div><b>{logo.name}</b><span role="status">The build is {build}</span></div></div><a className="go" href="https://github.com/abhinavkale-dev/moodmark#build-status-in-your-readme">Add it to your repo</a></div></div>
    <div className="row"><div><h3>Progress in the browser tab</h3><p>Start a job, go to another tab, and come back when you see the tick.</p><code className="rowcode">useTabIcon("/logo.svg", state)</code></div>
      <div className="tabjob"><Mark svg={logo.svg} label="Job" state={job} /><strong role="status">{job === "working" ? "Working. Look at this page’s tab" : job === "done" ? "Finished. The tab says so too" : "Nothing running"}</strong><button type="button" className="btn" disabled={job === "working"} onClick={start}>Run a job</button></div></div>
    <div className="row"><div><h3>Explain how something works</h3><p>Or show if it’s up. Each part tells you how it feels.</p><div className="side"><button type="button" className="btn" onClick={() => visit(broken)}>Open the page</button><label className="fail"><input type="checkbox" checked={broken} onChange={(e) => setBroken(e.target.checked)} />Unplug the database</label></div></div>
      <SystemMap parts={SYSTEM.map((part, i) => ({ ...part, state: map.states[i], note: map.notes[i] }))} travel={map.travel} /></div>
  </div>;
}

const WORLDS = { island: { what: "Savings goal", start: 35, shows: "A treasure island. The sea is lower the more you save" }, desert: { what: "Launch progress", start: 60, shows: "A rocket in a red desert, higher the closer you are to launch" }, cabin: { what: "Work done today", start: 70, shows: "A cabin in the snow with more lights on the more you finish" } }, PLACES = Object.keys(WORLDS) as (keyof typeof WORLDS)[];
const LIVE = "./live.js", MOVES = !matchMedia("(prefers-reduced-motion: reduce)").matches, PHONE = matchMedia("(pointer: coarse)").matches;
/** Phones and small computers show pictures until someone asks for the live world. */
const LIGHT = PHONE || navigator.hardwareConcurrency <= 4 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
/** Without a graphics chip a live world would freeze the page. */
const draws = () => { const g = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }); g?.getExtension("WEBGL_lose_context")?.loseContext(); return !!g; };
/** Waits until nobody has scrolled for a moment, because building a world takes the computer's full attention. */
const settled = () => new Promise<void>((go) => { const done = () => { removeEventListener("scroll", again); go(); }, again = () => { clearTimeout(wait); wait = setTimeout(done, 250); }; let wait = setTimeout(done, 250); addEventListener("scroll", again, { passive: true }); });
/** Set while the steamroller is out. The world is a picture then, so the two never share the graphics chip. */
let park = (_: boolean) => {};
/** A ready-made picture first, one for every 5%. The real world takes its place when it's built, which phones do only when asked. */
function Worlds() {
  const [id, setId] = useState(PLACES[0]!), [value, setValue] = useState(WORLDS[id].start), [near, setNear] = useState(false), [still, setStill] = useState(!MOVES), [on, setOn] = useState(false), [asked, setAsked] = useState(!LIGHT), [parked, setParked] = useState(false), box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), live = useRef<World>(undefined), now = useRef(value), kept = useRef<HTMLImageElement[]>([]), { what, shows } = WORLDS[id]; now.current = value;
  useEffect(() => { const seen = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { setNear(true); seen.disconnect(); } }, { rootMargin: "400px" }); seen.observe(box.current!); return () => seen.disconnect(); }, []);
  useEffect(() => { if (near && (still || !asked)) kept.current = Array.from({ length: 21 }, (_, i) => Object.assign(new Image(), { src: `./frames/${id}-${i * 5}.webp` })); }, [near, still, asked, id]);
  useEffect(() => {
    if (!near || still || !asked || parked) return; if (!draws()) { setStill(true); return; } let left = false, world: World | undefined;
    const build = async () => { const make = ((await import(LIVE)) as typeof import("./places/live"))[id]; await settled(); if (left) return; world = await make(canvas.current!, { value: now.current / 100, saved: `./light/${id}.light` }); if (left) return world.destroy(); live.current = world; world.set(now.current / 100); setOn(true); };
    build().catch((e) => { console.warn("The little world stays a picture:", e); if (!left) setStill(true); });
    return () => { left = true; live.current = undefined; setOn(false); world?.destroy(); };
  }, [near, still, asked, parked, id]);
  useEffect(() => { park = setParked; }, []);
  useEffect(() => live.current?.set(value / 100), [value]);
  return <div ref={box} className="panel world"><div className="view"><img src={`./frames/${id}-${Math.round(value / 5) * 5}.webp`} loading="lazy" width={1200} height={720} alt={shows} /><canvas ref={canvas} data-on={on || undefined} aria-hidden />{LIGHT && !still && !on && <button className="btn" disabled={asked} onClick={() => setAsked(true)}>{asked ? "Waking up…" : "Make it move"}</button>}</div>
    <div className="foot"><Options label="World" list={PLACES} value={id} onPick={(next) => { setId(next); setValue(WORLDS[next].start); }} />
      <label><span>{what}<output>{value}%</output></span><input type="range" min={0} max={100} step={on ? 1 : 5} value={value} aria-label={what} onChange={(e) => setValue(e.target.valueAsNumber)} /></label></div></div>;
}

const roots = new Map<string, ReturnType<typeof createRoot>>(), put = (q: string, what: ReactNode) => { if (!roots.has(q)) roots.set(q, createRoot($(q))); roots.get(q)!.render(what); };
/** Dresses the logo section and everything under it. */
async function wear(logo: Logo) {
  const { style } = document.documentElement; style.setProperty("--own-bg", logo.bg); style.setProperty("--own-ink", logo.ink); document.documentElement.toggleAttribute("data-light", logo.ink === "#fff");
  put("#logo-demo", <Living logo={logo} />); put("#ai-demo", <Ai logo={logo} />); put("#dev-demo", <Dev logo={logo} />);
}
put("#shop", <Shop />); put("#grid", <Grid />); put("#apps-demo", <Apps />); put("#worlds-demo", <Worlds />); void wear(LOGOS[0]!);

let attempt = 0;
const own = async (mine: Own) => { const now = ++attempt, colors = await colorsFor(mine.svg); if (now === attempt) await wear({ ...mine, ...colors }); };
const kept = recall(); if (kept) void own(kept);
requestAnimationFrame(function ready() { const give = document.querySelector<HTMLElement>("#give"); if (!give) { requestAnimationFrame(ready); return; } takeLogo(give, document.body, async (mine) => { await own(mine); $("#say").textContent = "That’s yours. It’s in every demo below too."; }, (message) => ($("#say").textContent = message)); });

document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((button) => { const from = button.previousElementSibling as HTMLElement; button.onclick = () => copy(button, button.dataset.copy || from.textContent!, from); });
// Clips play only while they're on screen, and stay still when motion is unwelcome.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { const seen = new IntersectionObserver((all) => all.forEach(({ target, isIntersecting }) => { const clip = target as HTMLVideoElement; if (isIntersecting) void clip.play().catch(() => {}); else clip.pause(); }), { threshold: 0.4 }); document.querySelectorAll("#clips video").forEach((clip) => seen.observe(clip)); }
const drive = $<HTMLButtonElement>("#roll");
drive.onclick = () => { drive.disabled = true; flushSync(() => park(true)); const free = () => { drive.disabled = false; park(false); }; roll({ onEnd: free }).catch((error: Error) => { free(); $("#rollsay").textContent = error.message; }); };
