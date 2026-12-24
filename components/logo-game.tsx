"use client";

import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import { moodmark, type Moodmark } from "moodmark";
import "./styles.css";

const BUG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="none" stroke="#2b2430" stroke-width="4" stroke-linecap="round" d="M9 22 4 17M8 31H2M10 39l-5 5M39 22l5-5M40 31h6M38 39l5 5M19 9l-4-6M29 9l4-6"/><circle cx="24" cy="14" r="9" fill="#2b2430"/><ellipse cx="24" cy="30" rx="15" ry="15" fill="#e8433a"/><path stroke="#2b2430" stroke-width="3" d="M24 16v29"/><g fill="#2b2430"><circle cx="16" cy="26" r="3"/><circle cx="32" cy="26" r="3"/><circle cx="17" cy="36" r="3"/><circle cx="31" cy="36" r="3"/></g></svg>';
const CONE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#ff7a1f" d="M21 4h6l11 35H10z"/><path fill="#fff" d="M17.500 16h13l3.500 11H14z"/><rect x="4" y="37" width="40" height="8" rx="3" fill="#ff7a1f"/></svg>';

const BEST = "moodmark-best", GRAVITY = 3100, JUMP = 960, STEP = 1 / 120;
const readBest = () => { try { return Number(localStorage.getItem(BEST)) || 0; } catch { return 0; } };
const saveBest = (metres: number) => { try { localStorage.setItem(BEST, String(metres)); } catch { /* storage is blocked, so the best run lasts until reload */ } };

export interface LogoGameProps extends Omit<ComponentProps<"div">, "children" | "onError"> {
  /** SVG markup, or the URL of an SVG file. This is the runner. */
  logo: string;
  label: string;
  /** SVGs to jump over. Default: a bug and a traffic cone. */
  obstacles?: [string, ...string[]];
  /** Called after each run. */
  onEnd?: (metres: number) => void;
  /** Called when the logo can't be read. Default: logs the error. */
  onError?: (error: Error) => void;
}

/** A small running game for a 404 or offline page. The runner is your logo. */
export function LogoGame({ logo, label, obstacles, onEnd, onError, className = "", ...props }: LogoGameProps) {
  const [phase, setPhase] = useState<"ready" | "running" | "over">("ready"), [result, setResult] = useState({ metres: 0, best: 0, record: false });
  const field = useRef<HTMLDivElement>(null), runner = useRef<HTMLDivElement>(null), shade = useRef<HTMLElement>(null), ground = useRef<HTMLElement>(null), score = useRef<HTMLSpanElement>(null), button = useRef<HTMLButtonElement>(null);
  const mark = useRef<Moodmark>(null), press = useRef(() => {}), stop = useRef(() => {}), latest = useRef({ onEnd, onError }), [first, second = first] = obstacles ?? [BUG, CONE];
  useEffect(() => { latest.current = { onEnd, onError }; });

  useEffect(() => {
    const player = moodmark(runner.current!.querySelector("canvas")!, logo, { label, shadow: false, follow: false });
    mark.current = player;
    player.ready.catch((error: Error) => { if (mark.current === player) (latest.current.onError ?? console.error)(error); });
    return () => { stop.current(); mark.current = null; player.destroy(); setPhase("ready"); };
  }, [logo, label]);

  useEffect(() => {
    const marks = [...field.current!.querySelectorAll<HTMLCanvasElement>("[data-block] canvas")].map((canvas, i) => moodmark(canvas, i % 2 ? second! : first!, { shadow: false, follow: false }));
    return () => { for (const block of marks) block.destroy(); };
  }, [first, second]);

  const start = useCallback(() => {
    stop.current();
    const area = field.current!, blocks = [...area.querySelectorAll<HTMLElement>("[data-block]")].map((el) => ({ el, x: -999 }));
    const width = area.clientWidth, size = runner.current!.clientWidth, block = blocks[0]!.el.clientWidth, left = runner.current!.offsetLeft, base = Math.min(430, Math.max(290, width * 0.5));
    let y = 0, up = 0, far = 0, next = width * 0.25, turn = 0, wanted = 0, clock = 0, last = 0, spare = 0, frame = 0;
    const place = () => {
      runner.current!.style.transform = `translateY(${-y}px)`;
      shade.current!.style.transform = `scale(${1 - y / 320})`;
      ground.current!.style.transform = `translateX(${-(far % 96)}px)`;
      for (const { el, x } of blocks) el.style.transform = `translateX(${x}px)`;
      score.current!.textContent = `${Math.floor(far / 40)} m`;
    };
    // Leans into the run, tips back on the way up and forward on the way down.
    mark.current!.set("idle");
    mark.current!.play((t) => (y > 0 ? { yaw: 0.45, roll: up / 3800, sy: 1.06, sx: 0.96 } : { yaw: 0.45, roll: -0.09 + 0.05 * Math.sin(t * 13), y: 0.03 * Math.abs(Math.sin(t * 13)), sy: 1 - 0.05 * Math.cos(t * 26) }), 1e9);

    const step = () => {
      const speed = Math.min(base * 2, base + far / 45);
      clock += STEP; far += speed * STEP; next -= speed * STEP;
      if (!y && wanted > clock) { up = JUMP; wanted = 0; }
      if (y || up) { up -= GRAVITY * STEP; y += up * STEP; if (y <= 0) y = up = 0; }
      for (const one of blocks) {
        one.x -= speed * STEP;
        // Only the middle of each drawing counts, so a near miss is a miss.
        const gap = Math.abs(one.x + block / 2 - (left + size / 2));
        if (gap < size * 0.2 + block * 0.27 && y < block * 0.6) return true;
      }
      if (next <= 0) {
        const free = blocks[turn++ % blocks.length]!;
        free.x = width + 20;
        next = speed * (0.95 + Math.random() * 0.9);
      }
      return false;
    };
    const run = (time: number) => {
      spare += last ? Math.min(0.05, (time - last) / 1000) : 0; // a hidden tab pauses the run
      last = time;
      let hit = false;
      while (spare >= STEP && !hit) { spare -= STEP; hit = step(); }
      place();
      if (!hit) { frame = requestAnimationFrame(run); return; }
      const metres = Math.floor(far / 40), old = readBest(), record = metres > old;
      if (record) saveBest(metres);
      press.current = () => {};
      mark.current!.set("error");
      runner.current!.style.transform = "";
      shade.current!.style.transform = "";
      const cheer = record ? setTimeout(() => mark.current?.set("done"), 1100) : 0;
      stop.current = () => clearTimeout(cheer);
      setResult({ metres, best: Math.max(metres, old), record });
      setPhase("over");
      latest.current.onEnd?.(metres);
    };
    press.current = () => { wanted = clock + 0.13; }; // a press just before landing still counts
    stop.current = () => { cancelAnimationFrame(frame); press.current = () => {}; };
    place();
    frame = requestAnimationFrame(run);
    setPhase("running");
  }, []);

  useEffect(() => {
    if (phase !== "running") {
      if (phase === "ready") return;
      // Someone still hammering the space bar shouldn't start again by accident.
      const calm = setTimeout(() => button.current?.focus({ preventScroll: true }), 500);
      return () => clearTimeout(calm);
    }
    const jump = (event: KeyboardEvent) => { if (event.code !== "Space" && event.code !== "ArrowUp") return; event.preventDefault(); if (!event.repeat) press.current(); };
    addEventListener("keydown", jump);
    return () => removeEventListener("keydown", jump);
  }, [phase]);

  return (
    <div ref={field} className={`mm-game ${className}`} data-phase={phase} onPointerDown={() => press.current()} {...props}>
      <span ref={score} className="mm-game-score" aria-hidden />
      <div className="mm-game-ground" aria-hidden><i ref={ground} /></div>
      <i ref={shade} className="mm-game-shade" aria-hidden />
      {[0, 1, 2, 3].map((i) => <div key={i} data-block aria-hidden><canvas /></div>)}
      <div ref={runner} className="mm-game-runner"><canvas /></div>
      {phase !== "running" && (
        <div className="mm-game-menu">
          <p role="status">{phase === "ready" ? "Tap or press space to jump." : result.record ? `${result.metres} m. That’s your best yet.` : `${result.metres} m. Your best is ${result.best} m.`}</p>
          <button ref={button} type="button" className="mm-button mm-primary" onClick={start}>{phase === "ready" ? "Play" : "Play again"}</button>
        </div>
      )}
    </div>
  );
}
