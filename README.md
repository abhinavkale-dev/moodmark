<a href="https://github.com/abhinavkale-dev/moodmark/actions/workflows/ci.yml"><img src="https://raw.githubusercontent.com/abhinavkale-dev/moodmark/moodmark/logo.webp" width="120" alt="Build status"></a>

# moodmark

Solid 3D icons that move when something happens in your app. The bell rings, the gift opens, the bin eats the file. Your own logo can come alive too.

**[See all 50 icons](https://moodmark-alpha.vercel.app/icons.html)**, or [try it with your logo](https://moodmark-alpha.vercel.app).

![Ten 3D icons, each playing its own move](demo/icons.webp)

```bash
npm install moodmark
```

No dependencies. Works with React or plain JavaScript.

## Icons

```tsx
import { Icon } from "moodmark/icons/react";

<Icon name="bell" />
<Icon name="heart" size={96} color="#7c3aed" />
<Icon name="mail" play={sent} /> {/* plays each time `sent` changes, like a counter */}
```

```html
<canvas id="bell" style="width: 64px; height: 64px"></canvas>
```

```js
import { icon } from "moodmark/icons";

const bell = icon(document.querySelector("#bell"), "bell");
onMessage(() => bell.play());
```

They also play when someone points at them, or at the button or link around them.

| | |
| --- | --- |
| **Shopping** | `bag` `cart` `card` `coin` `gift` `truck` `box` |
| **Messages** | `bell` `mail` `chat` `send` `phone` `mic` |
| **Status** | `check` `warning` `lock` `shield` `key` `clock` `eye` |
| **Files** | `file` `folder` `download` `cloud` `bin` `search` `book` |
| **Rewards** | `star` `heart` `trophy` `crown` `fire` `target` `rocket` |
| **Everything else** | `house` `user` `settings` `calendar` `camera` `pin` `play` `music` `bolt` `sun` `moon` `coffee` `globe` `chart` `bulb` `robot` |

| Option | Default | |
| --- | --- | --- |
| `color` | the icon's own | Main color, like `"#3b82f6"`. The darker and lighter parts follow |
| `label` | none | What screen readers say. Leave it out when the text beside it says the same |
| `shadow` | `true` | Shadow on the ground |
| `hover` | `true` | Play when pointed at or focused |

React also takes `size` (default `64`), `play`, `onError`, `className` and `style`.

`icon()` returns `play()`, `color(color)`, `picture(side)` for a see-through PNG, `ready` and `destroy()`.

- **Size:** about 20 KB zipped with all 50 icons.
- **Many on a page:** they share one WebGL context and only draw while they move.
- **Less motion:** people who ask for it see still icons.
- **Needs WebGL 2.** Without it, `ready` rejects and `onError` runs, so you can show something flat.

# Your logo, alive

Turns any SVG logo into a solid object that shows what your app is doing. About 10 KB zipped. See it in [an AI chat](https://moodmark-alpha.vercel.app/chat.html) and [nine small jobs](https://moodmark-alpha.vercel.app/jobs.html).

![Three logos listening, thinking, working and finishing](demo/hero.gif)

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
| `talking` | Stretches with its own voice | Your assistant is speaking |
| `working` | Spins (wide logos swing) | Loading, uploading, running a tool |
| `worried` | Shivers and shrinks | It needs an answer, or time is running out |
| `done` | Hops, becomes a tick in the logo's main color, turns back | It worked |
| `error` | Shakes its head and slumps | It failed |

Any state can interrupt any other. Motion carries over, so nothing jumps.

## Options

The React component takes these as props. In plain JavaScript they are the third argument.

| Option | Default | |
| --- | --- | --- |
| `state` | `"idle"` | State to start in |
| `label` | `"Logo"` | Your product's name, for screen readers |
| `level` | simulated | From 0 to 1: how loud the voice is, or how worried it is. A function read every frame; React also takes a number |
| `finish` | `"plastic"` | `"plastic"`, `"ceramic"`, `"metal"`, `"chrome"` or `"glass"` |
| `light` | `[-0.55, 1]` | Where the light stands, from `[-1, -1]` (bottom left) to `[1, 1]` (top right) |
| `shadow` | on from 96px tall | Shadow under the logo |
| `follow` | on from 96px tall | Turn toward the pointer |

React only: `svg`, `size` (default `44`), `onError`, `className` and `style`.

`moodmark()` returns:

- `set(state)` changes the state. `done` and `error` replay when set again.
- `finish(name)` and `light(x, y)` change the finish and move the light.
- `play(move, seconds)` plays a move of your own. `move` gets the seconds since it began and returns any of `yaw`, `pitch`, `roll`, `twist`, `y`, `sx`, `sy`, `melt`, `check`, `ripple` and `fade`.
- `reveal()` turns the logo once and settles into idle.
- `ready` is a promise. It resolves when the logo is loaded and rejects if the SVG can't be read.
- `destroy()` stops drawing and frees memory.

## More than a logo

Any drawing works. Run `npm run build && npm run site` and open `site/uses.html` to try these:

- **A face for a voice agent.** Give it your agent's state and loudness.
- **A character for your stream.** `site/stream.html` talks when you talk, on a see-through page for an OBS browser source. OBS blocks the microphone in browser sources unless you start it with `--use-fake-ui-for-media-stream`.
- **A buddy for coding agents.** `node examples/agent-buddy.mjs` shows what every Claude Code session is doing, and prints the hooks to add.
- **Streaks that worry** as the day runs out, and **icons that react** with moves of their own.
- **An explainer people can play with.** In `site/explain.html` a cart carries a message past a browser, a server and a database. Break one and watch it fall over.
- **A game for your 404 page.** In `site/game.html` your logo runs and jumps over bugs.

## Make a video

Open `site/make.html`, type some words and pick an emoji, a photo or your own SVG. It becomes a solid thing in a small valley with a railway, and you download a finished file. Nothing leaves your browser.

- **Launch video:** your thing rides in on a train and lands in front of a crowd.
- **Short story:** pick who meets, chases, bumps, grows or wins.
- **Explainer:** one thing travels past each stop, and a stop can go wrong.
- **Sticker:** one moving word or thing, see-through, for your own videos.

## Ready-made components

To see them inside six example products, run `npm run build && npm run site` and open `site/showcase.html`. `site/jobs.html` has nine smaller ones.

`site/maker.html` turns any SVG logo into a looping GIF for a README, a slide or a chat emoji.

Eleven components for React 19 are in [`components`](components). Copy a file and `styles.css` into your app and change what you like.

| Component | What it does |
| --- | --- |
| [`AssistantMessage`](components/assistant-message.tsx) | An AI reply whose logo thinks, works and finishes with it |
| [`ChatLogo`](components/chat-logo.tsx) | A logo that follows an AI SDK chat by itself |
| [`PromptBar`](components/prompt-bar.tsx) | A chat box whose logo reacts to every key |
| [`AgentRun`](components/agent-run.tsx) | A list of steps, with one logo that walks down it |
| [`VoiceButton`](components/voice-button.tsx) | Tap to talk. The logo swells with your real voice |
| [`UploadBox`](components/upload-box.tsx) | A drop area with progress, cancel and retry |
| [`ActionButton`](components/action-button.tsx) | A button that follows a promise and shows the result |
| [`StatusToast`](components/status-toast.tsx) | One message that follows a job from start to finish |
| [`SplashScreen`](components/splash-screen.tsx) | A loading logo that flies into your header |
| [`SystemMap`](components/system-map.tsx) | The parts of a system as characters, for explaining it or showing whether it is up |
| [`LogoGame`](components/logo-game.tsx) | A small running game for a 404 or offline page, starring your logo |

```tsx
<ActionButton logo="/logo.svg" label="Pollen" onAction={publish} working="Publishing" done="Published">
  Publish
</ActionButton>
```

They follow your page's `color-scheme` for light and dark. Colors are variables at the top of `styles.css`.

## In an AI chat

Works with [`useChat`](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot) from the AI SDK. The logo thinks, spins while a tool runs, asks when it needs an answer, talks at the speed the words arrive, and ticks at the end. If the reply is stopped, there is no tick.

```tsx
const { messages, status, regenerate } = useChat();
const last = messages.at(-1);
const reply = useChatReply(status, last?.role === "assistant" ? last : undefined, { searchFlights: "Searching flights" });

<AssistantMessage logo="/logo.svg" label="Pollen" {...reply} onRetry={() => regenerate()}>
  {last?.role === "assistant" && last.parts.map((part, i) => part.type === "text" && <p key={i}>{part.text}</p>)}
</AssistantMessage>
```

Keep one `AssistantMessage` mounted from the question to the end of the answer, so the logo moves through it without starting over. Older replies without `status` show the still logo.

`ChatLogo` is only the logo, for a chat with its own design: `<ChatLogo logo="/logo.svg" label="Pollen" status={status} message={reply} />`.

Both are in [`components/chat-logo.tsx`](components/chat-logo.tsx). To try them, run `npm run build && npm run site` and open `site/chat.html`.

## Build status in your README

Your logo becomes a tick when the build passes, slumps when it fails and spins while it runs. Add this as `.github/workflows/moodmark.yml`, with the name of your own workflow in place of `CI`:

```yaml
name: moodmark
on:
  workflow_run:
    workflows: [CI]
    types: [in_progress, completed]
permissions:
  contents: write
concurrency: moodmark
jobs:
  logo:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: abhinavkale-dev/moodmark@v1
        with:
          logo: logo.svg
```

Then put the picture in your README:

```html
<img src="https://raw.githubusercontent.com/YOU/REPO/moodmark/logo.webp" width="120" alt="Build status">
```

- The pictures live on a branch called `moodmark`, always as a single commit. Your other branches aren't touched.
- They are drawn once and again when the logo changes. After that, each build only swaps a file.
- Only runs on your default branch count. Pull requests and forks are ignored, and a cancelled run goes back to the last result.
- GitHub keeps a picture for up to 5 minutes, so a change can take that long to show.
- The repository has to be public, or the picture won't load.
- Options: `finish`, `color`, `size`, `branch` and `state`. See [`action.yml`](action.yml).

## Which SVGs work

Any SVG that draws something: gradients, outlines, text, see-through parts, app-icon tiles. It doesn't need a size, and small mistakes in the code are forgiven. Drop shadows and animations inside the file are ignored, because the logo gets its own.

Convert text to outlines before you export, or it uses whatever font the visitor has. Fonts and pictures linked from other sites don't load.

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
