"use client";

import type { ComponentProps } from "react";
import { Moodmark, type State } from "moodmark/react";
import "./styles.css";

export type ReplyStatus = "thinking" | "working" | "writing" | "done" | "error";

const MOOD: Record<ReplyStatus, State> = { thinking: "thinking", working: "working", writing: "idle", done: "done", error: "error" };

export interface AssistantMessageProps extends ComponentProps<"div"> {
  logo: string;
  label: string;
  /** Leave out for older messages: they show the still logo. */
  status?: ReplyStatus;
  /** What is happening now, such as "Reading 14 files". */
  note?: string;
  onRetry?: () => void;
}

/** An AI reply whose logo thinks, works and finishes with it. */
export function AssistantMessage({ logo, label, status, note, onRetry, children, className = "", ...props }: AssistantMessageProps) {
  const still = logo.trimStart().startsWith("<") ? `data:image/svg+xml,${encodeURIComponent(logo)}` : logo;
  return (
    <div className={`mm-reply ${className}`} {...props}>
      {status ? <Moodmark svg={logo} label={label} state={MOOD[status]} size={44} /> : <img src={still} alt={label} width={30} height={30} />}
      <div className="mm-reply-body">
        <p className="mm-note" role="status">{note && <span key={note}>{note}</span>}</p>
        {children}
        {status === "error" && onRetry && <button type="button" className="mm-button" onClick={onRetry}>Try again</button>}
      </div>
    </div>
  );
}
