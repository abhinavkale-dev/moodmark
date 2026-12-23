// Stands in for a server: the same stream an AI SDK route sends, with written answers.
import type { ChatTransport, UIMessage, UIMessageChunk } from "ai";

export const TRIES = ["Find me a flight to Lisbon", "Book the 9:40 one", "What’s the weather there?"] as const;
export const TOOLS = { searchFlights: "Searching flights", comparePrices: "Comparing prices", bookFlight: "Booking your seat", getWeather: "Checking the weather" };

export class ScriptedChat implements ChatTransport<UIMessage> {
  private failed = false;

  async sendMessages({ messages, abortSignal }: Parameters<ChatTransport<UIMessage>["sendMessages"]>[0]): Promise<ReadableStream<UIMessageChunk>> {
    const steps = this.answer(messages);
    return new ReadableStream({
      async start(out) {
        const wait = (ms: number) => new Promise<void>((next) => { const timer = setTimeout(next, ms); abortSignal?.addEventListener("abort", () => { clearTimeout(timer); next(); }, { once: true }); });
        for (const step of steps) {
          if (abortSignal?.aborted) break;
          if (typeof step === "number") await wait(step); else out.enqueue(step);
        }
        if (abortSignal?.aborted) out.error(abortSignal.reason); else out.close();
      },
    });
  }

  async reconnectToStream() { return null; }

  private *answer(messages: UIMessage[]): Generator<UIMessageChunk | number> {
    const last = messages.at(-1)!, asked = messages.findLast((m) => m.role === "user")!.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    const booking = last.role === "assistant" ? last.parts.find((p) => p.type === "tool-bookFlight") : undefined;
    yield 700;
    yield { type: "start", messageId: last.role === "assistant" ? last.id : crypto.randomUUID() };
    yield { type: "start-step" };

    if (booking && "approval" in booking) {
      const { toolCallId } = booking;
      if (booking.approval?.approved) {
        yield 1900;
        yield { type: "tool-output-available", toolCallId, output: { seat: "14A" } };
        yield* next();
        yield* say("You’re booked. Seat 14A by the window, leaving Thursday at 9:40. The ticket is in your email.");
      } else {
        yield { type: "tool-output-denied", toolCallId };
        yield* next();
        yield* say("No problem, I haven’t booked anything. Want me to look at a different day?");
      }
    } else if (asked === TRIES[0]) {
      yield* think("They want Lisbon. Check Thursday first, then compare.", 1300);
      yield* tool("searchFlights", { to: "LIS" }, { found: 12 }, 1900);
      yield* tool("comparePrices", { flights: 12 }, { best: "9:40" }, 1100);
      yield* next();
      yield* say("The best one leaves Thursday at 9:40 and lands at 12:25. It’s direct and costs €84.\n\nThe 15:10 is €12 cheaper, but it stops in Madrid for two hours.");
    } else if (asked === TRIES[1]) {
      yield* say("Good choice. I need your OK before I pay for it.");
      const toolCallId = crypto.randomUUID();
      yield { type: "tool-input-available", toolCallId, toolName: "bookFlight", input: { flight: "Thursday, 9:40 to Lisbon", price: "€84" } };
      yield { type: "tool-approval-request", toolCallId, approvalId: crypto.randomUUID() };
    } else if (asked === TRIES[2]) {
      this.failed = !this.failed;
      yield { type: "tool-input-available", toolCallId: "weather", toolName: "getWeather", input: { city: "Lisbon" } };
      yield 1700;
      if (this.failed) { yield { type: "error", errorText: "The weather service didn’t answer." }; return; }
      yield { type: "tool-output-available", toolCallId: "weather", output: { high: 17 } };
      yield* next();
      yield* say("Mild and sunny on Thursday, 17° at its warmest. Take a light jacket for the evening.");
    } else {
      yield* say("This is a sample chat, so I only know the three questions above. In your app, your own AI answers here.");
    }
    yield { type: "finish-step" };
    yield { type: "finish" };
  }
}

function* next(): Generator<UIMessageChunk | number> { yield { type: "finish-step" }; yield { type: "start-step" }; yield 500; }

function* think(text: string, ms: number): Generator<UIMessageChunk | number> {
  yield { type: "reasoning-start", id: "why" }; yield { type: "reasoning-delta", id: "why", delta: text }; yield ms; yield { type: "reasoning-end", id: "why" };
}

function* tool(toolName: string, input: unknown, output: unknown, ms: number): Generator<UIMessageChunk | number> {
  const toolCallId = crypto.randomUUID();
  yield { type: "tool-input-available", toolCallId, toolName, input }; yield ms; yield { type: "tool-output-available", toolCallId, output };
}

/** Words arrive in uneven bursts, with a breath after each sentence, like a real model. */
function* say(text: string): Generator<UIMessageChunk | number> {
  const id = crypto.randomUUID();
  yield { type: "text-start", id };
  for (const [i, word] of text.split(/(?<=\s)/).entries()) { yield { type: "text-delta", id, delta: word }; yield /[.?]\s*$/.test(word) ? 320 : 35 + ((i * 37) % 70); }
  yield { type: "text-end", id };
}
