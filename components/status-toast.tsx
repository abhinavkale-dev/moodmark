"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Moodmark, type State } from "moodmark/react";
import "./styles.css";

export interface StatusToastProps extends Omit<ComponentProps<"div">, "title"> {
  logo: string;
  label: string;
  open: boolean;
  status: Extract<State, "working" | "done" | "error">;
  title: string;
  detail?: string;
  /** Called by the close button, and by itself 4 seconds after "done". */
  onClose: () => void;
  onRetry?: () => void;
}

/** One message that follows a job from start to finish. */
export function StatusToast({ logo, label, open, status, title, detail, onClose, onRetry, className = "", ...props }: StatusToastProps) {
  const [mounted, setMounted] = useState(open), box = useRef<HTMLDivElement>(null), pointed = useRef(false), close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => { if (open) { pointed.current = false; setMounted(true); return; } const leave = setTimeout(() => setMounted(false), 200); return () => clearTimeout(leave); }, [open]);
  useEffect(() => {
    if (!open || status !== "done") return;
    let waited = 0; // starts over while someone points at it or tabs into it
    const timer = setInterval(() => { waited = pointed.current || box.current?.matches(":focus-within") ? 0 : waited + 250; if (waited >= 4000) { clearInterval(timer); close.current(); } }, 250);
    return () => clearInterval(timer);
  }, [open, status]);

  if (!mounted) return null;
  return (
    <div ref={box} className={`mm-toast ${className}`} data-open={open || undefined} inert={!open} onPointerEnter={() => { pointed.current = true; }} onPointerLeave={() => { pointed.current = false; }} {...props}>
      <Moodmark svg={logo} label={label} size={44} state={status} />
      <div role="status"><strong>{title}</strong>{detail && <span>{detail}</span>}</div>
      {status === "error" && onRetry && <button type="button" className="mm-button" onClick={onRetry}>Try again</button>}
      <button type="button" className="mm-close" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg></button>
    </div>
  );
}
