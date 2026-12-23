"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Moodmark } from "moodmark/react";
import "./styles.css";

/** Opens the microphone and measures how loud it is, from 0 to 1. */
export function useMicrophone() {
  const [stream, setStream] = useState<MediaStream>(), [error, setError] = useState<string>(), [waiting, setWaiting] = useState(false), mounted = useRef(true);
  const meter = useRef<{ node: AnalyserNode; samples: Float32Array<ArrayBuffer> }>(null);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (!stream) return;
    const audio = new AudioContext(), node = audio.createAnalyser();
    audio.createMediaStreamSource(stream).connect(node);
    meter.current = { node, samples: new Float32Array(node.fftSize) };
    return () => { meter.current = null; stream.getTracks().forEach((track) => track.stop()); audio.close(); };
  }, [stream]);

  return {
    stream, error, waiting,
    async start() {
      setError(undefined); setWaiting(true);
      try {
        const next = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!mounted.current) return next.getTracks().forEach((track) => track.stop()); // left the page while the browser was asking
        setStream(next);
        return next;
      } catch { setError("Allow the microphone in your browser, then try again."); }
      finally { setWaiting(false); }
    },
    stop() { setStream(undefined); },
    level() {
      if (!meter.current) return 0;
      const { node, samples } = meter.current;
      node.getFloatTimeDomainData(samples);
      return Math.min(1, Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length) * 6);
    },
  };
}

export interface VoiceButtonProps extends Omit<ComponentProps<"div">, "children"> {
  logo: string;
  label: string;
  /** True while your app works out an answer. */
  busy?: boolean;
  /** Gets the live microphone stream, ready to record or send. */
  onStart?: (stream: MediaStream) => void;
  onStop?: () => void;
}

/** Tap to talk. The logo swells with your real voice. */
export function VoiceButton({ logo, label, busy = false, onStart, onStop, className = "", ...props }: VoiceButtonProps) {
  const microphone = useMicrophone(), open = !!microphone.stream, [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!open) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [open]);
  const toggle = async () => { if (busy || microphone.waiting) return; if (open) { microphone.stop(); onStop?.(); return; } const stream = await microphone.start(); if (stream) onStart?.(stream); };

  return (
    <div className={`mm-voice ${className}`} {...props}>
      <button type="button" aria-pressed={open} aria-disabled={busy || microphone.waiting} aria-label={open ? "Stop listening" : "Start talking"} onClick={toggle}>
        <Moodmark svg={logo} label={label} size={168} shadow={false} state={busy ? "thinking" : open ? "listening" : microphone.error ? "error" : "idle"} level={microphone.level} />
      </button>
      <strong role="status">{microphone.error ?? (busy ? "Thinking" : open ? "Listening" : microphone.waiting ? "Waiting for the microphone" : "Tap to talk")}</strong>
      <time data-on={open || undefined} aria-hidden={!open}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</time>
    </div>
  );
}
