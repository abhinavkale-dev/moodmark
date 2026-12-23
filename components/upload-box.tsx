"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type DragEvent } from "react";
import { Moodmark, type State } from "moodmark/react";
import "./styles.css";

type Phase = "empty" | "over" | "working" | "done" | "error";
const MOOD: Record<Phase, State> = { empty: "idle", over: "listening", working: "working", done: "done", error: "error" };

export interface UploadBoxProps extends Omit<ComponentProps<"div">, "children"> {
  logo: string;
  label: string;
  /** Filters the file picker only. Check dropped files in `onUpload`. */
  accept?: string;
  /** Upload the file. Call `progress` with 0 to 1. Stop when `signal` aborts. */
  onUpload: (file: File, options: { progress: (amount: number) => void; signal: AbortSignal }) => Promise<unknown>;
}

/** A drop area whose logo leans in when a file comes near, then carries it up. */
export function UploadBox({ logo, label, accept, onUpload, className = "", ...props }: UploadBoxProps) {
  const [phase, setPhase] = useState<Phase>("empty"), [file, setFile] = useState<File>(), [amount, setAmount] = useState(0);
  const id = useId(), abort = useRef<AbortController>(null), percent = Math.round(amount * 100);
  useEffect(() => () => abort.current?.abort(), []);

  const start = async (next: File | undefined) => {
    if (!next) return setPhase("empty");
    const control = (abort.current = new AbortController());
    setFile(next); setAmount(0); setPhase("working");
    try { await onUpload(next, { progress: (value) => { if (!control.signal.aborted) setAmount(value); }, signal: control.signal }); if (!control.signal.aborted) setPhase("done"); }
    catch { if (!control.signal.aborted) setPhase("error"); }
  };
  const cancel = () => { abort.current?.abort(); setPhase("empty"); };
  const busy = phase === "working";
  const drag = { onDragOver: (event: DragEvent) => { event.preventDefault(); if (!busy) setPhase("over"); }, onDragLeave: (event: DragEvent) => { if (!busy && !event.currentTarget.contains(event.relatedTarget as Node)) setPhase("empty"); }, onDrop: (event: DragEvent) => { event.preventDefault(); if (!busy) start(event.dataTransfer.files[0]); } };
  const title = { empty: "Drop a file here", over: "Let go to upload", working: `Uploading ${percent}%`, done: "Uploaded", error: "The upload failed" }[phase];

  return (
    <div className={`mm-upload ${className}`} data-phase={phase} {...drag} {...props}>
      <Moodmark svg={logo} label={label} size={112} state={MOOD[phase]} level={0.7} />
      <strong role="status" aria-label={busy ? "Uploading" : undefined}>{title}</strong>
      <span className="mm-upload-name">{phase === "empty" || phase === "over" ? "Or choose one from your device" : file?.name}</span>
      <div className="mm-bar" role="progressbar" aria-label="Upload progress" aria-valuenow={percent} hidden={!busy}><i style={{ transform: `scaleX(${amount})` }} /></div>
      <input id={id} className="mm-hidden" type="file" accept={accept} disabled={busy} onChange={(event) => { if (event.target.files?.[0]) start(event.target.files[0]); event.target.value = ""; }} />
      <div className="mm-row">
        {busy ? <button type="button" className="mm-button" onClick={cancel}>Cancel</button> : <label className="mm-button" htmlFor={id}>{phase === "done" ? "Upload another" : "Choose a file"}</label>}
        {phase === "error" && <button type="button" className="mm-button mm-primary" onClick={() => start(file)}>Try again</button>}
      </div>
    </div>
  );
}
