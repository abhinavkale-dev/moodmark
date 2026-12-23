"use client";

import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { Moodmark, type State } from "moodmark/react";
import "./styles.css";

export interface AgentStep {
  id: string;
  label: string;
  /** Result or progress, such as "3 files changed". */
  detail?: string;
  status: "waiting" | "thinking" | "working" | "done" | "error";
}

export interface AgentRunProps extends ComponentProps<"ol"> {
  logo: string;
  label: string;
  steps: AgentStep[];
}

/** An agent's steps, with one logo that walks down the list as the work moves on. */
export function AgentRun({ logo, label, steps, className = "", ...props }: AgentRunProps) {
  const list = useRef<HTMLOListElement>(null), [spot, setSpot] = useState<{ y: number; length: number }>();
  const live = steps.findIndex((step) => step.status !== "done" && step.status !== "waiting");
  const finished = steps.every((step) => step.status === "done");
  const at = live >= 0 ? live : Math.max(0, steps.filter((step) => step.status === "done").length - 1);
  const mood: State = live >= 0 ? (steps[live].status as State) : finished ? "done" : "idle";

  useLayoutEffect(() => {
    const element = list.current!;
    const measure = () => { const rows = element.querySelectorAll<HTMLElement>("[data-step]"), first = rows[0]?.offsetTop ?? 0; setSpot({ y: rows[at]?.offsetTop ?? 0, length: (rows[rows.length - 1]?.offsetTop ?? 0) - first }); };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [at, steps.length]);

  return (
    <ol ref={list} className={`mm-run ${className}`} {...props}>
      <li role="presentation" className="mm-run-rail" style={{ height: spot?.length ?? 0 }}><i style={{ transform: `scaleY(${spot?.length ? spot.y / spot.length : 0})` }} /></li>
      <li role="presentation" className="mm-run-logo" data-placed={spot ? "" : undefined} style={{ transform: `translateY(${spot?.y ?? 0}px)` }}><Moodmark svg={logo} label={label} state={mood} size={44} /></li>
      {steps.map((step, i) => (
        <li key={step.id} data-step data-status={step.status} aria-current={i === live ? "step" : undefined}>
          <span className="mm-run-dot" data-hidden={i === at || undefined}>{step.status === "done" && <svg viewBox="0 0 24 24" role="img" aria-label="Done"><path pathLength={1} d="M20 6 9 17l-5-5" /></svg>}</span>
          <span>{step.label}</span>
          {step.detail && <small key={step.detail}>{step.detail}</small>}
        </li>
      ))}
    </ol>
  );
}
