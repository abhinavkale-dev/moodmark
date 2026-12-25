import { record } from "./film";
import { view, type View } from "./city/view";
import { MOST, rowsOf } from "./city/word";

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const canvas = $<HTMLCanvasElement>("view"), box = $<HTMLInputElement>("word"), note = $("note"), buttons = [...document.querySelectorAll("button")], calm = matchMedia("(prefers-reduced-motion: reduce)"), made = note.innerHTML;
const phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820, FPS = 60, FILM = { width: 1920, height: 1080, bitrate: 24e6 };
let city: View, rows: string[] = [], filming = false, sharp = 1, before = 0, slow = 0, tried = 0, took: number[] = [], sized = "";

const say = (text: string) => { if (text) note.textContent = text; else note.innerHTML = made; };
const label = () => canvas.setAttribute("aria-label", `A small 3D city with giant letters that spell ${rows.join(" ")}`);
/** Matches the drawing to its place on screen, with a limit on pixels so big screens stay smooth. */
function fit() {
  const { clientWidth: w, clientHeight: h } = $("stage"), scale = Math.min(Math.min(devicePixelRatio, 2), Math.sqrt((phone ? 1.3e6 : 3.6e6) / (w * h))) * sharp, size = `${Math.round(w * scale)} ${Math.round(h * scale)}`;
  if (size === sized || !w || !h) return; sized = size; const [a, b] = size.split(" ").map(Number); city.resize(a!, b!); if (calm.matches) rest();
}
/** For people who ask for less motion: the finished word, holding still. */
const rest = () => { city.skip(); city.settle(); city.frame(0); };
function build(text: string) {
  const next = rowsOf(text); if (!next.length) { say("The city can build letters A to Z, numbers and ! ? . ' - + # ♥"); box.focus(); return; }
  rows = next; const kept = rows.join("").replaceAll(" ", "").length, typed = [...text.replace(/\s/g, "")].length; say(kept < typed ? `The city has room for A to Z, numbers and a few signs, in two rows of ${MOST}.` : "");
  const url = new URL(location.href); url.searchParams.set("w", rows.join(" ")); history.replaceState(null, "", url); label(); city.build(rows); if (calm.matches) rest();
}
const save = (blob: Blob, end: string) => { const url = URL.createObjectURL(blob); Object.assign(document.createElement("a"), { href: url, download: `${rows.join("-").replace(/[^A-Z0-9-]+/g, "-").toLowerCase() || "city"}.${end}` }).click(); setTimeout(() => URL.revokeObjectURL(url), 6e4); };
/** Takes the city off the screen's clock and size while `work` runs. */
async function studio(work: () => Promise<void>) {
  filming = true; buttons.forEach((b) => (b.disabled = true)); box.disabled = true;
  try { city.resize(FILM.width, FILM.height); await work(); } catch (e) { say(e instanceof Error ? e.message : "That didn’t work. Try again."); }
  sized = ""; fit(); buttons.forEach((b) => (b.disabled = false)); box.disabled = false; filming = false; before = 0;
}

/** A computer that can't keep up gets fewer pixels, unless that doesn't help: then something else sets the pace, like a battery saver. */
function pace(dt: number) {
  if (tried < 0) return; took.push(dt); if (took.length < 60) return; const mid = took.sort((a, b) => a - b)[30]!; took = [];
  if (tried && mid > slow * 0.9) { sharp = 1; tried = -1; fit(); } else if (mid > 0.024 && sharp > 0.5) { slow = mid; tried++; sharp *= 0.7; fit(); } else tried = -1;
}
function loop(now: number) {
  requestAnimationFrame(loop); if (filming || calm.matches) return;
  const dt = before ? (now - before) / 1000 : 0; before = now; city.frame(Math.min(dt, 0.05));
  if (dt > 0 && dt < 0.2 && !city.lighting) pace(dt);
}

try {
  await document.fonts.load("800 150px Inter"); city = await view(canvas, phone);
  const asked = new URLSearchParams(location.search).get("w") ?? ""; rows = rowsOf(asked); if (!rows.length) rows = ["MOOD", "MARK"]; else box.value = rows.join(" ");
  label(); city.build(rows); fit(); new ResizeObserver(() => { if (!filming) fit(); }).observe($("stage")); calm.addEventListener("change", () => { before = 0; if (calm.matches) rest(); }); requestAnimationFrame(loop);
  canvas.addEventListener("webglcontextlost", () => say("The city stopped because the graphics card was busy. Reload the page to start again."));
  $("form").addEventListener("submit", (e) => { e.preventDefault(); if (phone) box.blur(); build(box.value); });
  $("link").addEventListener("click", async () => { const url = new URL(location.href); url.searchParams.set("w", rows.join(" ")); try { await navigator.clipboard.writeText(url.href); say("Link copied. Anyone who opens it sees your word go up."); } catch { say(url.href); } });
  $("picture").addEventListener("click", () => studio(async () => { city.skip(); city.settle(); city.frame(0); const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done)); if (!blob) throw new Error("This browser couldn’t make the picture. Try Chrome."); save(blob, "png"); say("Picture saved."); }));
  $("video").addEventListener("click", () => studio(async () => {
    const { canEncodeVideo } = await import("mediabunny"); if (!(await canEncodeVideo("avc", FILM))) throw new Error("This browser can’t make MP4 video. Try the latest Chrome, Edge or Safari.");
    city.replay(rows); city.settle(); const film = await record(canvas, () => city.frame(1 / FPS), Math.round((city.length + 2) * FPS), { fps: FPS, stale: () => false, onProgress: (part) => say(`Filming, ${Math.round(part * 100)}% done`) }, "avc", FILM.bitrate); save(film!, "mp4"); say("Video saved.");
  }));
} catch (e) { console.error(e); say("This browser can’t draw the city. Try the latest Chrome, Edge, Safari or Firefox."); buttons.forEach((b) => (b.disabled = true)); }
