"use client";

import { useEffect, useRef, useState, type ComponentProps, type RefObject } from "react";
import { Moodmark } from "moodmark/react";
import "./styles.css";

/* ─────────────────────────────────────────────────────────
 * ANIMATION STORYBOARD, ms after `ready` turns true
 *
 *    0ms   logo stops spinning, screen starts to clear
 *    0ms   logo flies to the header logo, 112px → its size
 *  700ms   header logo takes over, splash is removed
 * ───────────────────────────────────────────────────────── */
const TIMING = { clear: 420, fly: 700 };
const FLY = "cubic-bezier(0.32, 0.72, 0, 1)";

export interface SplashScreenProps extends Omit<ComponentProps<"div">, "children"> {
  logo: string;
  label: string;
  /** Turn true when the app can be used. The splash never adds a wait. */
  ready: boolean;
  /** Your header's <Moodmark> wrapper. The splash logo lands exactly on it. */
  landOn?: RefObject<HTMLElement | null>;
  note?: string;
}

/** A loading screen whose logo becomes the logo in your header. */
export function SplashScreen({ logo, label, ready, landOn, note = "Loading", className = "", ...props }: SplashScreenProps) {
  const screen = useRef<HTMLDivElement>(null), flyer = useRef<HTMLDivElement>(null), [gone, setGone] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const target = landOn?.current, from = flyer.current!.getBoundingClientRect(), to = target?.getBoundingClientRect();
    const fade = screen.current!.animate({ backgroundColor: "transparent" }, { duration: TIMING.clear, easing: "ease-out", fill: "forwards" });
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches || !to;
    const end = still ? { opacity: 0 } : { transform: `translate(${to.x + to.width / 2 - from.x - from.width / 2}px, ${to.y + to.height / 2 - from.y - from.height / 2}px) scale(${to.width / from.width})` };
    const flight = flyer.current!.animate(end, { duration: still ? TIMING.clear : TIMING.fly, easing: FLY, fill: "forwards" });
    if (!still) target!.style.visibility = "hidden";
    const show = () => { if (target) target.style.visibility = ""; };
    flight.onfinish = () => { show(); setGone(true); };
    return () => { fade.cancel(); flight.cancel(); show(); };
  }, [ready, landOn]);

  if (gone) return null;
  return (
    <div ref={screen} className={`mm-splash ${className}`} data-ready={ready || undefined} {...props}>
      <div ref={flyer}><Moodmark svg={logo} label={label} size={112} shadow={false} follow={false} state={ready ? "idle" : "working"} /></div>
      <p role="status">{note}</p>
    </div>
  );
}
