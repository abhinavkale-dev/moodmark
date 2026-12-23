import { useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Moodmark, type State } from "moodmark/react";
import { AssistantMessage, type ReplyStatus } from "../components/assistant-message";
import { PromptBar } from "../components/prompt-bar";
import { SplashScreen } from "../components/splash-screen";
import { BRANDS } from "./brands";
import { useScript, useSeen } from "./script";

/** Plays a scene the first time most of it is on screen, unless the visitor got there first. */
function Scene({ id, use, children, onSeen }: { id: string; use: string; children: ReactNode; onSeen?: () => void }) {
  const area = useSeen<HTMLElement>(onSeen);
  return <section ref={area} id={id} aria-labelledby={`${id}-use`}><h2 id={`${id}-use`} className="use">{use}</h2>{children}</section>;
}

const PLACES = {
  cafe: { title: "Book a table", line: "Breakfast all day, on the corner of Mill Road.", slots: ["09:00", "10:30", "12:15"], action: "Book table", done: "Table booked" },
  gym: { title: "Book a class", line: "Forty minutes. Twelve people. One very loud coach.", slots: ["06:15", "12:30", "18:45"], action: "Book class", done: "Class booked" },
  books: { title: "Book a reading", line: "Authors, tea and the good chairs upstairs.", slots: ["16:00", "18:30", "20:00"], action: "Book seat", done: "Seat booked" },
  plant: { title: "Book a repotting", line: "Bring the plant. We have the soil and the patience.", slots: ["11:00", "13:30", "15:45"], action: "Book visit", done: "Visit booked" },
};
type Place = keyof typeof PLACES;

function Booking() {
  const [place, setPlace] = useState<Place>("cafe"), [slot, setSlot] = useState(1), [state, setState] = useState<State>("idle"), [booked, setBooked] = useState(false), play = useScript();
  const { title, line, slots, action, done } = PLACES[place];
  const show = (next: Place) => { setPlace(next); setBooked(false); setSlot(1); play(async (wait) => { setState("working"); await wait(900); setState("idle"); }); };
  const book = () => play(async (wait) => { setState("working"); await wait(1500); setState("done"); setBooked(true); await wait(2600); setState("idle"); });
  return (
    <Scene id="booking" use="A booking page that wears each customer’s brand" onSeen={() => play(async (wait) => { for (const next of ["gym", "books", "cafe"] as const) { await wait(1500); setPlace(next); setState("working"); await wait(900); setState("idle"); } })}>
      <div className="booking" data-place={place}>
        <div className="booking-mark">{(Object.keys(PLACES) as Place[]).map((key) => <div key={key} data-on={key === place || undefined} aria-hidden={key !== place}><Moodmark svg={BRANDS[key].svg} label={BRANDS[key].name} size={440} state={key === place ? state : "idle"} style={{ width: "100%", height: "100%" }} /></div>)}</div>
        <div className="booking-form">
          <p className="booking-name">{BRANDS[place].name}</p>
          <h3>{title}</h3>
          <p>{line}</p>
          <div className="slots" role="group" aria-label="Time on Saturday">{slots.map((time, i) => <button key={time} type="button" aria-pressed={i === slot} onClick={() => { setSlot(i); setBooked(false); }}>{time}</button>)}</div>
          <button type="button" className="book" onClick={book} disabled={state === "working"}>{booked ? `${done} for ${slots[slot]}` : action}</button>
          <p role="status" className="mm-hidden">{booked && `${done} for ${slots[slot]}`}</p>
        </div>
        <div className="brands" role="group" aria-label="Customer">{(Object.keys(PLACES) as Place[]).map((key) => <button key={key} type="button" aria-pressed={key === place} onClick={() => show(key)}>{BRANDS[key].name}</button>)}</div>
      </div>
    </Scene>
  );
}

const LINES: [who: "vet" | "caller", text: string, note?: [string, string]][] = [
  ["vet", "Fernway Vets. What’s going on with your pet?"],
  ["caller", "It’s Biscuit, my beagle. He won’t eat.", ["Pet", "Biscuit, beagle"]],
  ["vet", "Poor Biscuit. Since when?"],
  ["caller", "Since last night. He’s still drinking water.", ["Problem", "Not eating since last night"]],
  ["vet", "I have 9:40 tomorrow with Dr Okafor. Shall I book it?"],
  ["caller", "Yes please.", ["Visit", "Tomorrow at 9:40, Dr Okafor"]],
];

function Call() {
  const [state, setState] = useState<State>("idle"), [at, setAt] = useState(-1), [over, setOver] = useState(false), play = useScript();
  const start = () => play(async (wait) => {
    setOver(false);
    for (const [i, [who, text]] of LINES.entries()) {
      if (who === "vet") { setState("thinking"); await wait(i ? 900 : 300); }
      setAt(i); setState(who === "caller" ? "listening" : "idle");
      await wait(900 + text.length * 34);
    }
    setState("done"); setOver(true); await wait(2600); setState("idle");
  });
  const notes = LINES.slice(0, at + 1).flatMap(([, , note]) => (note ? [note] : []));
  const [who, text] = over ? ["vet", "Biscuit is booked in. See you tomorrow."] : LINES[at] ?? ["vet", "Fernway Vets"];
  return (
    <Scene id="call" use="A phone line that shows it’s listening" onSeen={start}>
      <div className="call">
        <div className="call-mark"><Moodmark svg={BRANDS.vet.svg} label={BRANDS.vet.name} size={400} state={state} style={{ width: "100%", height: "100%" }} /></div>
        <p className="call-line" data-who={who} aria-live="polite"><span key={text}>{text}</span></p>
        <dl>{["Pet", "Problem", "Visit"].map((name) => { const note = notes.find(([key]) => key === name); return <div key={name}><dt>{name}</dt><dd>{note ? <span>{note[1]}</span> : "Not asked yet"}</dd></div>; })}</dl>
        <button type="button" onClick={start}>Play the call again</button>
      </div>
    </Scene>
  );
}

const PACK = 480, POST = 60;
function Checkout() {
  const [state, setState] = useState<State>("idle"), [card, setCard] = useState<"good" | "bad">("good"), [result, setResult] = useState<"paid" | "declined">(), play = useScript();
  const pay = (which = card) => play(async (wait) => {
    setResult(undefined); setState("working"); await wait(1700);
    if (which === "bad") { setState("error"); setResult("declined"); return; }
    setState("done"); setResult("paid"); await wait(2600); setState("idle");
  });
  return (
    <Scene id="checkout" use="A checkout that says when you’ve paid" onSeen={() => pay()}>
      <div className="checkout">
        <div className="order">
          <h3>Second flush, 250 g</h3>
          <p>Picked in June. Malty, with a little honey at the end.</p>
          <fieldset><legend>Card</legend>{([["good", "Ending 4242"], ["bad", "Ending 0002, will be declined"]] as const).map(([key, text]) => <label key={key}><input type="radio" name="card" checked={card === key} onChange={() => { setCard(key); setResult(undefined); if (state !== "working") setState("idle"); }} />{text}</label>)}</fieldset>
          <button type="button" className="pay" disabled={state === "working"} onClick={() => pay()}>{state === "working" ? "Paying" : result === "paid" ? "Paid. Order again" : result === "declined" ? "Try again" : `Pay Rs ${PACK + POST}`}</button>
          <p role="status" className="pay-note">{result === "declined" ? "Your bank said no. Nothing was charged. Pick another card." : ""}</p>
        </div>
        <div className="printer">
          <div className="printer-mark"><Moodmark svg={BRANDS.tea.svg} label={BRANDS.tea.name} size={300} state={state} style={{ width: "100%", height: "100%" }} /></div>
          <div className="slot" />
          <div className="paper-window"><div className="paper" data-out={result === "paid" || undefined} aria-hidden={result !== "paid"}>
            <strong>{BRANDS.tea.name}</strong>
            <p><span>Second flush, 250 g</span><span>{PACK}</span></p><p><span>Post</span><span>{POST}</span></p><p className="total"><span>Paid</span><span>Rs {PACK + POST}</span></p>
            <small>Leaves the garden on Friday</small>
          </div></div>
        </div>
      </div>
    </Scene>
  );
}

const SHOTS = {
  soon: { button: "Starting soon", state: "idle", title: "Starting soon", line: "Get a drink. We go in at eight." },
  live: { button: "Talking", state: "listening", title: "Night walk, part 4", line: "Do not open the third door." },
  muted: { button: "Mic muted", state: "error", title: "Mic’s off", line: "I’m still talking. Sorry." },
  back: { button: "Be right back", state: "thinking", title: "Back in a minute", line: "The kettle is on." },
} as const satisfies Record<string, { button: string; state: State; title: string; line: string }>;
type Shot = keyof typeof SHOTS;

function Stream() {
  const [shot, setShot] = useState<Shot>("soon"), play = useScript(), { state, title, line } = SHOTS[shot];
  return (
    <Scene id="stream" use="A stream host who never leaves the screen" onSeen={() => play(async (wait) => { for (const next of ["live", "muted", "live"] as const) { await wait(1900); setShot(next); } })}>
      <div className="stream" data-shot={shot}>
        <svg className="woods" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden>
          <circle cx="1180" cy="250" r="150" fill="#f6d9a8" />
          <path fill="#2b6a78" d="M0 560 170 430l120 90 190-190 170 170 130-80 190 150 180-120 170 110 280-160v500H0z" />
          <path fill="#164653" d="M0 700c220-90 420-60 640-10s520 60 960-60v270H0z" />
          <g fill="#0b2c37">{[[60, 1], [190, 1.35], [380, 0.8], [1090, 0.9], [1320, 1.5], [1480, 1.15]].map(([x, s]) => <path key={x} transform={`translate(${x} 830) scale(${s})`} d="M0-330 62-200H36l50 90H54L108 0H12v50h-24V0h-96l54-110h-32l50-90h-26z" />)}<path d="M0 800c300-50 520 20 800 10s500-60 800-10v100H0z" /></g>
        </svg>
        <div className="stream-mark"><Moodmark svg={BRANDS.stream.svg} label={BRANDS.stream.name} size={460} state={state} style={{ width: "100%", height: "100%" }} /></div>
        <div className="stream-text" aria-live="polite"><h3 key={title}>{title}</h3><p>{line}</p></div>
        <div className="shots" role="group" aria-label="Stream scene">{(Object.keys(SHOTS) as Shot[]).map((key) => <button key={key} type="button" aria-pressed={key === shot} onClick={() => play(async () => setShot(key))}>{SHOTS[key].button}</button>)}</div>
      </div>
    </Scene>
  );
}

const TRACKS: [string, string, number][] = [["Kitchen demo, take 3", "2:41", 3], ["Rain on the van roof", "8:12", 7], ["Chorus idea, hummed", "0:19", 5], ["Bass, first good one", "3:55", 2], ["Mum’s piano", "4:30", 9]];
const wave = (seed: number) => Array.from({ length: 44 }, (_, i) => 0.18 + 0.82 * Math.abs(Math.sin(i * 0.37 * seed + seed) * Math.cos(i * 0.11 + seed)));

function Startup() {
  const [round, setRound] = useState(0), [ready, setReady] = useState(false), [note, setNote] = useState("Opening your tapes"), mark = useRef<HTMLSpanElement>(null), play = useScript();
  const open = () => play(async (wait) => { setReady(false); setRound((n) => n + 1); setNote("Opening your tapes"); await wait(1300); setNote("Finding your microphone"); await wait(1200); setReady(true); });
  return (
    <Scene id="startup" use="A desktop app that opens with its logo" onSeen={open}>
      <div className="startup">
        <div className="window">
          <header><i /><i /><i /><span ref={mark} className="window-mark"><Moodmark svg={BRANDS.tape.svg} label={BRANDS.tape.name} size={48} /></span><strong>{BRANDS.tape.name}</strong><button type="button" onClick={open}>Restart app</button></header>
          <ul>{TRACKS.map(([name, time, seed]) => <li key={name}><span>{name}</span><svg viewBox="0 0 264 40" preserveAspectRatio="none" aria-hidden>{wave(seed).map((v, i) => <rect key={i} x={i * 6} y={20 - v * 18} width="3" height={v * 36} rx="1.5" />)}</svg><time>{time}</time></li>)}</ul>
          <SplashScreen key={round} className="in-window" logo={BRANDS.tape.svg} label={BRANDS.tape.name} ready={ready} landOn={mark} note={note} />
        </div>
      </div>
    </Scene>
  );
}

const ASKED = "Why are my monstera’s leaves going yellow?";
const ANSWER = "Most likely too much water. Push a finger into the soil: if it’s damp two knuckles down, leave it for a week. Snip off the yellow leaves so the plant stops feeding them.";

function Support() {
  const [open, setOpen] = useState(false), [asked, setAsked] = useState(ASKED), [status, setStatus] = useState<ReplyStatus>(), [note, setNote] = useState<string>(), [unread, setUnread] = useState(false), play = useScript();
  const ask = (text: string) => play(async (wait) => { setAsked(text); setOpen(true); setUnread(false); setStatus("thinking"); setNote("Thinking"); await wait(1500); setStatus("working"); setNote("Checking the care guide"); await wait(1600); setNote(undefined); setStatus("done"); setUnread(true); });
  const mood: State = status === "thinking" || status === "working" ? status : status === "done" && unread ? "done" : "idle";
  return (
    <Scene id="support" use="A help button that works while you read" onSeen={() => ask(ASKED)}>
      <div className="support">
        <div className="shop">
          <h3>Hard to kill, easy to love</h3>
          <p>Forty house plants that forgive you. Each one comes potted, watered and with a number to call when it sulks.</p>
          <button type="button" onClick={() => ask(ASKED)}>Ask about yellow leaves</button>
        </div>
        <div className="help">
          <div className="chat" data-open={open || undefined} inert={!open}>
            <p className="asked">{asked}</p>
            <AssistantMessage logo={BRANDS.plant.svg} label={BRANDS.plant.name} status={status ?? "thinking"} note={note}>{status === "done" && <p>{asked === ASKED ? ANSWER : "This is a sample chat, so I only know about yellow leaves. In your app, your own assistant answers here."}</p>}</AssistantMessage>
            <PromptBar logo={BRANDS.plant.svg} label={BRANDS.plant.name} placeholder="Ask about your plant" busy={status === "thinking" || status === "working"} onSend={ask} />
          </div>
          <button type="button" className="launcher" aria-expanded={open} aria-label={open ? "Close help" : "Open help"} onClick={() => { setOpen(!open); setUnread(false); if (!open && !status) ask(ASKED); }}><Moodmark svg={BRANDS.plant.svg} label={BRANDS.plant.name} size={120} state={mood} shadow={false} /></button>
        </div>
      </div>
    </Scene>
  );
}

createRoot(document.getElementById("marks")!).render(Object.values(BRANDS).map(({ name, svg }) => <Moodmark key={name} svg={svg} label={name} size={132} />));
createRoot(document.getElementById("app")!).render(<><Booking /><Stream /><Checkout /><Call /><Startup /><Support /></>);
