#!/usr/bin/env node
// Shows what every Claude Code session is doing, on a page that only this computer can open.
// Build the page once with `npm run build && npm run site`, then: node examples/agent-buddy.mjs [character.svg] [port]
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { basename } from "node:path";

const [svgFile, port = "4747"] = process.argv.slice(2), url = `http://127.0.0.1:${port}`;
let page = readFileSync(new URL("../site/buddy.html", import.meta.url), "utf8");
if (svgFile) page = page.replace("<script id=character type=\"application/json\">", (tag) => tag + JSON.stringify(readFileSync(svgFile, "utf8")).replaceAll("<", "\\u003c"));

const agents = new Map(), pages = new Set();
const ASKS = ["permission_prompt", "elicitation_dialog", "elicitation_url_dialog", "agent_needs_input"];
/** What an event means: [state, words], undefined to ignore it, or null when the session is over. */
function read({ hook_event_name: event, tool_name: tool, notification_type: type }) {
  switch (event) {
    case "SessionStart": case "Interrupt": return ["idle", "Resting"];
    case "UserPromptSubmit": case "PostToolUse": case "PostToolUseFailure": return ["thinking", "Thinking"];
    case "PreToolUse": return ["working", `Using ${tool}`];
    case "PermissionRequest": return ["worried", "Needs your OK"];
    case "Notification": return ASKS.includes(type) ? ["worried", "Needs you"] : undefined;
    case "Stop": return ["done", "Finished"];
    case "StopFailure": return ["error", "Hit an error"];
    case "SessionEnd": return null;
  }
}
const send = (to) => to.write(`data: ${JSON.stringify([...agents.values()])}\n\n`);

createServer(async (request, response) => {
  // Other sites can point a name at this computer; only answer to our own address.
  if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(request.headers.host)) return response.writeHead(403).end();
  if (request.method === "POST" && request.url === "/hook") {
    let body = "";
    for await (const chunk of request) body += chunk;
    let event;
    try { event = JSON.parse(body); } catch { return response.writeHead(400).end(); }
    const next = event?.agent_id ? undefined : read(event ?? {});
    if (next === null) agents.delete(event.session_id);
    else if (next) agents.set(event.session_id, { id: event.session_id, name: basename(event.cwd ?? "") || "Claude Code", state: next[0], note: next[1] });
    pages.forEach(send);
    return response.writeHead(204).end();
  }
  if (request.url === "/events") {
    response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
    pages.add(response); send(response);
    return request.on("close", () => pages.delete(response));
  }
  if (request.url === "/") return response.writeHead(200, { "content-type": "text/html" }).end(page);
  response.writeHead(404).end();
}).listen(Number(port), "127.0.0.1", () => {
  const hook = [{ hooks: [{ type: "command", command: `curl -s -m 1 --data-binary @- ${url}/hook || true` }] }];
  const events = ["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "PostToolUseFailure", "PermissionRequest", "Notification", "Interrupt", "Stop", "StopFailure", "SessionEnd"];
  console.log(`Open ${url}\n\nTo connect Claude Code, add this to ~/.claude/settings.json:\n\n${JSON.stringify({ hooks: Object.fromEntries(events.map((name) => [name, hook])) }, null, 2)}`);
});
