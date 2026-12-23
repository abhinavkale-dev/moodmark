import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Moodmark, type State } from "moodmark/react";
import { BRANDS, type Brand } from "./brands";
import { colorsFor, forget, recall, takeLogo, type Own } from "./own";
import { useScript, useSeen } from "./script";

function Job({ id, title, children, onSeen }: { id: string; title: string; children: ReactNode; onSeen?: () => void }) {
  const area = useSeen<HTMLElement>(onSeen);
  useEffect(() => { if (location.hash === `#${id}`) area.current?.scrollIntoView(); }, [id, area]);
  return <article ref={area} id={id}><div className="scene">{children}</div><h2>{title}</h2></article>;
}
const Mine = createContext<Own | undefined>(undefined);
function Logo({ of, state, level, className = "big" }: { of: Brand; state: State; level?: () => number; className?: string }) {
  const { svg, name } = useContext(Mine) ?? of;
  return <Moodmark svg={svg} label={name} state={state} level={level} size={300} className={className} style={{ width: undefined, height: undefined }} />;
}

const SECRET = "tulip";
function Login() {
  const [state, setState] = useState<State>("idle"), [word, setWord] = useState(""), [note, setNote] = useState(`The password is ${SECRET}`), play = useScript();
  const check = async (typed: string, wait: (ms: number) => Promise<void>) => { setState("working"); setNote("Checking"); await wait(900); const right = typed.trim().toLowerCase() === SECRET; setState(right ? "done" : "error"); setNote(right ? "Welcome back" : "Wrong password. Try again"); };
  const type = async (text: string, wait: (ms: number) => Promise<void>) => { setWord(""); for (let i = 1; i <= text.length; i++) { await wait(110); setWord(text.slice(0, i)); } await wait(350); };
  return (
    <Job id="login" title="Log in" onSeen={() => play(async (wait) => { await type("daisy", wait); await check("daisy", wait); await wait(2300); setState("idle"); await type(SECRET, wait); await check(SECRET, wait); })}>
      <Logo of={BRANDS.books} state={state} />
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); play((wait) => check(word, wait)); }}>
        <label htmlFor="word" role="status">{note}</label>
        <div><input id="word" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} value={word} onChange={(event) => { play(async () => {}); setWord(event.target.value); setState("idle"); }} /><button type="submit">Log in</button></div>
      </form>
    </Job>
  );
}

const BEAT = 60 / 112, KICKS = [0, 1.5, 2, 3], SNARES = [1, 3], NOTES = [55, 55, 82.4, 73.4, 65.4, 65.4, 98, 82.4];
function Player() {
  const [on, setOn] = useState(false), [loud, setLoud] = useState(false), sound = useRef<AudioContext>(null), from = useRef(0), play = useScript();
  const clock = () => (sound.current ? sound.current.currentTime : performance.now() / 1000) - from.current;
  const level = () => { const at = (clock() / BEAT) % 4; return Math.max(0, ...KICKS.map((k) => (at >= k ? Math.exp(-(at - k) * 4.5) : 0))); };
  const stop = () => { void sound.current?.close(); sound.current = null; setOn(false); setLoud(false); };
  useEffect(() => () => { void sound.current?.close(); }, []);
  const start = async () => {
    const audio = (sound.current = new AudioContext()), out = audio.createGain(), begin = audio.currentTime + 0.1;
    out.gain.value = 0.35; out.connect(audio.destination);
    const tone = (at: number, hz: number, end: number, length: number, volume: number, type: OscillatorType) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(hz, at); o.frequency.exponentialRampToValueAtTime(end, at + length); g.gain.setValueAtTime(volume, at); g.gain.exponentialRampToValueAtTime(0.001, at + length); o.connect(g).connect(out); o.start(at); o.stop(at + length); };
    const hiss = audio.createBuffer(1, audio.sampleRate * 0.2, audio.sampleRate), noise = hiss.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * 0.035));
    for (let bar = 0; bar < 8; bar++) {
      const t = begin + bar * 4 * BEAT;
      KICKS.forEach((k) => tone(t + k * BEAT, 150, 42, 0.28, 1, "sine"));
      SNARES.forEach((k) => { const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = hiss; g.gain.value = 0.5; s.connect(g).connect(out); s.start(t + k * BEAT); });
      NOTES.forEach((hz, i) => tone(t + (i / 2) * BEAT, hz * 2, hz * 2, 0.22, 0.3, "triangle"));
    }
    from.current = begin; setOn(true); setLoud(true);
    play(async (wait) => { await wait(8 * 4 * BEAT * 1000 + 200); stop(); });
  };
  return (
    <Job id="player" title="Play music" onSeen={() => { from.current = performance.now() / 1000; setOn(true); play(async (wait) => { await wait(BEAT * 4 * 3 * 1000); setOn(false); }); }}>
      <Logo of={BRANDS.tape} state={on ? "listening" : "idle"} level={level} />
      <div className="now"><p><strong>Bass, first good one</strong><span>{loud ? "Playing" : "Press play for sound"}</span></p><button type="button" onClick={() => { play(async () => {}); if (loud) stop(); else void start(); }}>{loud ? "Stop" : "Play"}</button></div>
    </Job>
  );
}

function Lost() {
  const [state, setState] = useState<State>("idle"), play = useScript();
  const fall = () => play(async (wait) => { setState("idle"); await wait(900); setState("error"); });
  return (
    <Job id="lost" title="Say a page is missing" onSeen={fall}>
      <p className="number" aria-hidden>4<Logo of={BRANDS.stream} state={state} className="zero" />4</p>
      <div className="lost-text"><p>{state === "error" ? "This page has passed on." : "Looking for your page"}</p><button type="button" onClick={() => (state === "error" ? play(async (wait) => { setState("done"); await wait(2600); setState("idle"); }) : fall())}>{state === "error" ? "Bring it back" : "Lose it again"}</button></div>
    </Job>
  );
}

function Uptime() {
  const [down, setDown] = useState(false), [state, setState] = useState<State>("idle"), play = useScript();
  const flip = (next: boolean) => play(async (wait) => { if (!next) { setState("working"); await wait(1200); } setDown(next); setState(next ? "error" : "done"); });
  return (
    <Job id="uptime" title="Tell you the site is down" onSeen={() => play(async (wait) => { await wait(900); setDown(true); setState("error"); })}>
      <div className="tabs"><span className="tab"><Logo of={BRANDS.plant} state={state} className="small" />{down ? "Potted is down" : "Potted"}</span><i /></div>
      <div className="page"><Logo of={BRANDS.plant} state={state} /><p role="status">{state === "working" ? "Restarting the shop" : down ? "The shop is down" : "Everything is up"}</p><button type="button" disabled={state === "working"} onClick={() => flip(!down)}>{down ? "Restart it" : "Break it"}</button></div>
    </Job>
  );
}

const WORDS = ["luna", "sol", "mar"];
function Quiz() {
  const [pick, setPick] = useState<string>(), play = useScript(), right = pick === "sol";
  return (
    <Job id="quiz" title="Mark an answer" onSeen={() => play(async (wait) => { await wait(900); setPick("luna"); await wait(2400); setPick("sol"); })}>
      <Logo of={BRANDS.cafe} state={!pick ? "idle" : right ? "done" : "error"} />
      <p role="status">{!pick ? "What’s “sun” in Spanish?" : right ? "Yes, sol" : `No, ${pick} is ${pick === "luna" ? "moon" : "sea"}`}</p>
      <div className="answers">{WORDS.map((word) => <button key={word} type="button" aria-pressed={word === pick} onClick={() => play(async () => setPick(word))}>{word}</button>)}</div>
    </Job>
  );
}

const TALK: [number, string][] = [[0, "Is the tea order in?"], [2, "It went out at six this morning."], [1, "Good. The dogs can smell it."], [0, "The dogs drink tea?"]];
const PEOPLE = [{ brand: BRANDS.tea, who: "Assam Lane" }, { brand: BRANDS.vet, who: "Fernway Vets" }, { brand: BRANDS.gym, who: "Northline" }];
function Group() {
  const [at, setAt] = useState(-1), play = useScript(), line = TALK[at];
  const talk = () => play(async (wait) => { for (let i = 0; i < TALK.length; i++) { setAt(i); await wait(900 + TALK[i]![1].length * 45); } setAt(-1); });
  return (
    <Job id="group" title="Show who’s talking" onSeen={talk}>
      <div className="people">{PEOPLE.map(({ brand, who }, i) => <div key={who} data-on={line?.[0] === i || undefined}><Logo of={brand} state={line?.[0] === i ? "listening" : "idle"} className="face" /><span>{who}</span></div>)}</div>
      <p className="caption" aria-live="polite">{line?.[1] ?? "Nobody’s talking"}</p>
      <button type="button" onClick={talk}>Start the call</button>
    </Job>
  );
}

const SALES = [["Leather bag", 140], ["Two mugs", 36], ["Wool blanket", 95]] as const;
function Board() {
  const [count, setCount] = useState(0), [state, setState] = useState<State>("idle"), play = useScript();
  const total = 2310 + Array.from({ length: count }, (_, i) => SALES[i % SALES.length]![1]).reduce<number>((sum, v) => sum + v, 0), last = SALES[(count - 1) % SALES.length];
  const sell = () => play(async (wait) => { setCount((n) => n + 1); setState("idle"); await wait(30); setState("done"); await wait(2600); setState("idle"); });
  return (
    <Job id="board" title="Announce a sale on the office TV" onSeen={() => play(async (wait) => { await wait(900); setCount(1); setState("done"); await wait(2600); setState("idle"); })}>
      <div className="screen"><Logo of={BRANDS.tea} state={state} /><div><p>Today</p><strong>£{total.toLocaleString("en-GB")}</strong><p role="status">{last && count ? `${last[0]}, £${last[1]}` : "Waiting for the next sale"}</p></div></div>
      <button type="button" onClick={sell}>Sell something</button>
    </Job>
  );
}

function Till() {
  const [phase, setPhase] = useState<"wait" | "tap" | "pay" | "done">("wait"), play = useScript();
  const tap = () => play(async (wait) => { setPhase("tap"); await wait(650); setPhase("pay"); await wait(1500); setPhase("done"); await wait(3000); setPhase("wait"); });
  return (
    <Job id="till" title="Take a card" onSeen={() => play(async (wait) => { await wait(700); tap(); })}>
      <div className="reader"><Logo of={BRANDS.gym} state={({ wait: "idle", tap: "listening", pay: "working", done: "done" } as const)[phase]} level={() => 0.6} /><p role="status">{{ wait: "Day pass, £9", tap: "Got it", pay: "Paying", done: "Come on in" }[phase]}</p></div>
      <button type="button" className="card" data-phase={phase} disabled={phase !== "wait"} onClick={tap}>Tap to pay</button>
    </Job>
  );
}

const FOCUS = 5;
function Timer() {
  const [left, setLeft] = useState(FOCUS), [state, setState] = useState<State>("idle"), play = useScript();
  const start = () => play(async (wait) => { setState("thinking"); for (let n = FOCUS; n > 0; n--) { setLeft(n); await wait(1000); } setLeft(0); setState("done"); });
  return (
    <Job id="timer" title="Tell you to take a break" onSeen={start}>
      <Logo of={BRANDS.vet} state={state} />
      <p className="clock">{left ? `0:0${left}` : "Walk the dog"}</p>
      <button type="button" onClick={start}>Focus for five seconds</button>
    </Job>
  );
}

const app = document.getElementById("app")!, root = createRoot(app), say = document.getElementById("say")!, back = document.getElementById("back")!;
async function wear(own?: Own) {
  const colors = own && (await colorsFor(own.svg));
  if (colors) { app.style.setProperty("--bg", colors.bg); app.style.setProperty("--ink", colors.ink); }
  app.toggleAttribute("data-own", !!own); back.hidden = !own; say.textContent = "";
  root.render(<Mine value={own}><Login /><Lost /><Player /><Till /><Quiz /><Uptime /><Group /><Board /><Timer /></Mine>);
}
back.onclick = () => { forget(); void wear(); };
takeLogo(document.querySelector<HTMLElement>("#give button")!, document.body, wear, (message) => (say.textContent = message));
void wear(recall());
