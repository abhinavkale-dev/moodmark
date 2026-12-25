---
name: moodmark
description: Add solid 3D icons that play when something happens (bell, mail, cart, gift, check, bin and 44 more), or a living version of the product's own logo that shows app state (idle, listening, thinking, talking, working, worried, done, error), with the moodmark package. Use for notifications, checkout, empty screens, success and error messages, onboarding and feature lists that need a 3D or animated icon, and for AI chats, voice UIs and loading screens that should use the logo instead of a spinner. Also builds small 3D worlds (island, desert, snowy cabin, shore) from code and SVGs that follow one number, such as progress or savings.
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

## Little 3D worlds

A small detailed scene that follows one number (progress, savings, water left, work done). Use it for a landing page, a dashboard's main number, onboarding or a yearly summary. Install `three` too.

```js
import { boulder, cabin, firs, hills, lamp, world } from "moodmark/worlds";

const scene = await world(canvas, {
  land: hills({ high: 1 }), ground: "snow", light: "night", snow: 0.9, value: 0.2,
  place: [
    cabin({ at: [-1, -0.8], turn: 0.25, snow: 0.2, lit: (value) => value }),
    firs([-4.5, -4, 4.4], [3.4, -4, 5]), lamp({ at: [1.2, 2.2], lit: (value) => value }), boulder([4, 3, 0.4]),
  ],
});
scene.set(0.7);
```

- The world is 12 × 12 with `[0, 0]` in the middle: `at: [across, towards the viewer]`, each from -6 to 6. Put tall things at the back (negative second number) and the main object near the middle. The camera looks from the front right corner.
- Sizes: a cabin is 3.4 wide, a tree 5 tall, an icon 1.8 tall. Things stand on the ground by themselves; `lift` raises them.
- `land`: `hills({ high, seed })`, `shore()`, `await island(svgMarkup)` or `(x, z) => height`. Flatten the ground under buildings: `(x, z) => hills()(x, z) * Math.min(1, Math.hypot(x, z) / 4)`.
- `ground`: `mud`, `sand`, `snow`, `red`. `light`: `day`, `sunset`, `noon`, `night`. `water`: a height, or `(value) => height`.
- `mud` is pale cracked clay with grassy patches, not brown soil. There is one water level; slope the land if water should creep along it.
- Angles are radians, and `turn: 0.6` faces the camera. `tilt` leans a thing to its left and `lean` towards you. A cabin is lit unless you pass `lit`.
- Parts: `svg`, `icon`, `tree`, `palms`, `firs`, `cacti`, `shrubs`, `grass`, `driftwood`, `cliff`, `boulder`, `pebbles`, `cabin`, `wall`, `lamp`, `smoke`, `block`, `round`. The types list every option. Build anything else from `block` and `round`.
- Make the number change something big: `water`, `moves: (value, time) => ({ y, turn, size })` (`size` multiplies, 0 hides), `lit`, `glow` or `much`. It must read at 0, half and 1 without text.
- Up to 8 lights: a cabin uses 3, each `lamp` or glowing shape 1.
- When the scene is final, call `await scene.save()`, ship the file and pass its address as `saved`. It then opens faster.
- Give the canvas a CSS size and an `aria-label`, keep the number as text beside it, call `destroy()` on removal, and show a picture if `world()` rejects.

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
