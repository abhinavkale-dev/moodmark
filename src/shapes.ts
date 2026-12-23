import { release } from "./renderer.js";
import { readShape, type Shape } from "./shape.js";

const shapes = new Map<string, { shape: Promise<Shape>; users: number }>();

async function markup(svg: string): Promise<string> {
  if (svg.trimStart().startsWith("<") || /<([\w-]+:)?svg[\s>]/i.test(svg)) return svg;
  const response = await fetch(svg);
  if (!response.ok) throw new Error(`moodmark: couldn't load ${svg} (${response.status}).`);
  return response.text();
}

/** Reads a logo once, however many places show it. Call `free` when done with it. */
export function borrow(svg: string, color: string): { shape: Promise<Shape>; free(): void } {
  const key = color + svg;
  let entry = shapes.get(key);
  if (!entry) shapes.set(key, (entry = { shape: markup(svg).then((text) => readShape(text, color)), users: 0 }));
  const { shape } = entry;
  entry.users++;
  return { shape, free() { if (!--entry.users) { shapes.delete(key); shape.then(release, () => {}); } } };
}
