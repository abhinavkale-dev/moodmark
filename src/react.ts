"use client";
import { createElement, useEffect, useRef, type CSSProperties, type ReactElement } from "react";
import { moodmark, type Finish, type Moodmark as Handle, type Options, type State } from "./index.js";
import { tabIcon, type TabIcon } from "./tab.js";

export type { Finish, State };

export interface MoodmarkProps extends Omit<Options, "level"> {
  /** SVG markup, or the URL of an SVG file. */
  svg: string;
  /** Width and height in pixels. Default 44. */
  size?: number;
  /** From 0 to 1, as a number or a function read every frame: how loud the voice is, or how worried the logo is. */
  level?: number | (() => number | undefined);
  /** Called when the SVG can't be read. Default: logs the error. */
  onError?: (error: Error) => void;
  className?: string;
  style?: CSSProperties;
}

/** A logo that shows what your app is doing. */
export function Moodmark({ svg, state = "idle", size = 44, label = "Logo", level, finish = "plastic", light, shadow, follow, onError, className, style }: MoodmarkProps): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null), handle = useRef<Handle>(null), latest = useRef({ state, level, finish, light, onError });
  useEffect(() => { latest.current = { state, level, finish, light, onError }; });

  useEffect(() => {
    const mark = moodmark(canvas.current!, svg, { state: latest.current.state, finish: latest.current.finish, light: latest.current.light, label, shadow, follow, level: () => { const v = latest.current.level; return typeof v === "function" ? v() : v; } });
    let active = true;
    handle.current = mark;
    mark.ready.catch((error: Error) => { if (active) (latest.current.onError ?? console.error)(error); });
    return () => { active = false; handle.current = null; mark.destroy(); };
  }, [svg, label, shadow, follow]);

  useEffect(() => handle.current?.finish(finish), [finish]);
  const [x, y] = light ?? [];
  useEffect(() => { if (x !== undefined && y !== undefined) handle.current?.light(x, y); }, [x, y]);

  const shown = useRef(state);
  useEffect(() => { if (shown.current !== state) { shown.current = state; handle.current?.set(state); } }, [state]);

  return createElement("canvas", { ref: canvas, role: "img", "aria-label": state === "idle" ? label : `${label}, ${state}`, className, style: { width: size, height: size, flex: "none", ...style } });
}

/** Shows your app's state in the browser tab. Use it once per page. */
export function useTabIcon(svg: string, state: State): void {
  const icon = useRef<TabIcon>(null), latest = useRef(state);
  useEffect(() => {
    const tab = tabIcon(svg, { state: latest.current });
    let active = true;
    icon.current = tab;
    tab.ready.catch((error: Error) => { if (active) console.error(error); });
    return () => { active = false; icon.current = null; tab.destroy(); };
  }, [svg]);
  useEffect(() => { if (latest.current !== state) { latest.current = state; icon.current?.set(state); } }, [state]);
}
