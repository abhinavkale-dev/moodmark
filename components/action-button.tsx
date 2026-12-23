"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Moodmark, type State } from "moodmark/react";
import "./styles.css";

type Phase = "idle" | "working" | "done" | "error";

export interface ActionButtonProps extends Omit<ComponentProps<"button">, "onClick" | "children"> {
  logo: string;
  label: string;
  /** Runs on click. The button follows the promise. */
  onAction: () => Promise<unknown>;
  children: string;
  working?: string;
  done?: string;
  error?: string;
}

/** A button that shows its own progress and result. It never changes width. */
export function ActionButton({ logo, label, onAction, children, working = "Working", done = "Done", error = "Try again", className = "", ...props }: ActionButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle"), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (phase !== "done") return;
    const reset = setTimeout(() => setPhase("idle"), 2600);
    return () => clearTimeout(reset);
  }, [phase]);

  const run = async () => {
    if (phase === "working") return;
    setPhase("working");
    let next: Phase = "done";
    try { await onAction(); } catch { next = "error"; }
    if (mounted.current) setPhase(next);
  };
  const texts: Record<Phase, string> = { idle: children, working, done, error };

  return (
    <button type="button" className={`mm-action ${className}`} aria-disabled={phase === "working"} aria-label={texts[phase]} onClick={run} {...props}>
      <Moodmark svg={logo} label={label} size={36} state={phase as State} />
      <span className="mm-swap" aria-hidden>{(Object.keys(texts) as Phase[]).map((key) => <span key={key} data-on={key === phase || undefined}>{texts[key]}</span>)}</span>
      <span className="mm-hidden" role="status">{phase !== "idle" && texts[phase]}</span>
    </button>
  );
}
