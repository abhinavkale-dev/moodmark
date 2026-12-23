# moodmark

**Your logo, alive.** Turns any SVG logo into a solid object that shows what your app is doing.

![Three logos listening, thinking, working and finishing](demo/hero.gif)

```bash
npm install moodmark
```

About 7 KB zipped. No dependencies. Works with React or plain JavaScript.

## React

```tsx
import { Moodmark } from "moodmark/react";

<Moodmark svg="/logo.svg" state={busy ? "thinking" : "idle"} label="Pollen" />
```

## Plain JavaScript

```html
<canvas id="logo" style="width: 44px; height: 44px"></canvas>
```

```js
import { moodmark } from "moodmark";

const logo = moodmark(document.querySelector("#logo"), "/logo.svg");

logo.set("working");
await upload(file);
logo.set("done");
```

## States

| State | What the logo does | Use it when |
| --- | --- | --- |
| `idle` | Floats gently | Nothing is happening |
| `listening` | Swells and ripples with the voice | The microphone is on |
| `thinking` | Twists slowly from side to side | A model is working out an answer |
| `working` | Spins (wide logos swing) | Loading, uploading, running a tool |
| `done` | Hops, becomes a tick, turns back | It worked |
| `error` | Shakes its head and slumps | It failed |

Any state can interrupt any other. Motion carries over, so nothing jumps.

## Options

The React component takes these as props. In plain JavaScript they are the third argument.

| Option | Default | |
| --- | --- | --- |
| `state` | `"idle"` | State to start in |
| `label` | `"Logo"` | Your product's name, for screen readers |
| `level` | simulated | Voice level from 0 to 1. A function read every frame; React also takes a number |
| `shadow` | on from 96px tall | Shadow under the logo |
| `follow` | on from 96px tall | Turn toward the pointer |

React only: `svg`, `size` (default `44`), `onError`, `className` and `style`.

`moodmark()` returns:

- `set(state)` changes the state. `done` and `error` replay when set again.
- `reveal()` turns the logo once and settles into idle.
- `ready` is a promise. It resolves when the logo is loaded and rejects if the SVG can't be read.
- `destroy()` stops drawing and frees memory.

## Ready-made components

Eight components for React 19 are in [`components`](components). Copy a file and `styles.css` into your app and change what you like.

| Component | What it does |
| --- | --- |
| [`AssistantMessage`](components/assistant-message.tsx) | An AI reply whose logo thinks, works and finishes with it |
| [`PromptBar`](components/prompt-bar.tsx) | A chat box whose logo reacts to every key |
| [`AgentRun`](components/agent-run.tsx) | A list of steps, with one logo that walks down it |
| [`VoiceButton`](components/voice-button.tsx) | Tap to talk. The logo swells with your real voice |
| [`UploadBox`](components/upload-box.tsx) | A drop area with progress, cancel and retry |
| [`ActionButton`](components/action-button.tsx) | A button that follows a promise and shows the result |
| [`StatusToast`](components/status-toast.tsx) | One message that follows a job from start to finish |
| [`SplashScreen`](components/splash-screen.tsx) | A loading logo that flies into your header |

```tsx
<ActionButton logo="/logo.svg" label="Pollen" onAction={publish} working="Publishing" done="Published">
  Publish
</ActionButton>
```

They follow your page's `color-scheme` for light and dark. Colors are variables at the top of `styles.css`.

## Browser tab icon

Shows the state in the browser tab, so people can work elsewhere and see when something finishes.

```tsx
import { useTabIcon } from "moodmark/react";

useTabIcon("/logo.svg", failed ? "error" : busy ? "working" : finished ? "done" : "idle");
```

```js
import { tabIcon } from "moodmark/tab";

const tab = tabIcon("/logo.svg");
tab.set("working");
```

- **Idle** gives the page its own icon back. A page without one shows the logo.
- **Done and error** stay until the person has looked at the tab, even if your app has already gone back to `idle`.
- **Background tabs** move about once a second, because browsers slow timers there. After a few minutes some slow them further. A new state still shows straight away.
- **One per page.** `destroy()` gives the page its own icon back for good.
- **Content security policy:** allow `data:` in `img-src`.
- **No WebGL 2:** the page keeps its own icon.
- **Browsers:** tested in desktop Chrome. Safari has [reports](https://bugs.webkit.org/show_bug.cgi?id=236616) of ignoring icons like these, so keep status text on the page too.

## A real microphone

```js
const audio = new AudioContext();
const meter = audio.createAnalyser();
audio.createMediaStreamSource(await navigator.mediaDevices.getUserMedia({ audio: true })).connect(meter);

const samples = new Float32Array(meter.fftSize);
const level = () => {
  meter.getFloatTimeDomainData(samples);
  return Math.min(1, Math.hypot(...samples) / Math.sqrt(samples.length) * 6);
};

moodmark(canvas, "/logo.svg", { state: "listening", level });
```

## Which logos work

- **Best:** compact marks and app icons, in one color or many. Gradients work too.
- **Fine:** thin line marks. Hairlines are thickened slightly.
- **Weak:** long wordmarks at small sizes, and tiny text inside an icon. Use your symbol instead.

Convert text to outlines before exporting. `currentColor` takes the canvas's CSS color when the logo loads.

## Good to know

- **Reduced motion:** each state becomes one still pose.
- **Screen readers:** the canvas is labelled with the name and state. Changes aren't announced, so keep a status text such as "Uploading" nearby.
- **Off screen:** drawing stops when the logo is out of view.
- **No WebGL 2:** your flat logo is shown instead.
- **Untrusted SVGs:** they load as images, so scripts inside them never run.

## For coding agents

An agent skill ships in [`skills/moodmark`](skills/moodmark/SKILL.md). Copy it into your agent's skills folder.

## License

MIT. The demo pages use [Inter](https://github.com/rsms/inter), under the [SIL Open Font License](demo/inter-LICENSE.txt).
