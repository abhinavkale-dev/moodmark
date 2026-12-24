"use client";
import { createElement, useEffect, useRef, type CSSProperties, type ReactElement } from "react";
import { icon, type Icon as Handle, type IconName } from "./icons.js";

export type { IconName };
export interface IconProps {
  name: IconName;
  /** Width and height in pixels. Default 64. */
  size?: number;
  /** Main color, like "#3b82f6". Default: the icon's own. */
  color?: string;
  /** Plays the icon each time this changes, like a count of new messages. */
  play?: unknown;
  /** What screen readers say. Leave it out when the text next to it already says it. */
  label?: string;
  /** Shadow on the ground. Default true. */
  shadow?: boolean;
  /** Play when the icon, or the button or link around it, is hovered or focused. Default true. */
  hover?: boolean;
  /** Called when this browser can't draw 3D. */
  onError?: (error: Error) => void;
  className?: string;
  style?: CSSProperties;
}
export function Icon({ name, size = 64, color, play, label, shadow, hover, onError, className, style }: IconProps): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null), handle = useRef<Handle | null>(null), failed = useRef(onError), tint = useRef(color), last = useRef(play);
  failed.current = onError; tint.current = color;
  useEffect(() => { const made = icon(canvas.current!, name, { color: tint.current, label, shadow, hover }); handle.current = made; made.ready.catch((e: Error) => failed.current?.(e)); return () => made.destroy(); }, [name, label, shadow, hover]);
  useEffect(() => handle.current?.color(color), [color]);
  useEffect(() => { if (last.current !== play) { last.current = play; handle.current?.play(); } }, [play]);
  return createElement("canvas", { ref: canvas, className, style: { width: size, height: size, ...style } });
}
