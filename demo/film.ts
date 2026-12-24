import { BufferTarget, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat } from "mediabunny";
import { encodeGif } from "./gif";
import { drawScene, type Scene } from "./scene";

export interface Job { /** Longest side of the file, in pixels. */ side: number; fps: number; stale(): boolean; onProgress(part: number): void }
const sheet = (scene: Scene, side: number, options?: CanvasRenderingContext2DSettings) => {
  const scale = side / Math.max(scene.w, scene.h), canvas = document.createElement("canvas"), even = (v: number) => 2 * Math.round((v * scale) / 2); // video needs even sides
  canvas.width = even(scene.w); canvas.height = even(scene.h);
  return canvas.getContext("2d", options)!;
};
export const canClear = () => canEncodeVideo("vp9", { width: 1080, height: 1080, bitrate: 6e6, alpha: "keep" });

/** Draws one finished frame, waiting for anything still being shaped. */
async function shoot(g: CanvasRenderingContext2D, scene: Scene, t: number) {
  for (let tries = 0; !drawScene(g, scene, t, true); tries++) { if (tries > 200) throw new Error("Part of this scene couldn’t be drawn. Try another picture."); await new Promise((next) => setTimeout(next, 25)); }
}

/** Films a scene frame by frame, so it is smooth however slow the computer is. `clear` keeps the see-through parts. Undefined once `stale`. */
export async function makeVideo(scene: Scene, { side, fps, stale, onProgress }: Job, clear = false): Promise<Blob | undefined> {
  const g = sheet(scene, side), { width, height } = g.canvas, codec = clear ? "vp9" : "avc", alpha = clear ? "keep" : "discard", bitrate = Math.round(width * height * fps * (clear ? 0.1 : 0.18));
  if (!(await canEncodeVideo(codec, { width, height, bitrate, alpha }))) throw new Error(clear ? "This browser can’t make see-through video. Use the GIF, or try Chrome." : "This browser can’t make MP4 video. Try the latest Chrome, Edge or Safari.");
  return record(g.canvas, (i) => shoot(g, scene, i / fps), Math.round(scene.length * fps), { fps, stale, onProgress }, codec, bitrate);
}

/** Films a canvas: `draw` puts frame i on it, and nothing is captured until that is done. */
export async function record(canvas: HTMLCanvasElement, draw: (i: number) => void | Promise<void>, count: number, { fps, stale, onProgress }: Omit<Job, "side">, codec: "avc" | "vp9", bitrate: number): Promise<Blob | undefined> {
  const clear = codec === "vp9", target = new BufferTarget(), output = new Output({ format: clear ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: "in-memory" }), target }), source = new CanvasSource(canvas, { codec, bitrate, alpha: clear ? "keep" : "discard", keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: fps });
  await output.start();
  for (let i = 0; i < count; i++) {
    await draw(i);
    await source.add(i / fps, 1 / fps);
    onProgress((i + 1) / count);
    if (i % 4 === 3) { await new Promise((next) => setTimeout(next)); if (stale()) { await output.cancel(); return; } }
  }
  await output.finalize();
  return new Blob([target.buffer!], { type: clear ? "video/webm" : "video/mp4" });
}

export async function makeLoop(scene: Scene, { side, fps, stale, onProgress }: Job): Promise<Blob | undefined> {
  const g = sheet(scene, side, { willReadFrequently: true }), { width, height } = g.canvas, count = Math.round(scene.length * fps), frames: Uint8ClampedArray[] = [];
  for (let i = 0; i < count; i++) {
    await shoot(g, scene, i / fps);
    frames.push(g.getImageData(0, 0, width, height).data);
    onProgress((i + 1) / count);
    if (i % 3 === 2) { await new Promise((next) => setTimeout(next)); if (stale()) return; }
  }
  const bytes = await encodeGif(frames, { width, height, fps, edge: "#ffffff", stale });
  return bytes && new Blob([bytes], { type: "image/gif" });
}
