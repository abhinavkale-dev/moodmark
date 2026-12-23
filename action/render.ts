// Runs in the build machine's Chrome. action/run.mjs serves the job and receives the pictures.
import { readShape } from "../src/shape";
import type { Finish } from "../src/renderer";
import { frame, paint, type Look } from "../demo/gif";
import { LOOPS } from "./loops";
import { animate } from "./webp";

const FPS = 25;
const post = (path: string, body: BodyInit) => fetch(path, { method: "POST", body });

try {
  const { svg, color, finish, size } = (await (await fetch("/job")).json()) as { svg: string; color: string; finish: Finish; size: number };
  const shape = await readShape(svg, color), canvas = document.createElement("canvas"), g = canvas.getContext("2d")!;
  canvas.width = canvas.height = size;
  const looks = Object.entries(LOOPS).map(([name, move]) => ({ name, look: { shape, move, finish, edge: color, samples: [1, 3] } satisfies Look }));

  // One crop for all of them, so the logo keeps its size when the status changes.
  const crop = frame(...looks.map(({ look }) => look));

  for (const { name, look } of looks) {
    const count = name === "idle" ? 1 : Math.round(look.move.length * FPS), frames: Uint8Array[] = [];
    for (let i = 0; i < count; i++) {
      paint(g, look, crop, i / count);
      const file = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.86));
      if (!file) throw new Error("Chrome couldn’t save a frame.");
      frames.push(new Uint8Array(await file.arrayBuffer()));
    }
    await post(`/${name}`, animate(frames, size, 1000 / FPS));
  }
  await post("/done", "");
} catch (error) {
  await post("/error", error instanceof Error ? error.message : String(error));
}
