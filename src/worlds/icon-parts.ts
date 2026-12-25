// Turns the parts of moodmark's icons into triangles.
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import type { Part } from "../icon-engine";

export const shapesOf = (path: string) => new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`).paths.flatMap((p) => p.toShapes());
export function part(p: Part): T.BufferGeometry {
  const round = p.round ?? 0.05;
  if (p.push) { const deep = p.deep ?? 0.2, puff = p.puff ?? 0, size = Math.min(0.15, round + puff * 0.7), shapes = shapesOf(p.push), g = new T.ExtrudeGeometry(shapes, { depth: Math.max(0.01, 2 * deep - 2 * round), bevelEnabled: true, bevelSize: size * 50, bevelOffset: -size * 50, bevelThickness: round + puff, bevelSegments: puff ? 8 : 4, curveSegments: 16 }); g.translate(-50, -50, -Math.max(0.01, 2 * deep - 2 * round) / 2).scale(0.02, -0.02, 1); const ix = g.index; if (ix) { const a = ix.array; for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1]!, a[i]!]; } else for (const k of Object.values(g.attributes)) { const a = k.array as Float32Array, n = k.itemSize; for (let i = 0; i < k.count; i += 3) for (let j = 0; j < n; j++) { const t = a[i * n + j]!; a[i * n + j] = a[(i + 1) * n + j]!; a[(i + 1) * n + j] = t; } } g.computeVertexNormals(); return g; }
  if (p.spin) { const pts = shapesOf(p.spin)[0]!.getPoints(20), n = pts.length, right = pts.map((v) => v.x >= 49.99), start = right.findIndex((v, i) => v && !right[(i + n - 1) % n]); const line: T.Vector2[] = []; for (let i = 0; i < n; i++) { const v = pts[(Math.max(0, start) + i) % n]!; if (v.x >= 49.99) line.push(new T.Vector2(Math.max(0, (v.x - 50) / 50), (50 - v.y) / 50)); } if (line[0]!.y > line.at(-1)!.y) line.reverse(); return new T.LatheGeometry([new T.Vector2(0, line[0]!.y), ...line, new T.Vector2(0, line.at(-1)!.y)], 48); }
  if (p.box) { const [a, b, c] = p.box; return new RoundedBoxGeometry(a * 2, b * 2, c * 2, 4, Math.min(round, a, b, c) * 0.99); }
  if (p.ball) return new T.IcosahedronGeometry(p.ball, 4);
  if (p.disc) { const [a, b] = p.disc, q = Math.min(round, a, b) * 0.98; return new T.LatheGeometry([new T.Vector2(0, -b), ...Array.from({ length: 6 }, (_, i) => new T.Vector2(a - q + q * Math.sin((i / 5) * Math.PI / 2), -b + q - q * Math.cos((i / 5) * Math.PI / 2))), ...Array.from({ length: 6 }, (_, i) => new T.Vector2(a - q + q * Math.cos((i / 5) * Math.PI / 2), b - q + q * Math.sin((i / 5) * Math.PI / 2))), new T.Vector2(0, b)], 56).rotateX(Math.PI / 2); }
  if (p.ring) return new T.TorusGeometry(p.ring[0], p.ring[1], 14, 48);
  if (p.arch) { const [r, w, leg] = p.arch, pts = [new T.Vector3(r, -leg, 0), ...Array.from({ length: 13 }, (_, i) => new T.Vector3(r * Math.cos((i / 12) * Math.PI), r * Math.sin((i / 12) * Math.PI), 0)), new T.Vector3(-r, -leg, 0)]; return new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, "centripetal"), 48, w, 12); }
  if (p.rod) return new T.CapsuleGeometry(p.rod[0], p.rod[1] * 2, 8, 16).rotateZ(Math.PI / 2);
  throw new Error("This icon has a part that the city can't build.");
}
