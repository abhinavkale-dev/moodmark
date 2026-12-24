import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { State } from "moodmark/react";
import { BROWSER, DATABASE, SERVER } from "./characters";
import { cart, livery, place, stopX } from "./films";
import { drawScene, pace } from "./scene";
import { useScript } from "./script";
import { PALETTES } from "./templates";
import { shape } from "./things";
import { frameOf, height, lineZ, person, rnd, valley } from "./valley";
import { ease } from "../src/motion";

const LIMIT = 900, REST = { browser: "Waiting for you", server: "Ready", database: "Ready" };
type Id = keyof typeof REST;
interface Travel { from: Id; to: Id; failed?: boolean }

const PARTS = [BROWSER, SERVER, DATABASE], TRIP = 1100, WEAR = livery(PALETTES[0]!), order = (id: Id) => PARTS.findIndex((part) => part.id === id);
const LETTER = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 36"><rect x="1" y="1" width="46" height="34" rx="4" fill="${color}"/><path fill="none" stroke="#16181d" stroke-width="3" stroke-linejoin="round" d="m3 5 21 16L45 5"/></svg>`, GOOD = LETTER("#fff3dc"), BAD = LETTER("#ff5a3c");
interface Now { travel?: Travel; states: State[]; visitors: number }
/** The three parts as places in the valley, with a cart that carries each message. */
function Place(now: Now) {
  const ref = useRef<HTMLCanvasElement>(null), latest = useRef(now), dirty = useRef(true);
  latest.current = now; dirty.current = true;
  useEffect(() => {
    const canvas = ref.current!, g = canvas.getContext("2d")!, still = matchMedia("(prefers-reduced-motion: reduce)").matches, speed = pace(), since = PARTS.map(() => ({ state: "idle" as State, at: 0 }));
    let frame = 0, seen = true, trip: Travel | undefined, left = 0, x = stopX(0), look = 0, eye = NaN;
    PARTS.forEach((part) => void shape(part.svg)); void shape(GOOD); void shape(BAD);
    const watch = new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; }); watch.observe(canvas);
    const draw = (ms: number) => {
      frame = requestAnimationFrame(draw);
      if (!seen || (still && !dirty.current)) return;
      if (!still && !dirty.current) speed.tick(ms);
      const t = still ? 1 : ms / 1000, { travel, states, visitors } = latest.current, wide = canvas.clientWidth, ratio = wide > 700 ? 2 : 1.15, k = Math.min(devicePixelRatio, speed.side() / wide), W = Math.round(wide * k), H = Math.round((wide / ratio) * k);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      states.forEach((state, i) => { if (since[i]!.state !== state) { since[i] = { state, at: still ? -9 : t }; if (state === "error") look = i; } });
      if (travel !== trip) { trip = travel; left = t; if (trip) look = order(trip.to); }
      if (trip) x = stopX(order(trip.from)) + (stopX(order(trip.to)) - stopX(order(trip.from))) * (still ? 1 : ease((t - left) / (TRIP / 1000)));
      // A phone can't show all three at once, so it follows what's happening.
      const aim = ratio > 1.5 ? stopX(1) : trip ? x : stopX(look); eye = still || Number.isNaN(eye) ? aim : eye + (aim - eye) * 0.07;
      const middle = stopX(1), people = Math.round(visitors / 18), rush = Math.max(0, (visitors - 400) / 600);
      const crowd = Array.from({ length: people }, (_, i) => { const px = middle + (i % 2 ? 1 : -1) * (2.9 + rnd(i) * 1.9), pz = lineZ(middle) - 6.6 + rnd(i + 0.5) * 4.6; return person(px, height(px, pz), pz, i, t, rush * (0.4 + rnd(i + 0.2) * 0.6)); }).flat();
      dirty.current = !drawScene(g, { w: W, h: H, length: 1, poster: 0, needs: [], at: () => ({ world: valley({ t, reach: 26, sheep: 5, shot: frameOf(ratio, [eye - 0.6 + 0.4 * Math.sin(t * 0.3), 3.1, lineZ(eye) - 2], ratio > 1.5 ? 30 : 11.5, 9, 0.08 * Math.sin(t * 0.21), 0.24), pieces: [...crowd, ...cart(x - 3.7, trip ? (trip.failed ? BAD : GOOD) : undefined, WEAR, t), ...place(PARTS.map((part) => ({ thing: part, name: part.name })), WEAR, t, (i) => (states[i] === "idle" ? -1 : t - since[i]!.at), (i) => (states[i] === "error" ? t - since[i]!.at + 0.01 : 0))] }) }) }, t, false);
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
  }, []);
  return <canvas ref={ref} className="place" role="img" aria-label="A valley with a railway. A cart carries messages between a browser, a server and a database." />;
}

function Explain() {
  const [visitors, setVisitors] = useState(40), [broken, setBroken] = useState({ server: false, database: false });
  const [act, setAct] = useState<Partial<Record<Id, [State, string]>>>({}), [travel, setTravel] = useState<Travel>(), [story, setStory] = useState("Press “Open a page” and watch what happens."), play = useScript();
  const crowded = visitors > LIMIT, down = { server: broken.server || crowded, database: broken.database };

  const send = async (wait: (ms: number) => Promise<void>, from: Id, to: Id, failed = false) => { setTravel({ from, to, failed }); await wait(TRIP); setTravel(undefined); };
  const open = () => play(async (wait) => {
    setTravel(undefined); setAct({ browser: ["working", "Asking"] }); setStory("Your browser asks the server for the page.");
    await wait(500); await send(wait, "browser", "server");
    if (down.server) {
      setStory("Nobody answers. The browser waits, then gives up."); await wait(1500);
      setAct({ browser: ["error", "No answer"] }); setStory(crowded ? "There are too many visitors, so the server fell over." : "The server is down, so there is no page."); return;
    }
    setAct({ browser: ["thinking", "Waiting"], server: ["thinking", "Reading the request"] }); setStory("The server works out what you want. It needs some data."); await wait(1500);
    await send(wait, "server", "database");
    if (down.database) {
      setStory("The database doesn’t answer."); await wait(1200);
      setAct({ browser: ["thinking", "Waiting"], server: ["worried", "Can’t get the data"] }); await wait(1300); await send(wait, "server", "browser", true);
      setAct({ browser: ["error", "Error 500"], server: ["worried", "Can’t get the data"] }); setStory("The server is fine, but it has nothing to show. That is an error 500."); return;
    }
    setAct({ browser: ["thinking", "Waiting"], server: ["thinking", "Waiting"], database: ["working", "Looking it up"] }); setStory("The database finds the right rows."); await wait(1500);
    await send(wait, "database", "server");
    setAct({ browser: ["thinking", "Waiting"], server: ["working", "Building the page"], database: ["done", "Found it"] }); setStory("The server turns them into a page."); await wait(1600);
    await send(wait, "server", "browser");
    setAct({ browser: ["done", "Here’s your page"], server: ["done", "Sent"] }); setStory("The page is on your screen. In real life this takes less than a second."); await wait(2600); setAct({});
  });
  // Whatever was on its way no longer matters once a part breaks or comes back.
  const change = (next: () => void, says: string) => play(async () => { setTravel(undefined); setAct({}); next(); setStory(says); });
  useEffect(() => { if (crowded) change(() => {}, "Too many visitors at once. The server falls over."); }, [crowded]);

  const strain = visitors > 400;
  const show = (id: Id): [State, string] => id !== "browser" && down[id] ? ["error", id === "server" && crowded ? "Overloaded" : "Down"] : act[id] ?? (id === "server" && strain ? ["worried", "Getting busy"] : ["idle", REST[id]]);
  return (
    <>
      <div className="scene">
        <Place travel={travel} visitors={visitors} states={PARTS.map((part) => show(part.id)[0])} />
        <p className="story" role="status">{story}</p>
      </div>
      <dl className="parts">{PARTS.map(({ id, name }) => { const [state, note] = show(id); return <div key={id} data-part={id} data-state={state}><dt>{name}</dt><dd>{note}</dd></div>; })}</dl>
      <div className="controls">
        <button type="button" className="go" onClick={open}>Open a page</button>
        <button type="button" onClick={() => change(() => setBroken((b) => ({ ...b, server: !b.server })), broken.server ? "The server is back." : "The server is down. Try opening a page now.")}>{broken.server ? "Fix the server" : "Break the server"}</button>
        <button type="button" onClick={() => change(() => setBroken((b) => ({ ...b, database: !b.database })), broken.database ? "The database is back." : "The database is down. Try opening a page now.")}>{broken.database ? "Fix the database" : "Break the database"}</button>
      </div>
      <label className="visitors"><span>Visitors right now <output>{visitors.toLocaleString("en")}</output></span><input type="range" min={1} max={1000} value={visitors} onChange={(event) => setVisitors(Number(event.target.value))} /></label>
    </>
  );
}

createRoot(document.querySelector("#root")!).render(<Explain />);
