import { FRAGMENT, VERTEX } from "./shader.js";
import { N, type Shape } from "./shape.js";
import { clamp, type Pose } from "./motion.js";

export const FINISHES = ["plastic", "ceramic", "metal", "chrome", "glass"] as const;
export type Finish = (typeof FINISHES)[number];
export const LIGHT: readonly [number, number] = [-0.55, 1];

export interface Frame { pose: Pose; turn: number; clock: number; shadow: boolean; /** Rays across a pixel, then across a pixel on the outline. */ samples: readonly [number, number]; finish?: Finish; light?: readonly [number, number]; /** How much the camera sees. Default: fits the logo, or the logo and its shadow. */ view?: number }

const UNIFORMS = ["F", "C", "R", "rot", "body", "morph", "fx", "T", "depth", "S", "form", "ink", "sun"] as const;
type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

// One WebGL context draws every logo on the page; browsers only allow a handful.
let canvas: HTMLCanvasElement | undefined, gl: WebGL2RenderingContext | null = null, uniforms: Uniforms;
const restored = new Set<() => void>();
let textures = new WeakMap<Shape, [WebGLTexture, WebGLTexture]>();

function setup(g: WebGL2RenderingContext) {
  const program = g.createProgram()!;
  for (const [type, source] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = g.createShader(type)!;
    g.shaderSource(shader, source);
    g.compileShader(shader);
    g.attachShader(program, shader);
  }
  g.linkProgram(program);
  if (!g.getProgramParameter(program, g.LINK_STATUS) && !g.isContextLost()) throw new Error(`moodmark: ${g.getProgramInfoLog(program)}`);
  g.useProgram(program);
  uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, g.getUniformLocation(program, name)])) as Uniforms;
  g.uniform1i(uniforms.F, 0);
  g.uniform1i(uniforms.C, 1);
  g.enable(g.SCISSOR_TEST);
  textures = new WeakMap();
}

/** False when this browser has no WebGL 2. */
export function supported(onRestore: () => void): boolean {
  restored.add(onRestore);
  if (canvas) return !!gl;
  canvas = document.createElement("canvas");
  gl = canvas.getContext("webgl2", { antialias: false });
  if (!gl) return false;
  setup(gl);
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => { setup(gl!); restored.forEach((redraw) => redraw()); });
  return true;
}

function upload(g: WebGL2RenderingContext, slot: number, internal: number, format: number, type: number, data: ArrayBufferView): WebGLTexture {
  const texture = g.createTexture()!;
  g.activeTexture(g.TEXTURE0 + slot);
  g.bindTexture(g.TEXTURE_2D, texture);
  g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
  g.texImage2D(g.TEXTURE_2D, 0, internal, N, N, 0, format, type, data);
  for (const key of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, key, g.LINEAR);
  for (const key of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, key, g.CLAMP_TO_EDGE);
  return texture;
}

export function release(shape: Shape) {
  textures.get(shape)?.forEach((texture) => gl!.deleteTexture(texture));
  textures.delete(shape);
}

/** False when nothing could be drawn. */
export function render(target: HTMLCanvasElement, shape: Shape, { pose: p, turn, clock, shadow, samples, finish = "plastic", light = LIGHT, view = shadow ? 2.42 : shape.wide ? 1.9 : 1.62 }: Frame): boolean {
  const w = target.width, h = target.height, g = gl!, c = canvas!;
  if (!w || !h || g.isContextLost()) return false;
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  let pair = textures.get(shape);
  if (!pair) textures.set(shape, (pair = [upload(g, 0, g.R16F, g.RED, g.FLOAT, shape.distance), upload(g, 1, g.RGB8, g.RGB, g.UNSIGNED_BYTE, shape.color)]));
  pair.forEach((texture, slot) => { g.activeTexture(g.TEXTURE0 + slot); g.bindTexture(g.TEXTURE_2D, texture); });
  g.viewport(0, 0, w, h);
  g.scissor(0, 0, w, h);
  g.clearColor(0, 0, 0, 0);
  g.clear(g.COLOR_BUFFER_BIT);
  g.uniform2f(uniforms.R, w, h);
  g.uniform4f(uniforms.rot, p.yaw + turn, p.pitch, p.roll, p.twist);
  g.uniform4f(uniforms.body, 0, p.y, p.sx, p.sy);
  g.uniform4f(uniforms.morph, clamp(p.melt), clamp(p.check), p.ripple, clamp(p.fade));
  g.uniform4f(uniforms.fx, clock * 11, shadow ? 1 : 0, view, FINISHES.indexOf(finish));
  g.uniform2f(uniforms.sun, ...(light as [number, number]));
  g.uniform1f(uniforms.T, clock);
  g.uniform1f(uniforms.depth, shape.depth);
  g.uniform4f(uniforms.form, ...shape.form);
  g.uniform3f(uniforms.ink, ...shape.ink);
  g.uniform2f(uniforms.S, ...(samples as [number, number]));
  g.drawArrays(g.TRIANGLES, 0, 3);
  const flat = target.getContext("2d")!;
  flat.clearRect(0, 0, w, h);
  flat.drawImage(c, 0, c.height - h, w, h, 0, 0, w, h);
  return true;
}

/** Reads what `render` just drew without making the page wait for the graphics chip. Call it right after `render`. */
export async function capture(w: number, h: number): Promise<ImageData | undefined> {
  const g = gl!, buffer = g.createBuffer(), bytes = new Uint8Array(w * h * 4), image = new ImageData(w, h);
  g.bindBuffer(g.PIXEL_PACK_BUFFER, buffer);
  g.bufferData(g.PIXEL_PACK_BUFFER, bytes.length, g.STREAM_READ);
  g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, 0);
  g.bindBuffer(g.PIXEL_PACK_BUFFER, null);
  const fence = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0);
  g.flush();
  if (!fence) return;
  let status: number;
  while ((status = g.clientWaitSync(fence, 0, 0)) === g.TIMEOUT_EXPIRED) await new Promise((done) => setTimeout(done, 8));
  g.deleteSync(fence);
  if (status !== g.WAIT_FAILED && !g.isContextLost()) {
    g.bindBuffer(g.PIXEL_PACK_BUFFER, buffer);
    g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, bytes);
    g.bindBuffer(g.PIXEL_PACK_BUFFER, null);
  }
  g.deleteBuffer(buffer);
  if (!bytes.some(Boolean)) return;
  // WebGL's rows start at the bottom and its colors are already multiplied by alpha.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const from = ((h - 1 - y) * w + x) * 4, to = (y * w + x) * 4, a = bytes[from + 3]!;
    for (let c = 0; c < 3; c++) image.data[to + c] = a ? (bytes[from + c]! * 255) / a : 0;
    image.data[to + 3] = a;
  }
  return image;
}
