"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Moodmark, type MoodmarkProps } from "moodmark/react";
import { MOOD, type ReplyStatus } from "./assistant-message";

/** The parts of an AI SDK `UIMessage` the logo looks at. */
export interface ChatMessage { parts: readonly { type: string; text?: string; state?: string; toolName?: string }[] }
export type ChatStatus = "submitted" | "streaming" | "ready" | "error";

const isTool = (type: string) => type === "dynamic-tool" || type.startsWith("tool-");
const RUNNING = new Set(["input-streaming", "input-available", "approval-responded"]);

function read(status: ChatStatus, message?: ChatMessage): { status: ReplyStatus; tool?: string } {
  const part = message?.parts.findLast(({ type }) => type === "text" || type === "reasoning" || type === "step-start" || isTool(type));
  if (status === "error") return { status: "error" };
  if (message?.parts.some((p) => p.state === "approval-requested")) return { status: "asking" };
  if (status === "ready") return { status: !part || part.state === "streaming" || RUNNING.has(part.state!) ? "resting" : "done" }; // cut short: no tick
  if (part && isTool(part.type) && RUNNING.has(part.state!)) return { status: "working", tool: part.toolName ?? part.type.slice(5) };
  return { status: status === "streaming" && part?.type === "text" ? "writing" : "thinking" };
}

export interface ChatReply { status?: ReplyStatus; note?: string; level?: () => number }

/**
 * Follows one AI SDK reply. Spread the result into `AssistantMessage`.
 * `message` is the assistant's message, or undefined until it starts. `tools` names what each tool does: `{ searchFlights: "Searching flights" }`.
 */
export function useChatReply(status: ChatStatus, message?: ChatMessage, tools: Record<string, string> = {}): ChatReply {
  const now = read(status, message), [shown, show] = useState<{ status?: ReplyStatus; tool?: string }>(() => (status === "ready" && now.status !== "asking" ? {} : now)), since = useRef(0);
  const next = !shown.status && (now.status === "done" || now.status === "resting") ? shown : now; // an old reply never celebrates

  // Tools can finish in a blink, so thinking and working each stay long enough to read.
  useEffect(() => {
    if (next.status === shown.status && next.tool === shown.tool) return;
    const wait = next.status === "thinking" || next.status === "working" ? Math.max(0, since.current + 450 - performance.now()) : 0;
    const timer = setTimeout(() => { since.current = performance.now(); show({ status: next.status, tool: next.tool }); }, wait);
    return () => clearTimeout(timer);
  }, [next.status, next.tool, shown]);

  // Each bit of text gives the voice a push that fades, so the logo talks at the speed the words arrive.
  const length = message?.parts.reduce((sum, p) => sum + (p.type === "text" ? p.text!.length : 0), 0) ?? 0, voice = useRef({ length, loud: 0, at: 0 });
  const level = useCallback(() => voice.current.loud * Math.exp((voice.current.at - performance.now()) / 170), []);
  useEffect(() => {
    const added = length - voice.current.length;
    voice.current = { length, loud: added > 0 ? Math.min(1, level() + 0.3 + added / 40) : level(), at: performance.now() };
  }, [length, level]);

  const note = { thinking: "Thinking", working: shown.tool && (tools[shown.tool] ?? `Using ${shown.tool.replace(/([a-z])([A-Z])|[_-]/g, "$1 $2").toLowerCase()}`), asking: "Needs your OK", error: "Something went wrong", writing: undefined, done: undefined, resting: undefined }[shown.status ?? "resting"];
  return { status: shown.status, note, level: shown.status === "writing" ? level : undefined };
}

export interface ChatLogoProps extends Omit<MoodmarkProps, "svg" | "state" | "level"> {
  logo: string;
  status: ChatStatus;
  message?: ChatMessage;
}

/** Only the logo, for a chat with its own design. */
export function ChatLogo({ logo, status, message, ...props }: ChatLogoProps) {
  const reply = useChatReply(status, message);
  return <Moodmark svg={logo} state={reply.level ? "talking" : MOOD[reply.status ?? "resting"]} level={reply.level} {...props} />;
}
