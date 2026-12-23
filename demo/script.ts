import { useEffect, useRef, type RefObject } from "react";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
export type Wait = (ms: number) => Promise<void>;

/** Runs one script at a time: starting a new one abandons the last. */
export function useScript() {
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);
  return (script: (wait: Wait) => Promise<void>) => {
    const mine = ++run.current;
    void script((ms) => new Promise((next) => setTimeout(() => { if (mine === run.current) next(); }, calm.matches ? 0 : ms)));
  };
}

/** Calls `onSeen` the first time the middle of the screen reaches this element, unless the visitor clicked it first. */
export function useSeen<E extends HTMLElement>(onSeen?: () => void): RefObject<E | null> {
  const area = useRef<E>(null), seen = useRef(onSeen);
  useEffect(() => {
    const watch = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { watch.disconnect(); seen.current?.(); } }, { rootMargin: "-45% 0px" });
    const stop = () => watch.disconnect();
    watch.observe(area.current!);
    area.current!.addEventListener("click", stop, { once: true });
    return stop;
  }, []);
  return area;
}
