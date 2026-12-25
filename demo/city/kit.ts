import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { ICONS } from "../../src/icon-set";
import { palette, type Part, type Pose } from "../../src/icon-engine";

type Lot = { geo: T.BufferGeometry; rough: number; glow: boolean; live: boolean; m: T.Matrix4[]; c: T.Color[]; o: number[] };
let lots = new Map<string, Lot>(), boards: T.Mesh[] = [];
const geos = new Map<string, T.BufferGeometry>(), colors = new Map<string, T.Color>();
const col = (c: string | T.Color) => { if (typeof c !== "string") return c; let k = colors.get(c); if (!k) colors.set(c, (k = new T.Color(c))); return k; };
export const geo = (key: string, make: () => T.BufferGeometry) => { let g = geos.get(key); if (!g) { geos.set(key, (g = make())); } return g; };
let now = new T.Matrix4(), own = -1;
/** Sets where something is, from where it was placed. Scale 0 hides it. */
export type Pose4 = (t: number, m: T.Matrix4) => void;
let movers: { base: T.Matrix4; pose: Pose4; out: T.Matrix4 }[] = [];
/** Everything `build` draws moves together, wherever `pose` puts it at time t. */
export function moving(pose: Pose4, build: () => void) { if (own >= 0) throw new Error("Something that moves can't hold something else that moves."); const was = now; own = movers.push({ base: now.clone(), pose, out: new T.Matrix4() }) - 1; now = new T.Matrix4(); build(); own = -1; now = was; }
const pv = new T.Vector3(), pq = new T.Quaternion(), pe = new T.Euler(), ps = new T.Vector3();
export const put = (m: T.Matrix4, x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = sx, sz = sx, rz = 0, rx = 0) => m.compose(pv.set(x, y, z), pq.setFromEuler(pe.set(rx, ry, rz, "YXZ")), ps.set(sx, sy, sz));
/** Draws `fn` moved to x, y, z, turned by `ry` and scaled by `s`. */
export function at(x: number, y: number, z: number, fn: () => void, ry = 0, s = 1, tilt = [0, 0]) { const was = now; now = was.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(tilt[0], ry, tilt[1], "YXZ")), new T.Vector3(s, s, s))); fn(); now = was; }
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
export function add(key: string, make: () => T.BufferGeometry, color: string | T.Color, x: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number; rough?: number; glow?: boolean } = {}) {
  const rough = o.rough ?? 0.75, id = `${key}|${rough}|${!!o.glow}|${own >= 0}`; let lot = lots.get(id); if (!lot) lots.set(id, (lot = { geo: geo(key, make), rough, glow: !!o.glow, live: own >= 0, m: [], c: [], o: [] }));
  M.compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, "YXZ")), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)); lot.m.push(now.clone().multiply(M)); lot.c.push(col(color)); lot.o.push(own);
}
const r2 = (v: number) => Math.round(v * 100) / 100;
/** A sharp box standing on y. Cheap: use it for small things. */
export const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string | T.Color, o: Parameters<typeof add>[6] = {}) => add("box", () => new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), c, x, y, z, { ...o, sx: w, sy: h, sz: d });
/** A box with soft edges, standing on y. */
export const block = (x: number, y: number, z: number, w: number, h: number, d: number, c: string | T.Color, r = 0.25, o: Parameters<typeof add>[6] = {}) => { r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); add(`rb${r2(w)},${r2(h)},${r2(d)},${r2(r)}${own < 0}`, () => new RoundedBoxGeometry(w, h, d, own < 0 ? 3 : 2, r).translate(0, h / 2, 0), c, x, y, z, o); };
export const ball = (x: number, y: number, z: number, r: number, c: string | T.Color, o: Parameters<typeof add>[6] = {}) => add(`ball${own < 0 ? 3 : r < 0.6 ? 1 : 2}`, () => new T.IcosahedronGeometry(1, own < 0 ? 3 : r < 0.6 ? 1 : 2), c, x, y, z, { sx: r, sy: r, sz: r, ...o });
export const can = (x: number, y: number, z: number, r: number, h: number, c: string | T.Color, o: Parameters<typeof add>[6] = {}, top = 1) => add(`can${top}${own < 0}`, () => new T.CylinderGeometry(top, 1, 1, own < 0 ? 40 : 14).translate(0, 0.5, 0), c, x, y, z, { ...o, sx: r, sy: h, sz: r });
/** A rounded slab from a flat shape in x and z. */
export const slab = (key: string, shape: () => T.Shape[], x: number, y: number, z: number, h: number, c: string, o: Parameters<typeof add>[6] = {}, bevel = 0) => add(`slab${key}${r2(h)}`, () => new T.ExtrudeGeometry(shape(), { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, bevel).rotateX(-Math.PI / 2), c, x, y, z, o);
export const rounded = (w: number, d: number, r: number, hole = 0) => { const make = (s: T.Path, a: number, b: number, q: number) => { s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.absarc(a - q, -b + q, q, -Math.PI / 2, 0, false); s.lineTo(a, b - q); s.absarc(a - q, b - q, q, 0, Math.PI / 2, false); s.lineTo(-a + q, b); s.absarc(-a + q, b - q, q, Math.PI / 2, Math.PI, false); s.lineTo(-a, -b + q); s.absarc(-a + q, -b + q, q, Math.PI, Math.PI * 1.5, false); return s; }; const s = make(new T.Shape(), w / 2, d / 2, r) as T.Shape; if (hole) s.holes.push(make(new T.Path(), w / 2 - hole, d / 2 - hole, Math.max(0.1, r - hole))); return [s]; };
export const shapesOf = (path: string) => new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`).paths.flatMap((p) => p.toShapes());

/** One of moodmark's icons as solid geometry. It is `s` × 2 tall and stands on y. */
export function icon(name: keyof typeof ICONS, x: number, y: number, z: number, s: number, ry = 0, main?: string, when?: (t: number) => number) {
  const d = (ICONS as any)[name], rest = 1.1, shift = (x * 0.37 + z * 0.61 + name.length * 0.9 + 100) % 7, clock = when ?? ((t: number) => (t * 0.8 + shift) % (d.seconds + rest)), inks = palette(d.colors, main);
  const place = (p: Pose | undefined, pivot: readonly number[] = [0, 0, 0]) => { const k = Math.max(0, p?.s ?? 1); return new T.Matrix4().compose(new T.Vector3(pivot[0]! + (p?.x ?? 0), pivot[1]! + (p?.y ?? 0), pivot[2]! + (p?.z ?? 0)), new T.Quaternion().setFromEuler(new T.Euler(p?.rx ?? 0, p?.ry ?? 0, p?.rz ?? 0, "YXZ")), new T.Vector3(k * (p?.sx ?? 1), k * (p?.sy ?? 1), k * (p?.sx ?? 1))).multiply(new T.Matrix4().makeTranslation(-pivot[0]!, -pivot[1]!, -pivot[2]!)); };
  let last = NaN, poses: Record<string, Pose> = {}; const parts = d.parts as Part[];
  at(x, y + s, z, () => [...new Set(parts.map((p) => p.group))].forEach((group) => moving((t, m) => {
    if (t !== last) { poses = d.move(Math.min(d.seconds, Math.max(0, clock(t)))); last = t; } m.copy(place(poses.all, d.pivots?.all ?? [0, -1, 0])); if (group) m.multiply(place(poses[group], d.pivots?.[group]));
  }, () => {
    parts.forEach((p, i) => { if (p.group !== group) return;
      const [r, g, b] = inks[p.color] ?? new T.Color(p.color).toArray(), o = { rx: p.turn?.[0], ry: p.turn?.[1], rz: p.turn?.[2], rough: p.matte ? 0.8 : 0.4 };
      add(`${name}${i}`, () => part(p), new T.Color().setRGB(r, g, b, T.LinearSRGBColorSpace), p.at?.[0] ?? 0, p.at?.[1] ?? 0, p.at?.[2] ?? 0, o);
    });
  })), ry, s);
}
function part(p: Part): T.BufferGeometry {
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
/** A drawn line with round ends, as a shape. */
const ribbon = (pts: T.Vector2[], r: number) => { const n = pts.length, ang = (i: number) => { const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n - 1, i + 1)]!; return Math.atan2(b.y - a.y, b.x - a.x); }, off = (i: number, t: number) => new T.Vector2(pts[i]!.x + Math.cos(t) * r, pts[i]!.y + Math.sin(t) * r), out: T.Vector2[] = []; for (let i = 0; i < n; i++) out.push(off(i, ang(i) - Math.PI / 2)); for (let k = 1; k < 8; k++) out.push(off(n - 1, ang(n - 1) - Math.PI / 2 + (k * Math.PI) / 8)); for (let i = n - 1; i >= 0; i--) out.push(off(i, ang(i) + Math.PI / 2)); for (let k = 1; k < 8; k++) out.push(off(0, ang(0) + Math.PI / 2 + (k * Math.PI) / 8)); return new T.Shape(out); };
/** A drawn logo as a solid figure: every color sits a little in front of the one before. Stands on y, `tall` high. */
export function figure(svg: string, x: number, y: number, z: number, tall: number, deep: number, ry = 0) {
  const data = new SVGLoader().parse(svg), all = data.paths.flatMap((p) => { const st = (p.userData as any).style; return st.fill !== "none" ? p.toShapes().map((s) => ({ s, c: p.color.clone() })) : p.subPaths.map((l) => ({ s: ribbon(l.getPoints(16), st.strokeWidth / 2), c: new T.Color().setStyle(st.stroke) })); }), size = new T.Box2(); for (const { s } of all) for (const v of s.getPoints(8)) size.expandByPoint(v);
  const k = tall / (size.max.y - size.min.y), mid = (size.max.x + size.min.x) / 2, id = svg.length + svg.slice(-60);
  at(x, y, z, () => all.forEach(({ s, c }, i) => { const b = new T.Box2().setFromPoints(s.getPoints(8)), small = Math.min(b.max.x - b.min.x, b.max.y - b.min.y) * k, bevel = Math.min(i ? 0.16 : 0.9, small * 0.28); add(`fig${id}${i}`, () => { const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.02, (deep - bevel * 2) / k), bevelEnabled: true, bevelSize: bevel / k, bevelOffset: -bevel / k, bevelThickness: bevel / k, bevelSegments: 6, curveSegments: 20 }); g.translate(-mid, -size.max.y, 0).rotateX(Math.PI).scale(k, k, k).translate(0, 0, deep / 2 - bevel); return g; }, c, 0, 0, i * 0.17, { rough: 0.45 }); }), ry);
}
/** Words painted on a flat board that faces +z. */
export function sign(text: string, x: number, y: number, z: number, h: number, bg: string, ink: string, ry = 0, wide = 0) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, font = "800 150px Inter"; g.font = font; const w = Math.max(g.measureText(text).width + 90, wide * 200); c.width = w; c.height = 200; g.fillStyle = bg; g.fillRect(0, 0, w, 200); g.font = font; g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, 108);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 16; const wide2 = (w / 200) * h, m = new T.Mesh(new T.PlaneGeometry(wide2, h), new T.MeshStandardMaterial({ map, roughness: 0.7 }));
  box(x, y, z, wide2 + 0.24, h + 0.24, 0.5, bg, { ry }); m.position.set(x, y + 0.12 + h / 2, z).add(new T.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(0.27)); m.rotation.y = ry; m.applyMatrix4(now); m.receiveShadow = true; boards.push(m);
}
const W = new T.Matrix4(), GONE = /^slab[LF]:/;
/** Something built: `still` never moves, `live` does. */
export interface Batch { still: T.Group; live: T.Group; pose(t: number): void; drop(): void }
/** Gathers what `build` draws, and lets the page draw in between. Nothing else may build meanwhile. */
export async function gatherSlowly(build: () => Promise<void>) { const was = [lots, movers, boards] as const; lots = new Map(); movers = []; boards = []; await build(); const mine = { lots, movers, boards }; [lots, movers, boards] = was; return mine; }
/** Builds with everything `build` draws. Materials are the caller's, one per roughness. */
export function batch(build: (() => void) | Awaited<ReturnType<typeof gatherSlowly>>, material: (rough: number, glow: boolean, moves: boolean) => T.Material): Batch {
  const was = [lots, movers, boards] as const, still = new T.Group(), live = new T.Group(), alive: { mesh: T.InstancedMesh; m: T.Matrix4[]; o: number[] }[] = [], used: string[] = [];
  if (typeof build === "function") { lots = new Map(); movers = []; boards = []; build(); } else ({ lots, movers, boards } = build); const mine = movers;
  for (const [id, { geo, rough, glow, live: moves, m, c, o }] of lots) {
    const mesh = new T.InstancedMesh(geo, material(rough, glow, moves), m.length); m.forEach((v, i) => { mesh.setMatrixAt(i, v); mesh.setColorAt(i, c[i]!); }); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData = { rough, glow };
    if (GONE.test(id)) used.push(id.split("|")[0]!); (moves ? live : still).add(mesh); if (moves) { mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); alive.push({ mesh, m, o }); }
  }
  if (boards.length) still.add(...boards); [lots, movers, boards] = was;
  return { still, live,
    pose(t) { for (const v of mine) { v.pose(t, W.identity()); v.out.multiplyMatrices(v.base, W); } for (const { mesh, m, o } of alive) { for (let i = 0; i < m.length; i++) mesh.setMatrixAt(i, W.multiplyMatrices(mine[o[i]!]!.out, m[i]!)); mesh.instanceMatrix.needsUpdate = true; } },
    drop() { for (const g of [still, live]) { g.removeFromParent(); g.children.forEach((c) => (c as T.InstancedMesh).isInstancedMesh && (c as T.InstancedMesh).dispose()); } for (const key of used) { geos.get(key)?.dispose(); geos.delete(key); } } };
}
