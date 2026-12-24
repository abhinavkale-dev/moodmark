import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Moodmark, useTabIcon, type State } from "moodmark/react";
import { ActionButton } from "../components/action-button";
import { AgentRun, type AgentStep } from "../components/agent-run";
import { AssistantMessage, type ReplyStatus } from "../components/assistant-message";
import { PromptBar } from "../components/prompt-bar";
import { SplashScreen } from "../components/splash-screen";
import { StatusToast } from "../components/status-toast";
import { SystemMap, type SystemMapProps } from "../components/system-map";
import { UploadBox } from "../components/upload-box";
import { VoiceButton } from "../components/voice-button";
import actionCode from "../components/action-button.tsx?raw";
import agentCode from "../components/agent-run.tsx?raw";
import messageCode from "../components/assistant-message.tsx?raw";
import promptCode from "../components/prompt-bar.tsx?raw";
import splashCode from "../components/splash-screen.tsx?raw";
import toastCode from "../components/status-toast.tsx?raw";
import mapCode from "../components/system-map.tsx?raw";
import uploadCode from "../components/upload-box.tsx?raw";
import voiceCode from "../components/voice-button.tsx?raw";
import styles from "../components/styles.css?raw";
import { BROWSER, DATABASE, SERVER } from "./characters";
import { LOGOS } from "./logos.js";

interface Brand { name: string; svg: string }
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

function Copy({ text, children }: { text: string; children: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { await navigator.clipboard.writeText(text); setCopied(true); await wait(1500); setCopied(false); };
  return <button type="button" className="copy" onClick={copy}>{copied ? "Copied" : children}</button>;
}

function Piece({ name, about, code, area, children }: { name: string; about: string; code: Record<string, string>; area: string; children: ReactNode }) {
  return (
    <section className="piece" style={{ gridArea: area }} id={area}>
      <div className="stage">{children}</div>
      <header><div><h2>{name}</h2><p>{about}</p></div><div className="copies">{Object.entries(code).map(([label, text]) => <Copy key={label} text={text}>{label}</Copy>)}</div></header>
    </section>
  );
}

/** Runs once when the element is first seen. */
function useSeen<T extends HTMLElement>(run: () => void) {
  const ref = useRef<T>(null), latest = useRef(run);
  latest.current = run;
  useEffect(() => { const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { watch.disconnect(); latest.current(); } }, { threshold: 0.5 }); watch.observe(ref.current!); return () => watch.disconnect(); }, []);
  return ref;
}

const FIRST = { question: "What changed in the last release?", answer: "Uploads now resume after a lost connection, search is faster, and dark mode follows your system." };
const SAMPLE = "This is a sample reply, so it can’t answer you. In your app, the words arrive here while the logo rests, then it ticks when the reply is complete.";

function Chat({ svg, name }: Brand) {
  const [turns, setTurns] = useState<{ question: string; answer: string }[]>([FIRST]), [status, setStatus] = useState<ReplyStatus>(), [note, setNote] = useState<string>(), run = useRef(0), log = useRef<HTMLDivElement>(null);
  useEffect(() => { log.current!.scrollTop = log.current!.scrollHeight; }, [turns, status]);
  const send = async (question: string) => {
    const me = ++run.current, stale = () => run.current !== me, answer = (text: string) => setTurns((all) => [...all.slice(0, -1), { question, answer: text }]);
    setTurns((all) => [...all, { question, answer: "" }]);
    setStatus("thinking"); setNote("Thinking"); await wait(2600); if (stale()) return;
    setStatus("working"); setNote("Reading 14 files"); await wait(2200); if (stale()) return;
    setStatus("writing"); setNote(undefined);
    let text = "";
    for (const word of SAMPLE.split(" ")) { text += `${word} `; answer(text); await wait(45); if (stale()) return; }
    setStatus("done");
  };
  const stop = () => { run.current++; setStatus("writing"); setNote("Stopped"); };
  const busy = status === "thinking" || status === "working";
  return (
    <div className="chat">
      <div className="log" ref={log} tabIndex={0} role="log" aria-label="Conversation">
        {turns.map((turn, i) => <div key={i} className="turn"><p className="ask">{turn.question}</p><AssistantMessage logo={svg} label={name} status={i === turns.length - 1 && i > 0 ? status : undefined} note={i === turns.length - 1 ? note : undefined}>{turn.answer && <p>{turn.answer}</p>}</AssistantMessage></div>)}
      </div>
      <PromptBar logo={svg} label={name} placeholder="Type something" busy={busy} onSend={send} onStop={stop} />
    </div>
  );
}

const PLAN: [string, AgentStep["status"], string, number][] = [["Read the bug report", "thinking", "2 pages", 2200], ["Find the cause", "working", "upload.ts, line 48", 2400], ["Write the fix", "working", "3 files changed", 2600], ["Run the tests", "working", "212 passed", 2400]];

function Agent({ svg, name }: Brand) {
  const [at, setAt] = useState(-1), run = useRef(0);
  const start = async () => { const me = ++run.current; for (let i = 0; i <= PLAN.length; i++) { if (run.current !== me) return; setAt(i); await wait(PLAN[i]?.[3] ?? 0); } };
  const ref = useSeen<HTMLDivElement>(start);
  const steps = PLAN.map(([label, status, detail], i): AgentStep => ({ id: label, label, status: i < at ? "done" : i === at ? status : "waiting", detail: i < at ? detail : undefined }));
  return <div className="agent" ref={ref}><AgentRun logo={svg} label={name} steps={steps} /><button type="button" className="mm-button" onClick={start}>Run again</button></div>;
}

function Voice({ svg, name }: Brand) {
  const [busy, setBusy] = useState(false);
  return <VoiceButton logo={svg} label={name} busy={busy} onStop={async () => { setBusy(true); await wait(2600); setBusy(false); }} />;
}

function Upload({ svg, name }: Brand) {
  const send = async (_: File, { progress, signal }: { progress: (amount: number) => void; signal: AbortSignal }) => { for (let i = 1; i <= 40; i++) { await wait(75); if (signal.aborted) return; progress(i / 40); } };
  return <UploadBox logo={svg} label={name} onUpload={send} />;
}

function Buttons({ svg, name }: Brand) {
  const tries = useRef(0);
  return (
    <div className="buttons">
      <ActionButton logo={svg} label={name} working="Publishing" done="Published" onAction={() => wait(2200)}>Publish</ActionButton>
      <ActionButton logo={svg} label={name} working="Saving" done="Saved" onAction={async () => { await wait(1600); if (++tries.current % 2) throw new Error("Sample failure"); }}>Save, fails once</ActionButton>
    </div>
  );
}

function Toast({ svg, name }: Brand) {
  const [open, setOpen] = useState(false), [status, setStatus] = useState<"working" | "done" | "error">("working"), run = useRef(0);
  const start = async (works: boolean) => { const me = ++run.current; setStatus("working"); setOpen(true); await wait(2600); if (run.current === me) setStatus(works ? "done" : "error"); };
  const text = { working: ["Exporting your report", "42 pages"], done: ["Report ready", "Saved to Downloads"], error: ["The export stopped", "The connection dropped"] }[status];
  return (
    <div className="toasts">
      <div className="mm-row"><button type="button" className="mm-button" onClick={() => start(true)}>Export report</button><button type="button" className="mm-button" onClick={() => start(false)}>Export, but fail</button></div>
      <div className="toast-spot"><StatusToast logo={svg} label={name} open={open} status={status} title={text[0]} detail={text[1]} onClose={() => { run.current++; setOpen(false); }} onRetry={() => start(true)} /></div>
    </div>
  );
}

/** Uses its own three characters, since each part of a system is a different thing. */
function Map() {
  const [travel, setTravel] = useState<SystemMapProps["travel"]>(), [at, setAt] = useState(-1), [down, setDown] = useState(false), run = useRef(0), parts = [BROWSER, SERVER, DATABASE];
  const start = async (fails: boolean) => {
    const me = ++run.current, stale = () => run.current !== me; setDown(false); setAt(0);
    for (const next of [1, 2]) { setTravel({ from: parts[next - 1]!.id, to: parts[next]!.id }); await wait(900); if (stale()) return; setTravel(undefined); setAt(next); setDown(fails && next === 2); await wait(700); if (stale()) return; }
    if (!fails) setAt(3);
  };
  return (
    <div className="map">
      <SystemMap travel={travel} parts={parts.map((part, i) => ({ id: part.id, name: part.name, logo: part.svg, state: down && i === 2 ? "error" : at === 3 ? "done" : at === i ? "working" : "idle", note: down && i === 2 ? "Down" : at === 3 ? "Done" : at === i ? "Working" : "Ready" }))} />
      <div className="mm-row"><button type="button" className="mm-button" onClick={() => start(false)}>Send a request</button><button type="button" className="mm-button" onClick={() => start(true)}>Send it, but fail</button></div>
    </div>
  );
}

function Splash({ svg, name }: Brand) {
  const [ready, setReady] = useState(false), [round, setRound] = useState(0), mark = useRef<HTMLSpanElement>(null), timer = useRef(0);
  const start = () => { clearTimeout(timer.current); setReady(false); setRound((n) => n + 1); timer.current = window.setTimeout(() => setReady(true), 2400); };
  const ref = useSeen<HTMLDivElement>(start);
  return (
    <div className="app" ref={ref}>
      <div className="app-bar"><span ref={mark}><Moodmark svg={svg} label={name} size={40} follow /></span><b>{name}</b><button type="button" className="mm-button" onClick={start}>Load again</button></div>
      <div className="app-body"><h3>Good morning, Meera</h3><p>Three projects changed since yesterday.</p></div>
      <SplashScreen key={round} className="contained" logo={svg} label={name} ready={ready} landOn={mark} />
    </div>
  );
}

const TAB_CODE = `import { useTabIcon } from "moodmark/react";

// Call it once, near the top of your app.
useTabIcon("/logo.svg", failed ? "error" : busy ? "working" : finished ? "done" : "idle");
`;

function Tab({ svg, name }: Brand) {
  const [state, setState] = useState<State>("idle"), [icon, setIcon] = useState<string>(), run = useRef(0);
  useTabIcon(svg, state);
  useEffect(() => {
    const read = () => setIcon(document.querySelector<HTMLLinkElement>("link[rel~=icon]")?.href), watch = new MutationObserver(read);
    read();
    watch.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "rel"] });
    return () => watch.disconnect();
  }, []);
  const start = async (works: boolean) => { const me = ++run.current; setState("working"); await wait(6000); if (run.current === me) setState(works ? "done" : "error"); };
  const text = { working: "Now switch to another tab", done: "Done. The tick waits until you’re back", error: "Failed. The cross stays until you retry" }[state as string] ?? "Start a job, then watch this page’s tab";
  return (
    <div className="tab-demo">
      <div className="tab" aria-hidden><img src={icon} alt="" width={16} height={16} /><span>{name}</span></div>
      <p role="status">{text}</p>
      <div className="mm-row"><button type="button" className="mm-button" onClick={() => start(true)}>Start a job</button><button type="button" className="mm-button" onClick={() => start(false)}>Start, but fail</button></div>
    </div>
  );
}

function Page() {
  const [brand, setBrand] = useState<Brand>(LOGOS[0]), [own, setOwn] = useState<Brand>(), [error, setError] = useState(""), [dark, setDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches), file = useRef<HTMLInputElement>(null);
  useEffect(() => { document.documentElement.style.colorScheme = dark ? "dark" : "light"; }, [dark]);
  const choose = async (picked?: File) => {
    if (!picked) return;
    const svg = await picked.text(), box = new DOMParser().parseFromString(svg, "image/svg+xml");
    if (box.querySelector("parsererror") || box.documentElement.nodeName !== "svg") return setError("That file isn’t a valid SVG.");
    const next = { name: "Your logo", svg };
    setError(""); setOwn(next); setBrand(next);
  };
  const brands: Brand[] = own ? [...LOGOS, own] : LOGOS;
  return (
    <main>
      <div className="intro">
        <div><a href="./index.html">moodmark</a><h1>Ready-made components</h1><p>Eight React 19 components and a browser tab icon that use your logo to show what’s happening. Copy one, change it, keep it.</p></div>
        <Copy text={styles}>Copy styles.css</Copy>
      </div>
      <div className="picker" role="toolbar" aria-label="Logo and theme">
        {brands.map((b) => <button key={b.name} type="button" aria-pressed={b === brand} onClick={() => setBrand(b)}><img src={`data:image/svg+xml,${encodeURIComponent(b.svg)}`} alt="" width={22} height={22} /><span>{b.name}</span></button>)}
        <button type="button" onClick={() => file.current!.click()}>{own ? "Change yours" : "Use your logo"}</button>
        <input ref={file} type="file" accept=".svg,image/svg+xml" hidden onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }} />
        <button type="button" className="theme" onClick={() => setDark(!dark)}>{dark ? "Light" : "Dark"}</button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="grid">
        <Piece area="chat" name="Assistant message and prompt bar" about="Type in it. The logo reacts to every key, then thinks, works and finishes with the reply." code={{ "Copy message": messageCode, "Copy prompt bar": promptCode }}><Chat {...brand} /></Piece>
        <Piece area="agent" name="Agent run" about="One logo walks down the steps as the work moves on." code={{ "Copy code": agentCode }}><Agent {...brand} /></Piece>
        <Piece area="voice" name="Voice button" about="Uses your real microphone. Nothing is recorded or sent." code={{ "Copy code": voiceCode }}><Voice {...brand} /></Piece>
        <Piece area="upload" name="Upload box" about="Drag a file over it. This demo only pretends to upload." code={{ "Copy code": uploadCode }}><Upload {...brand} /></Piece>
        <Piece area="button" name="Action button" about="Give it a promise. It shows progress and the result, and never changes width." code={{ "Copy code": actionCode }}><Buttons {...brand} /></Piece>
        <Piece area="toast" name="Status toast" about="One message that follows a job from start to finish." code={{ "Copy code": toastCode }}><Toast {...brand} /></Piece>
        <Piece area="splash" name="Splash screen" about="The loading logo flies into your header the moment the app is ready." code={{ "Copy code": splashCode }}><Splash {...brand} /></Piece>
        <Piece area="tab" name="Browser tab icon" about="Your logo works in the tab, and the tick waits until someone looks." code={{ "Copy code": TAB_CODE }}><Tab {...brand} /></Piece>
        <Piece area="map" name="System map" about="Shows a message moving between parts, and which one is down." code={{ "Copy code": mapCode }}><Map /></Piece>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Page />);
