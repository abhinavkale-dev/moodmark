import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { LogoGame } from "../components/logo-game";
import { colorsFor, recall } from "./own";
import { emoji, fontsReady, pickThing, picture } from "./picker";
import { thing, type Thing } from "./things";

await fontsReady;
const RUNNERS = [thing("Shoe"), emoji("🐈"), thing("Coffee"), emoji("🍕"), thing("Rocket"), emoji("🦖")];

function Game() {
  const [who, setWho] = useState<Thing>(() => recall() ?? RUNNERS[0]!), [say, setSay] = useState(""), mine = !RUNNERS.includes(who);
  useEffect(() => {
    let live = true;
    void colorsFor(who.svg).then(({ bg, ink }) => { if (!live) return; document.body.style.setProperty("--bg", bg); document.body.style.setProperty("--ink", ink); setSay(""); }, () => { if (live) { setWho(RUNNERS[0]!); setSay("That one couldn’t be made solid, so the shoe is back."); } });
    return () => { live = false; };
  }, [who]);
  return (
    <>
      <LogoGame logo={who.svg} label={who.name} />
      <div className="controls" role="group" aria-label="Who runs">
        {RUNNERS.map((one) => <button key={one.name} type="button" aria-label={one.name} aria-pressed={who === one} onClick={() => setWho(one)} dangerouslySetInnerHTML={{ __html: picture(one.svg).outerHTML }} />)}
        {mine && <button type="button" aria-label={who.name} aria-pressed dangerouslySetInnerHTML={{ __html: picture(who.svg).outerHTML }} />}
        <button type="button" className="any" onClick={() => pickThing("Who runs?", setWho)}>Anything else</button>
      </div>
      <p role="status" id="say">{say}</p>
    </>
  );
}

createRoot(document.querySelector("#root")!).render(<Game />);
