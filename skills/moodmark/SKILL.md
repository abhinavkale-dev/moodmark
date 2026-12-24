---
name: moodmark
description: Add a living logo that shows app state (idle, listening, thinking, talking, working, worried, done, error) with the moodmark package. Use when building an AI chat, agent UI, voice UI, loading screen or upload button that should show progress with the product's own logo instead of a spinner.
---

# moodmark

1. Find the product's logo as an SVG. Prefer the compact symbol over the wordmark. If there is only a wordmark or a PNG, tell the user before going on.
2. Run `npm install moodmark`.
3. Render one logo per activity, and drive it from state the app already has:

```tsx
import { Moodmark } from "moodmark/react";

const mood = error ? "error" : needsAnswer ? "worried" : isRecording ? "listening" : isSpeaking ? "talking" : isRunningTool ? "working" : isWaitingForModel ? "thinking" : justFinished ? "done" : "idle";

<Moodmark svg="/logo.svg" state={mood} label="Product name" size={44} />
```

Without React: `const logo = moodmark(canvas, "/logo.svg", { label })`, then `logo.set(state)`. Set the canvas size in CSS. Call `logo.destroy()` when removing it.

## Ready-made components

For React 19, check `node_modules/moodmark/components` before writing your own: `assistant-message`, `chat-logo` (follows AI SDK `useChat`, imports `assistant-message`), `prompt-bar`, `agent-run`, `voice-button`, `upload-box`, `action-button`, `status-toast`, `splash-screen`, `system-map` (parts of a system, or a status page), `logo-game` (a 404 page game). Copy the file and `styles.css` into the app, then match the colors at the top of `styles.css` to the app's own.

## Browser tab icon

When work takes long enough for people to switch tabs, also call `useTabIcon("/logo.svg", mood)` once near the top of the app (plain JavaScript: `tabIcon` from `moodmark/tab`). `done` and `error` stay until the tab is seen, so going back to `idle` early is safe. The site needs `data:` in its `img-src` policy if it has one.

## Rules

- `thinking` is for waiting on a model. `working` is for loading, uploads and tool calls.
- `talking` is for the assistant's own voice, `listening` for the user's. `worried` means the user must act soon.
- `finish` can be `"plastic"` (default), `"ceramic"`, `"metal"`, `"chrome"` or `"glass"`. Chrome drops most of the logo's color, so ask before using it on a brand.
- Set `done` once, when the work finishes. The logo returns to rest by itself.
- Set `error` only for real failures, and clear it when the user retries.
- Keep visible status text ("Uploading") beside the logo. State changes are not announced to screen readers.
- For voice, pass `level`, a function that returns 0 to 1. Without it, listening and talking are simulated.
- In a chat, animate only the newest message's logo. Use the plain SVG for older ones.
- Do not wrap it in another animation, and do not put it in every row of a list.
