"use client";

import type { ComponentProps } from "react";
import { Moodmark, type State } from "moodmark/react";
import "./styles.css";

export type ReplyStatus = "thinking" | "working" | "asking" | "writing" | "done" | "error" | "resting";

export const MOOD: Record<ReplyStatus, State> = { thinking: "thinking", working: "working", asking: "worried", writing: "idle", done: "done", error: "error", resting: "idle" };

export interface AssistantMessageProps extends ComponentProps<"div"> {
  logo: string;
  label: string;
  /** Leave out for older messages: they show the still logo. */
  status?: ReplyStatus;
  /** What is happening now, such as "Reading 14 files". */
  note?: string;
  /** How fast the words arrive, from 0 to 1. The logo talks along while writing. */
  level?: () => number;
  onRetry?: () => void;
}

/** An AI reply whose logo thinks, works and finishes with it. */
export function AssistantMessage({ logo, label, status, note, level, onRetry, children, className = "", ...props }: AssistantMessageProps) {
  const still = logo.trimStart().startsWith("<") ? `data:image/svg+xml,${encodeURIComponent(logo)}` : logo;
  return (
    <div className={`mm-reply ${className}`} {...props}>
      {status ? <Moodmark svg={logo} label={label} state={status === "writing" && level ? "talking" : MOOD[status]} level={level} size={44} /> : <img src={still} alt={label} width={30} height={30} />}
      <div className="mm-reply-body">
        {children}
        {/* Last, so a new note never pushes down words already being read. */}
        <p className={status === "asking" ? "mm-hidden" : "mm-note"} role="status">{note && <span key={note}>{note}</span>}</p>
        {status === "error" && onRetry && <button type="button" className="mm-button" onClick={onRetry}>Try again</button>}
      </div>
    </div>
  );
}
