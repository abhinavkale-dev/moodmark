"use client";

import { useEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from "react";
import { Moodmark } from "moodmark/react";
import "./styles.css";

export interface PromptBarProps extends Omit<ComponentProps<"form">, "onSubmit"> {
  logo: string;
  label: string;
  placeholder?: string;
  /** True while a reply is on its way. */
  busy?: boolean;
  onSend: (text: string) => void;
  onStop?: () => void;
}

/** A chat box whose logo perks up with every key you press. */
export function PromptBar({ logo, label, placeholder = "Ask anything", busy = false, onSend, onStop, className = "", ...props }: PromptBarProps) {
  const [text, setText] = useState(""), [typing, setTyping] = useState(false), lastKey = useRef(0);

  useEffect(() => {
    if (!typing) return;
    const rest = setTimeout(() => setTyping(false), 900);
    return () => clearTimeout(rest);
  }, [typing, text]);

  const send = () => { if (busy || !text.trim()) return; onSend(text.trim()); setText(""); setTyping(false); };
  const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); } };

  return (
    <form className={`mm-prompt ${className}`} onSubmit={(event) => { event.preventDefault(); send(); }} {...props}>
      <Moodmark svg={logo} label={label} size={40} state={typing ? "listening" : "idle"} level={() => Math.exp((lastKey.current - performance.now()) / 160)} />
      <textarea rows={1} value={text} placeholder={placeholder} aria-label={placeholder} onKeyDown={onKeyDown} onChange={(event) => { setText(event.target.value); setTyping(true); lastKey.current = performance.now(); }} />
      {busy && onStop
        ? <button type="button" className="mm-send" aria-label="Stop" onClick={onStop}><svg viewBox="0 0 24 24" aria-hidden><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none" /></svg></button>
        : <button type="submit" className="mm-send" aria-label="Send" disabled={busy || !text.trim()}><svg viewBox="0 0 24 24" aria-hidden><path d="m5 12 7-7 7 7M12 19V5" /></svg></button>}
    </form>
  );
}
