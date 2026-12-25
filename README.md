<a href="https://github.com/abhinavkale-dev/moodmark/actions/workflows/ci.yml"><img src="https://raw.githubusercontent.com/abhinavkale-dev/moodmark/moodmark/logo.webp" width="120" alt="Build status"></a>

# moodmark

Solid 3D icons that move when something happens in your app. The bell rings, the gift opens, the bin eats the file. Your own logo can come alive too.

**[See all 50 icons](https://moodmark-alpha.vercel.app/icons.html)**, or [try it with your logo](https://moodmark-alpha.vercel.app).

![Ten 3D icons, each playing its own move](demo/icons.webp)

```bash
npm install moodmark
```

No dependencies. Works with React or plain JavaScript. The [little 3D worlds](#little-3d-worlds) also need `three`.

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

## Little 3D worlds

Build a small detailed world from a few lines of code. No Blender and no model files: the land, rocks, trees and light are all made in the browser, and your SVGs and moodmark's icons stand in it. One number changes the whole scene.

**[See four worlds and their code](https://moodmark-alpha.vercel.app/places.html)**

```bash
npm install moodmark three
```

```html
<canvas id="island" style="width: 100%; height: 480px"></canvas>
```

```js
import { grass, icon, island, palms, world } from "moodmark/worlds";

const scene = await world(document.querySelector("#island"), {
  land: island(await (await fetch("/logo.svg")).text()), // your logo as an island
  ground: "sand",
  light: "noon",
  water: (value) => 0.3 - value, // the sea falls as the number grows
  view: { up: 0.6 },
  place: [palms([-2, 0, 3], [2, 1, 2.4]), icon("trophy", { at: [0, 1] }), grass()],
});

scene.set(0.8); // from 0 to 1
```

The world is 12 wide and 12 deep, with `[0, 0]` in the middle. The first number goes right and the second comes towards you. The camera looks from the front right corner, so put tall things at the back and turn things by about `0.6` to face it. Angles are in radians.

| Option | What it does |
| --- | --- |
| `land` | `hills()`, `shore()`, `await island(svg)`, or your own `(x, z) => height` |
| `ground` | `"mud"` (pale cracked clay with grassy patches), `"sand"`, `"snow"` or `"red"` (desert) |
| `water` | How high the water stands: a number, or `(value) => height`. Leave it out for dry land |
| `sea` | The color of the water |
| `light` | `"day"` (dark teal behind), `"sunset"` (orange), `"noon"` (blue) or `"night"` (dark blue) |
| `back` | Two background colors, `[middle, edges]` |
| `snow` | How much snow lies on everything, 0 to 1 |
| `place` | A list of the things below |
| `value` | The number to start with, 0 to 1 (0.5) |
| `view` | `{ turn, up, zoom }` (0.6, 0.25, 1). The whole world always fits, and `up` looks from higher |
| `saved` | Light you saved earlier, so it opens faster |
| `drag` | `false` stops people turning it |
| `detail` | `"light"` for less detail. Touch devices get this by themselves |
| `progress` | A function that gets 0 to 1 while it builds |

| Thing | How to place it |
| --- | --- |
| Your drawing | `svg(markup, { at, tall, fat, floats, body })` |
| Any of the 50 icons | `icon("rocket", { at, tall, color })` |
| Trees and plants | `tree({ at, tall, leaves })`, `palms([x, z, tall], …)`, `firs([x, z, tall], …)`, `cacti([x, z, tall], …)`, `shrubs([x, z, size], …)`, `grass()`, `driftwood({ at })` |
| Rocks | `cliff([w, h, d], { at })`, `boulder([x, z, size], …)`, `pebbles()` |
| Buildings | `cabin({ at, snow, lit })`, `wall({ at, wide, tall, paint, art, ruined })` |
| Light and smoke | `lamp({ at, lit })`, `smoke({ at, much, low })` |
| Your own shapes | `block([w, h, d], { at, of })`, `round([[radius, height], …], { at, of })`, where `of` is a color, `"stone"` or `"wood"` |

Things stand on the ground by themselves. Those with `at` also take `turn`, `tilt` (leans to its left), `lean` (leans towards you), `size` and `lift` (how far above the ground).

`moves: (value, time) => ({ y: value * 2 })` moves one with the number, or over `time` in seconds. It adds to `x`, `y`, `z`, `turn`, `tilt` and `lean`, and multiplies `size`, so `size: 0` hides it. `lit`, `much` and the `glow` of a `block` or `round` are functions of the same two. A cabin's windows are lit unless you pass `lit`.

There is one water level for the whole world. To make water creep along a ditch, give its floor a slope in your own `land`.

### Open it faster

The soft light is worked out in the browser the first time. Save it once and ship the file:

```js
const file = await scene.save(); // a Blob of about 300 KB
world(canvas, { ...options, saved: "/island.light" });
```

Save it again after you change the world. If things were added, moved or recolored, the old file is skipped with a warning in the console.

### Good to know

- **React:** building takes a moment, so the component may be gone before it's ready:

  ```jsx
  useEffect(() => {
    let gone = false, scene;
    world(canvas.current, options).then((made) => { if (gone) made.destroy(); else scene = made; });
    return () => { gone = true; scene?.destroy(); };
  }, []);
  ```
- **Logos as islands:** use a mark without a background, or the island is a square. Thin lines make thin land.
- **Lights:** up to 8 per world. A cabin uses 3, and each `lamp` or glowing shape uses 1.
- **One or two per page:** each world has its own WebGL context. Drawing stops off screen and when nothing moves.
- **Reduced motion:** the number still works, but nothing drifts or glides.
- **No WebGL 2:** `world()` rejects, so show a picture there.
- **Screen readers:** give the canvas `role="img"` and an `aria-label`, and keep the number as text nearby.
- **Tested in desktop Chrome.** It hasn't been tried on real phones yet.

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

MIT. The worlds include [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh), also [MIT](THIRD-PARTY.txt). The demo pages use [Inter](https://github.com/rsms/inter), under the [SIL Open Font License](demo/inter-LICENSE.txt).
