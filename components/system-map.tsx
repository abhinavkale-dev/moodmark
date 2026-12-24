"use client";

import type { ComponentProps } from "react";
import { Moodmark, type State } from "moodmark/react";
import "./styles.css";

export interface SystemPart {
  id: string;
  name: string;
  /** SVG markup, or the URL of an SVG file. */
  logo: string;
  state?: State;
  /** From 0 to 1: how worried it is. */
  level?: number;
  /** What it is doing, in a few words. */
  note?: string;
}

export interface SystemMapProps extends ComponentProps<"ol"> {
  /** In order. Each one is joined to the next. */
  parts: SystemPart[];
  /** Something on its way between two neighbours, by id. */
  travel?: { from: string; to: string; failed?: boolean };
}

/** The parts of a system as characters, for explaining it or showing whether it is up. */
export function SystemMap({ parts, travel, className = "", ...props }: SystemMapProps) {
  const at = (id?: string) => parts.findIndex((part) => part.id === id), from = at(travel?.from), to = at(travel?.to);
  if (travel && Math.abs(from - to) !== 1) throw new Error(`SystemMap: "${travel.from}" and "${travel.to}" aren't next to each other.`);
  return (
    <ol className={`mm-map ${className}`} {...props}>
      {parts.map(({ id, name, logo, state = "idle", level, note }, i) => (
        <li key={id} data-part={id} data-state={state}>
          {i > 0 && <i className="mm-wire" aria-hidden>{travel && Math.max(from, to) === i && <b key={`${from}${to}`} data-back={to < from || undefined} data-failed={travel.failed || undefined} />}</i>}
          <Moodmark svg={logo} label={name} state={state} level={level} size={232} />
          <strong>{name}</strong>
          <span>{note}</span>
        </li>
      ))}
    </ol>
  );
}
