import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { LogoGame } from "../components/logo-game";
import { MISO } from "./characters";
import { colorsFor, forget, recall, takeLogo, type Own } from "./own";

function Game() {
  const [own, setOwn] = useState<Own | undefined>(recall), [say, setSay] = useState(""), give = useRef<HTMLButtonElement>(null), who = own ?? MISO;
  const paint = async (svg: string) => { const { bg, ink } = await colorsFor(svg); document.body.style.setProperty("--bg", bg); document.body.style.setProperty("--ink", ink); };
  useEffect(() => { takeLogo(give.current!, document.body, async (next) => { await paint(next.svg); setOwn(next); setSay(""); }, setSay); }, []);
  useEffect(() => { void paint(who.svg).catch(() => { forget(); setOwn(undefined); }); }, [who.svg]);
  return (
    <>
      <LogoGame logo={who.svg} label={who.name} />
      <div className="controls"><button type="button" ref={give}>Run with your logo</button>{own && <button type="button" onClick={() => { forget(); setOwn(undefined); }}>Back to ours</button>}</div>
      <p role="status" id="say">{say}</p>
    </>
  );
}

createRoot(document.querySelector("#root")!).render(<Game />);
