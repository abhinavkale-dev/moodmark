import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { State } from "moodmark/react";
import { SystemMap, type SystemMapProps } from "../components/system-map";
import { BROWSER, DATABASE, SERVER } from "./characters";
import { useScript } from "./script";

const LIMIT = 900, REST = { browser: "Waiting for you", server: "Ready", database: "Ready" };
type Id = keyof typeof REST;

function Explain() {
  const [visitors, setVisitors] = useState(40), [broken, setBroken] = useState({ server: false, database: false });
  const [act, setAct] = useState<Partial<Record<Id, [State, string]>>>({}), [travel, setTravel] = useState<SystemMapProps["travel"]>(), [story, setStory] = useState("Press “Open a page” and watch what happens."), play = useScript();
  const crowded = visitors > LIMIT, down = { server: broken.server || crowded, database: broken.database };

  const send = async (wait: (ms: number) => Promise<void>, from: Id, to: Id, failed = false) => { setTravel({ from, to, failed }); await wait(720); setTravel(undefined); };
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

  const strain = Math.max(0, (visitors - 400) / (LIMIT - 400));
  const show = (id: Id): [State, string] => id !== "browser" && down[id] ? ["error", id === "server" && crowded ? "Overloaded" : "Down"] : act[id] ?? (id === "server" && strain > 0 ? ["worried", "Getting busy"] : ["idle", REST[id]]);
  return (
    <>
      <SystemMap travel={travel} parts={[BROWSER, SERVER, DATABASE].map((part) => { const [state, note] = show(part.id); return { id: part.id, name: part.name, logo: part.svg, state, note, level: worry(part.id, strain, down.database) }; })} />
      <p className="story" role="status">{story}</p>
      <div className="controls">
        <button type="button" className="go" onClick={open}>Open a page</button>
        <button type="button" onClick={() => change(() => setBroken((b) => ({ ...b, server: !b.server })), broken.server ? "The server is back." : "The server is down. Try opening a page now.")}>{broken.server ? "Fix the server" : "Break the server"}</button>
        <button type="button" onClick={() => change(() => setBroken((b) => ({ ...b, database: !b.database })), broken.database ? "The database is back." : "The database is down. Try opening a page now.")}>{broken.database ? "Fix the database" : "Break the database"}</button>
      </div>
      <label className="visitors"><span>Visitors right now <output>{visitors.toLocaleString("en")}</output></span><input type="range" min={1} max={1000} value={visitors} onChange={(event) => setVisitors(Number(event.target.value))} /></label>
    </>
  );
}
const worry = (part: Id, strain: number, database: boolean) => (part === "server" ? Math.max(0.35, strain, database ? 0.8 : 0) : undefined);

createRoot(document.querySelector("#root")!).render(<Explain />);
