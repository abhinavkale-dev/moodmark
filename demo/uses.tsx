import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { FINISHES, moodmark, type Finish, type Moodmark as Handle } from "moodmark";
import { Moodmark, type State } from "moodmark/react";
import { FERN, ICONS, MISO, PIP } from "./characters";
import { REACT, perform } from "./icons";
import { meter, openMic } from "./mic";
import { colorsFor, forget, recall, takeLogo, type Own } from "./own";
import { useScript, useSeen } from "./script";

const wide = { width: undefined, height: undefined };
const speech = (t: number) => Math.max(0, Math.sin(t * 9.1) * Math.sin(t * 3.7 + 1) * 0.6 + 0.4);

function Use({ id, title, text, code, children, stage, onSeen }: { id: string; title: string; text: string; code: string; children: ReactNode; stage: ReactNode; onSeen?: () => void }) {
  const area = useSeen<HTMLElement>(onSeen);
  useEffect(() => { if (location.hash === `#${id}`) area.current?.scrollIntoView(); }, [id, area]);
  return <section ref={area} id={id}><div className="words"><h2>{title}</h2><p>{text}</p>{children}<pre>{code}</pre></div><div className="stage">{stage}</div></section>;
}
function Finishes({ value, onPick }: { value: Finish; onPick: (finish: Finish) => void }) {
  return <div className="finishes" role="group" aria-label="Finish">{FINISHES.map((name) => <button key={name} type="button" aria-pressed={name === value} onClick={() => onPick(name)}>{name[0]!.toUpperCase() + name.slice(1)}</button>)}</div>;
}

const SAID: Partial<Record<State, string>> = { idle: "Say something to me", listening: "I’m listening", thinking: "Hmm", talking: "Saying it back" };
function Voice({ own }: { own?: Own }) {
  const [state, setState] = useState<State>("idle"), [note, setNote] = useState<string>(), [finish, setFinish] = useState<Finish>("glass"), play = useScript(), level = useRef<(() => number) | undefined>(undefined), stop = useRef<(() => void) | undefined>(undefined), who = own ?? PIP;
  useEffect(() => () => stop.current?.(), []);
  const demo = () => play(async (wait) => { level.current = undefined; await wait(500); setState("listening"); await wait(2200); setState("thinking"); await wait(1500); setState("talking"); await wait(2400); setState("idle"); });
  // Records you, waits for a pause, then plays it back in a squeakier voice. Nothing leaves the page.
  const parrot = () => play(async (wait) => {
    if (stop.current) { stop.current(); return; }
    setNote(undefined);
    let mic: Awaited<ReturnType<typeof openMic>>;
    try { mic = await openMic(); } catch { setNote("Allow the microphone in your browser, then try again."); return; }
    let live = true;
    stop.current = () => { live = false; stop.current = undefined; level.current = undefined; mic.close(); setState("idle"); };
    const chunks: Blob[] = [], recorder = new MediaRecorder(mic.stream), ended = new Promise((done) => (recorder.onstop = done));
    recorder.ondataavailable = ({ data }) => chunks.push(data);
    recorder.start(); level.current = mic.level; setState("listening");
    let heard = 0, quiet = 0;
    for (let ms = 0; live && ms < 7000 && !(heard > 200 && quiet > 900); ms += 50) { await wait(50); if (mic.level() > 0.07) { heard += 50; quiet = 0; } else quiet += 50; }
    if (!live) return;
    recorder.stop(); await ended; mic.stream.getTracks().forEach((track) => track.stop());
    if (heard <= 200) { stop.current(); setNote("I didn’t hear anything. Try again, a bit louder."); return; }
    setState("thinking");
    const [sound] = await Promise.all([new Blob(chunks, { type: recorder.mimeType }).arrayBuffer().then((data) => mic.audio.decodeAudioData(data)), wait(900)]);
    if (!live) return;
    const voice = new AudioBufferSourceNode(mic.audio, { buffer: sound, playbackRate: 1.45 });
    voice.connect(mic.audio.destination); level.current = meter(mic.audio, voice); voice.onended = () => stop.current?.();
    voice.start(); setState("talking");
  });
  return (
    <Use id="voice" title="Give your voice agent a face" text="It listens, thinks and talks with your agent. Try it: say something and it says it back." onSeen={demo}
      code={`<Moodmark svg="/pip.svg" finish="${finish}"\n  state={agent.state} level={agent.volume} />`}
      stage={<><Moodmark svg={who.svg} label={who.name} finish={finish} state={state} level={() => level.current?.()} className="big" style={wide} /><p className="said" role="status">{note ?? SAID[state]}</p></>}>
      <button type="button" className="main" onClick={parrot}>{state === "idle" || !stop.current ? "Talk to it" : "Stop"}</button><Finishes value={finish} onPick={setFinish} />
    </Use>
  );
}

function Stream({ own }: { own?: Own }) {
  const [state, setState] = useState<State>("idle"), [finish, setFinish] = useState<Finish>("ceramic"), play = useScript(), from = useRef(0), who = own ?? MISO;
  const demo = () => play(async (wait) => { from.current = performance.now(); setState("talking"); await wait(3600); setState("done"); await wait(2600); setState("idle"); });
  const link = `./stream.html#${new URLSearchParams({ svg: who.svg, name: who.name, finish })}`;
  return (
    <Use id="stream" title="Be a character on stream" text="It talks when you talk. The page behind it is see-through, so it sits on top of your game in OBS." onSeen={demo}
      code={`<Moodmark svg="/miso.svg" finish="${finish}"\n  state={loud ? "talking" : "idle"} level={mic} />`}
      stage={<div className="game"><i /><i /><i /><span>Your game</span><Moodmark svg={who.svg} label={who.name} finish={finish} state={state} level={() => speech((performance.now() - from.current) / 1000)} className="streamer" style={wide} /></div>}>
      <a className="main" href={link}>Open it with your mic</a><Finishes value={finish} onPick={setFinish} />
    </Use>
  );
}

const AGENTS = ["checkout", "docs", "mobile"], DOING: Partial<Record<State, string>> = { idle: "Resting", thinking: "Thinking", working: "Editing files", worried: "Needs your OK", done: "Finished", error: "Hit an error" };
function Buddy({ own }: { own?: Own }) {
  const [states, setStates] = useState<State[]>(["idle", "idle", "idle"]), play = useScript(), who = own ?? FERN;
  const put = (at: number, state: State) => setStates((all) => all.map((old, i) => (i === at ? state : old)));
  const demo = () => play(async (wait) => { setStates(["thinking", "working", "idle"]); await wait(1800); put(0, "working"); put(2, "thinking"); await wait(1800); put(1, "done"); await wait(1200); put(0, "worried"); });
  return (
    <Use id="buddy" title="See what your coding agents are doing" text="One for every Claude Code session. When one needs you it gets worried, here and in the browser tab." onSeen={demo}
      code="node examples/agent-buddy.mjs"
      stage={<ul className="agents">{AGENTS.map((name, i) => <li key={name} data-mood={states[i]}><Moodmark svg={who.svg} label={name} state={states[i]} size={92} /><div><strong>{name}</strong><span role="status">{DOING[states[i]!]}</span></div></li>)}</ul>}>
      <button type="button" className="main" disabled={states[0] !== "worried"} onClick={() => play(async (wait) => { put(0, "working"); await wait(1600); put(0, "done"); await wait(2800); demo(); })}>Say yes to checkout</button>
    </Use>
  );
}

const DAYS = [7, 30, 100];
function Streak() {
  const [left, setLeft] = useState(20), [streak, setStreak] = useState(29), [state, setState] = useState<State>(), play = useScript();
  const mood: State = state ?? (left === 0 ? "error" : left <= 8 ? "worried" : "idle");
  const slide = (hours: number) => { setState(undefined); setLeft(hours); };
  const demo = () => play(async (wait) => { for (let hours = 20; hours >= 2; hours--) { setLeft(hours); await wait(170); } });
  return (
    <Use id="streak" title="Make people care about a streak" text="The less time is left, the more it worries. Finish the lesson and it calms down." onSeen={demo}
      code={'<Moodmark svg="/flame.svg"\n  state={hoursLeft < 9 ? "worried" : "idle"}\n  level={1 - hoursLeft / 9} />'}
      stage={<><Moodmark svg={ICONS.flame} label="Streak" state={mood} level={1 - left / 9} className="big" style={wide} /><p className="said" role="status">{mood === "error" ? "Your streak is gone" : state === "done" ? `${streak} days. See you tomorrow` : `${streak} days, ${left} ${left === 1 ? "hour" : "hours"} left`}</p>
        <div className="medals">{DAYS.map((days) => <figure key={days} data-earned={streak >= days || undefined}><Moodmark svg={ICONS.medal} label={`${days} days`} finish="metal" state="idle" size={84} /><figcaption>{days} days</figcaption></figure>)}</div></>}>
      <label className="slide">Hours left today<input type="range" min={0} max={24} value={left} onChange={(event) => { play(async () => {}); slide(event.target.valueAsNumber); }} /></label>
      <button type="button" className="main" disabled={!!state} onClick={() => play(async (wait) => { setStreak(left ? streak + 1 : 1); setState("done"); await wait(3000); setLeft(24); setState(undefined); })}>Do today’s lesson</button>
    </Use>
  );
}

function Reacts({ icon, name, says, seconds, move, drops, flies, bg, auto }: (typeof REACT)[number] & { auto: number }) {
  const canvas = useRef<HTMLCanvasElement>(null), item = useRef<HTMLSpanElement>(null), mark = useRef<Handle>(null), [done, setDone] = useState(0);
  useEffect(() => { const made = (mark.current = moodmark(canvas.current!, ICONS[icon], { label: name, shadow: false, follow: false })); made.ready.catch(console.error); return () => made.destroy(); }, [icon, name]);
  useEffect(() => { if (!done) return; const timer = setTimeout(() => setDone(0), 1700); return () => clearTimeout(timer); }, [done]);
  const go = () => {
    setDone((n) => n + 1); perform({ seconds, move, drops, flies }, mark.current!, canvas.current!, item.current);
  };
  const latest = useRef(go); latest.current = go;
  useEffect(() => { if (auto) latest.current(); }, [auto]);
  return <button type="button" className="react" style={{ background: bg }} onClick={go}><span className="act"><canvas ref={canvas} />{drops && <span ref={item} className="item" />}</span><span role="status">{done ? says : name}</span></button>;
}
function Icons() {
  const [autos, setAutos] = useState(REACT.map(() => 0)), play = useScript();
  const demo = () => play(async (wait) => { for (let i = 0; i < REACT.length; i++) { setAutos((all) => all.map((n, j) => (i === j ? n + 1 : n))); await wait(650); } });
  return (
    <Use id="icons" title="Icons that react" text="Press them. Each has its own move, and a move is a few lines of code." onSeen={demo}
      code={'bell.play((s) => ({\n  roll: 0.55 * Math.exp(-s * 2.1) * Math.sin(s * 21),\n}), 1.8);'}
      stage={<div className="icons">{REACT.map((one, i) => <Reacts key={one.icon} {...one} auto={autos[i]!} />)}</div>}>
      <button type="button" className="main" onClick={demo}>Play them all</button>
    </Use>
  );
}

const app = document.getElementById("app")!, root = createRoot(app), say = document.getElementById("say")!, back = document.getElementById("back")!;
async function wear(own?: Own) {
  const colors = own && (await colorsFor(own.svg));
  if (colors) { app.style.setProperty("--own-bg", colors.bg); app.style.setProperty("--own-ink", colors.ink); }
  app.toggleAttribute("data-own", !!own); back.hidden = !own; say.textContent = own ? "Yours is in the first three." : "";
  root.render(<><Voice own={own} /><Stream own={own} /><Buddy own={own} /><Streak /><Icons /></>);
}
back.onclick = () => { forget(); void wear(); };
takeLogo(document.querySelector<HTMLElement>("#give button")!, document.body, wear, (message) => (say.textContent = message));
void wear(recall());
