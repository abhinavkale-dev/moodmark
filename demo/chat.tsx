import { useChat } from "@ai-sdk/react";
import { lastAssistantMessageIsCompleteWithApprovalResponses, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Moodmark } from "moodmark/react";
import { AssistantMessage } from "../components/assistant-message";
import { useChatReply, type ChatStatus } from "../components/chat-logo";
import { PromptBar } from "../components/prompt-bar";
import { BRANDS } from "./brands";
import { FERN, MISO, PIP } from "./characters";
import { ScriptedChat, TOOLS, TRIES } from "./chat-script";

const PICKS = [PIP, MISO, FERN, BRANDS.plant];
type Answer = (id: string, approved: boolean) => void;

function Reply({ logo, latest, status, message, onRetry, onAnswer }: { logo: { name: string; svg: string }; latest: boolean; status: ChatStatus; message?: UIMessage; onRetry: () => void; onAnswer: Answer }) {
  const reply = useChatReply(status, message, TOOLS);
  return (
    <AssistantMessage logo={logo.svg} label={logo.name} {...(latest ? reply : {})} onRetry={onRetry}>
      {message?.parts.map((part, i) => {
        if (part.type === "text") return <p key={i} className="words">{part.text}</p>;
        if (part.type !== "tool-bookFlight" || part.state !== "approval-requested") return null;
        const { flight, price } = part.input as { flight: string; price: string };
        return (
          <div key={i} className="permit">
            <div><strong>{flight}</strong><br /><span>{price}, paid with your saved card</span></div>
            <div className="mm-row"><button type="button" className="mm-button mm-primary" onClick={() => onAnswer(part.approval.id, true)}>Book it</button><button type="button" className="mm-button" onClick={() => onAnswer(part.approval.id, false)}>Don’t book</button></div>
          </div>
        );
      })}
    </AssistantMessage>
  );
}

function Chat() {
  const [logo, pick] = useState(PICKS[0]!), log = useRef<HTMLDivElement>(null), transport = useMemo(() => new ScriptedChat(), []);
  const { messages, status, sendMessage, stop, regenerate, addToolApprovalResponse } = useChat({ transport, sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses });
  const turns = messages.flatMap((m, i) => (m.role === "user" ? [{ ask: m, reply: messages[i + 1]?.role === "assistant" ? messages[i + 1] : undefined }] : []));
  const busy = status === "submitted" || status === "streaming", left = TRIES.filter((text) => !turns.some(({ ask }) => ask.parts.some((p) => p.type === "text" && p.text === text)));
  useEffect(() => { log.current!.scrollTop = log.current!.scrollHeight; }, [messages, status]);

  return (
    <>
      <header className="top">
        <a href="./index.html">moodmark</a>
        <div className="picks">{PICKS.map((p) => <button key={p.name} type="button" aria-label={p.name} aria-pressed={p === logo} onClick={() => pick(p)}><img src={`data:image/svg+xml,${encodeURIComponent(p.svg)}`} alt="" /></button>)}</div>
      </header>
      <div className="log" ref={log}>
        {turns.length === 0 && <div className="hello"><Moodmark svg={logo.svg} label={logo.name} size={168} /><h1>Where to next?</h1></div>}
        {turns.map(({ ask, reply }, i) => (
          <div key={ask.id} className="turn">
            <p className="ask">{ask.parts.map((p) => (p.type === "text" ? p.text : ""))}</p>
            <Reply logo={logo} latest={i === turns.length - 1} status={i === turns.length - 1 ? status : "ready"} message={reply} onRetry={() => regenerate()} onAnswer={(id, approved) => addToolApprovalResponse({ id, approved })} />
          </div>
        ))}
      </div>
      <footer>
        {!busy && left.length > 0 && <div className="tries">{left.map((text) => <button key={text} type="button" onClick={() => sendMessage({ text })}>{text}</button>)}</div>}
        <PromptBar logo={logo.svg} label={logo.name} busy={busy} onSend={(text) => sendMessage({ text })} onStop={stop} />
        <p className="fine">Sample chat with written answers, running on the real AI SDK.</p>
      </footer>
    </>
  );
}

createRoot(document.querySelector("#root")!).render(<Chat />);
