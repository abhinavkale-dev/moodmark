---
name: moodmark
description: Add solid 3D icons that play when something happens (bell, mail, cart, gift, check, bin and 44 more), or a living version of the product's own logo that shows app state (idle, listening, thinking, talking, working, worried, done, error), with the moodmark package. Use for notifications, checkout, empty screens, success and error messages, onboarding and feature lists that need a 3D or animated icon, and for AI chats, voice UIs and loading screens that should use the logo instead of a spinner.
---

# moodmark

Run `npm install moodmark`. Use icons for things and events, and the logo for what the app itself is doing.

## 3D icons

```tsx
import { Icon } from "moodmark/icons/react";

<Icon name="mail" size={96} play={sentCount} />
```

- `play` plays the move each time its value changes. Drive it from the real event. Icons also play on hover and focus of the button or link around them.
- Names are typed. `ICONS` from `moodmark/icons` lists all 50.
- `color` changes the main color. Pass `label` only when no text beside the icon says the same.
- Use them at 48px or more, a few per screen. For small toolbar icons and table rows, keep the app's flat icons.
- Pass `onError` and show a flat icon there: it runs when the browser has no WebGL 2.
- Without React: `const bell = icon(canvas, "bell")` from `moodmark/icons`, then `bell.play()`. Set the canvas size in CSS and call `bell.destroy()` when removing it.

## The product's logo

1. Find the product's logo as an SVG. Prefer the compact symbol over the wordmark. If there is only a wordmark or a PNG, tell the user before going on.
2. Render one logo per activity, and drive it from state the app already has:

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
