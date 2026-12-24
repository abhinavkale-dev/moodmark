import { ease } from "../src/motion";
import { headline } from "./scene";
import { glyph } from "./things";
import { aspect, type Piece, type Shot, type V3, type World } from "./world";

const { sin, cos, PI, max, min, exp, abs, hypot, atan2, sqrt, floor } = Math;
const d = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const step = (a: number, b: number, v: number) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const rnd = (i: number) => { const v = sin(i * 127.1 + 11.7) * 43758.5453; return v - floor(v); };
const pick = <T,>(a: readonly T[], i: number) => a[floor(rnd(i) * a.length)]!;
const AUTUMN = ["#d9772a", "#c4512b", "#e8b040", "#b8402c"];

// The line, the river and the ground. The line runs along x; `z` grows towards the camera.
export const lineZ = (x: number) => 4.5 * sin(x * 0.052) + 1.2 * sin(x * 0.13);
const riverX = (z: number) => 3 + 5 * sin(z * 0.085 + 0.5), river = (x: number, z: number) => abs(x - riverX(z)) / 1.08;
const WATER = -1.7, AREA = { x: -80, z: -56, w: 160, d: 96 };
const arc = [0];
for (let x = -90; x < 90; x += 0.1) arc.push(arc.at(-1)! + hypot(0.1, lineZ(x + 0.1) - lineZ(x)));
/** How far along the line `x` is, and where that is. */
export const along = (x: number) => { const i = (x + 90) * 10, a = min(arc.length - 2, max(0, floor(i))); return arc[a]! + (arc[a + 1]! - arc[a]!) * (i - a); };
export const slope = (x: number) => -atan2((lineZ(x + 0.05) - lineZ(x - 0.05)) / 0.1, 1);
export const on = (s: number) => { let a = 0, b = arc.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (arc[m]! < s) a = m; else b = m; } const x = -90 + (a + (s - arc[a]!) / (arc[b]! - arc[a]!)) * 0.1; return { x, z: lineZ(x), yaw: slope(x) }; };
export const height = (x: number, z: number) => { const r = river(x, z), t = abs(z - lineZ(x)), roll = 1.1 * sin(x * 0.11 + 1) * sin(z * 0.13) + 0.5 * sin(x * 0.23) * cos(z * 0.21); return roll * step(4, 13, t) * step(6, 13, r) * (x > 8 || meadow(x, z) ? 0.25 : 1) + (13 * step(-36, -54, z) + 5 * step(-20, -44, z) * sin(x * 0.07 + 2)) * step(6, 16, r) - 3.4 * (1 - step(3.6, 6.2, r)); };
/** Kept open on the near side of the line, so there is room to stand things. */
const meadow = (x: number, z: number) => x > -58 && x < -5 && z > lineZ(x) - 8 && z < lineZ(x) + 17;

interface Box { x: number; z: number; w: number; d: number }
const FIELDS: (Box & { a: string; b: string })[] = [{ x: -31, z: -16, w: 15, d: 11, a: "#c99a3c", b: "#e0b958" }, { x: -14, z: -17.5, w: 12, d: 12, a: "#6f5433", b: "#8a6a40" }, { x: -44, z: 21, w: 17, d: 9, a: "#8f9c3a", b: "#a9b34c" }, { x: -47, z: -18, w: 11, d: 14, a: "#7c8f38", b: "#93a548" }];
const PATHS: [number, number][][] = [[[9.5, -9], [18, -8.4], [28, -7], [41, -8.5], [56, -8], [74, -11]], [[20, -8.2], [21, -17], [24, -27], [22, -46]], [[37, -8], [38, -18], [36, -30]], [[-70, 14.5], [-52, 14], [-33, 14.4], [-19, 13], [-7, 15], [-4, 24]], [[30, 13], [44, 11.5], [60, 13]], [[30, 13], [25, 20], [27, 38]], [[9.5, -9], [8.8, -20], [12, -34]]];
const nearPath = (x: number, z: number) => { let m = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1]!, [bx, bz] = p[i]!, k = min(1, max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); m = min(m, hypot(x - ax - k * (bx - ax), z - az - k * (bz - az))); } return m; };
const VILLAGE: [x: number, z: number, yaw: number, size: number][] = [[13.5, -13.2, 0.1, 4.2], [18, -13.4, -0.1, 3.8], [25, -12.2, 0.15, 4.4], [30.5, -11.8, -0.06, 3.9], [35, -12.8, 0.2, 3.7], [42.5, -13.2, -0.12, 4.5], [48.5, -12.8, 0.08, 4], [54.5, -13, -0.1, 4.3], [60.5, -14, 0.1, 4], [17, -20, 1.45, 4], [25.6, -20.4, -1.4, 4.2], [17.6, -26.5, 1.6, 3.8], [28.5, -27, -1.3, 4], [33.6, -21, 1.5, 3.9], [42.6, -21.5, -1.55, 4.3], [33, -28, 1.3, 4], [42, -29.5, -1.5, 3.9], [49, -21, 0.3, 4.1], [55, -22, -0.2, 3.8], [12, -28, 0.5, 3.8], [34, 17.5, 3, 4.2], [40.5, 16.8, 3.2, 3.9], [47.5, 16.4, 3.1, 4.3], [54, 17.5, 3, 4], [21, 19, 1.7, 4], [31, 24, -1.5, 3.9], [-30, 35, 3, 4.2], [-18, 36, 2.9, 4.4], [-33, -29, 0.2, 4.2], [-39, -31, -0.2, 3.9], [-9, -29, 0.3, 4.1]];
const STATION = (x: number, z: number) => x > 12 && x < 41 && z < lineZ(x) && z > lineZ(x) - 6.4;
/** Nothing tall between the camera and the meadow. */
const inTheWay = (x: number, z: number) => x > -64 && x < 0 && z > lineZ(x) && z < lineZ(x) + 31;
const blocked = (x: number, z: number, r: number) => abs(z - lineZ(x)) < 2.6 + r || (r > 0.6 && (meadow(x, z) || inTheWay(x, z) || (z > lineZ(x) && z < lineZ(x) + 7.5 + r))) || river(x, z) < 6 + r * 0.5 || nearPath(x, z) < 1.1 + r * 0.7 || STATION(x, z) || FIELDS.some((f) => abs(x - f.x) < f.w / 2 + r * 0.8 && abs(z - f.z) < f.d / 2 + r * 0.8) || VILLAGE.some(([a, b, , s]) => hypot(x - a, z - b) < s * 0.85 + r) || hypot(x + 24, z + 27) < 5 || (x > 45 && x < 53 && z > -11 && z < -3);

interface Tree { x: number; z: number; r: number; c: string; pine: boolean; k: number }
const TREES: Tree[] = [];
for (let i = 0; i < 6500 && TREES.length < 460; i++) { const x = AREA.x + 6 + rnd(i + 900) * (AREA.w - 12), z = -54 + rnd(i + 7000) * 88, wood = sin(x * 0.17 + 2) * sin(z * 0.19 + 1) + (z < -34 || z > 20 ? 0.75 : 0), r = 0.95 + rnd(i + 300) * 0.95; if ((wood < 0.05 && rnd(i + 50) > 0.16) || blocked(x, z, r) || TREES.some((t) => hypot(t.x - x, t.z - z) < (t.r + r) * 0.82)) continue; const pine = z < -40 ? rnd(i + 77) < 0.6 : sin(x * 0.1) * cos(z * 0.13 + 2) > 0.25 ? rnd(i + 77) < 0.8 : rnd(i + 77) < 0.1; TREES.push({ x, z, r, pine, k: i, c: pick(["#d9772a", "#c4512b", "#e3a336", "#b8402c", "#d98f2f", "#a9a03c", "#e0b545"], i + 0.7) }); }
const paintLand = () => {
  const K = 27, c = document.createElement("canvas"); c.width = AREA.w * K; c.height = AREA.d * K; const g = c.getContext("2d")!; g.scale(K, K); g.translate(-AREA.x, -AREA.z); g.fillStyle = "#8f9a45"; g.fillRect(AREA.x, AREA.z, AREA.w, AREA.d);
  for (let i = 0; i < 5200; i++) { g.globalAlpha = 0.22; g.fillStyle = pick(["#a7a84a", "#7f8d3c", "#b7a950", "#6f8238", "#c0a552"], i); g.beginPath(); g.ellipse(AREA.x + rnd(i + 0.1) * AREA.w, AREA.z + rnd(i + 0.2) * AREA.d, 0.4 + rnd(i + 0.3) * 1.8, 0.2 + rnd(i + 0.4) * 0.8, rnd(i) * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
  for (const f of FIELDS) { g.save(); g.beginPath(); g.roundRect(f.x - f.w / 2, f.z - f.d / 2, f.w, f.d, 0.8); g.clip(); g.fillStyle = f.a; g.fillRect(f.x - f.w, f.z - f.d, f.w * 2, f.d * 2); g.strokeStyle = f.b; g.lineWidth = 0.34; for (let z = f.z - f.d / 2; z < f.z + f.d / 2; z += 0.72) { g.beginPath(); g.moveTo(f.x - f.w, z); g.lineTo(f.x + f.w, z + 0.2); g.stroke(); } g.restore(); }
  g.lineCap = g.lineJoin = "round"; for (const [w, col] of [[2.5, "#8f8a4a"], [1.9, "#c4a676"], [1.3, "#d3b888"]] as const) for (const p of PATHS) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); p.forEach(([x, z], i) => (i ? g.quadraticCurveTo(p[i - 1]![0], p[i - 1]![1], (x + p[i - 1]![0]) / 2, (z + p[i - 1]![1]) / 2) : g.moveTo(x, z))); g.lineTo(...p.at(-1)!); g.stroke(); }
  for (const [w, col] of [[4, "#94824f"], [3.1, "#8d8070"], [2.3, "#a39683"]] as const) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let x = -80; x <= 80; x += 0.5) g.lineTo(x, lineZ(x)); g.stroke(); }
  for (let i = 0; i < 9000; i++) { const x = AREA.x + rnd(i + 0.6) * AREA.w, z = lineZ(x) + (rnd(i + 0.7) - 0.5) * 2.7; g.fillStyle = pick(["#77695a", "#b9ac98", "#8b7d6c", "#c7bba6"], i); g.fillRect(x, z, 0.1, 0.09); }
  for (const t of TREES) if (!t.pine) for (let i = 0; i < 26; i++) { const a = rnd(t.k + i) * 6.3, r = sqrt(rnd(t.k + i + 0.5)) * t.r * 1.7; g.fillStyle = pick([t.c, "#c9772b", "#d9a13a"], t.k + i + 0.2); g.fillRect(t.x + cos(a) * r, t.z + sin(a) * r, 0.13, 0.1); }
  return c;
};

// Everything that stands in it
const FRONT = (w: string) => d(200, 215, `<path fill="${w}" d="M12 215V92L100 6l88 86v123z"/><path fill="#6b4630" d="M12 126h176v9H12zM96 40h8v90h-8zM12 88h176v8H12z"/><path fill="#6b4630" d="M80 152h40v63H80z"/><path fill="#c58b4a" d="M86 158h28v57H86z"/><path fill="#fff6e0" d="M26 148h40v40H26zM134 148h40v40h-40zM80 52h40v32H80z"/><path fill="#ffd27a" d="M31 153h13v13H31zM48 153h13v13H48zM31 170h13v13H31zM48 170h13v13H48zM139 153h13v13h-13zM156 153h13v13h-13zM139 170h13v13h-13zM156 170h13v13h-13zM85 57h13v22H85zM102 57h13v22h-13z"/>`);
const ROOF = d(240, 120, '<path fill="#fff" d="M120 2 236 108l-14 12L120 27 18 120 4 108z"/>'), CONE = d(100, 180, '<path fill="#fff" d="M50 2 98 178H2z"/>'), PINE = d(120, 170, '<path fill="#5b3b28" d="M50 140h20v30H50z"/><path fill="#2c5a49" d="M60 3 88 52H76l26 42H86l30 50H4l30-50H18l26-42H32z"/>'), POST = d(40, 120, '<path fill="#fff" d="M4 2h32v116H4z"/>');
const CAB = (a: string) => d(120, 130, `<path fill="${a}" d="M6 18h108v110H6z"/><path fill="#c8963c" d="M0 4h120v13H0z"/><path fill="#ffe0a0" d="M20 34h36v34H20zM66 34h34v34H66z"/><path fill="#c8963c" d="M14 82h92v5H14zM14 112h92v5H14z"/>`);
const CHIM = d(60, 80, '<path fill="#1c2327" d="M18 78V26L6 14V3h48v11L42 26v52z"/><path fill="#c8963c" d="M4 2h52v11H4z"/>'), DOME = d(60, 60, '<path fill="#c8963c" d="M6 60V34a24 24 0 0 1 48 0v26z"/>'), CATCH = d(80, 60, '<path fill="#fff" d="M4 4h36l36 52H4z"/>'), LID = d(200, 40, '<path fill="#fff" d="M4 38C10 12 60 3 100 3s90 9 96 35z"/>');
const CAR = (a: string) => d(360, 130, `<path fill="${a}" d="M4 6h352v120H4z"/><path fill="#f3e3bf" d="M4 14h352v54H4z"/><path fill="#c8963c" d="M4 68h352v6H4zM4 112h352v5H4z"/>${Array.from({ length: 7 }, (_, i) => `<path fill="#3a4a4c" d="M${20 + i * 47} 22h36v40h-36z"/><path fill="#ffd98c" d="M${23 + i * 47} 25h30v34h-30z"/>`).join("")}`);
export const WHEEL = (a: string) => d(40, 40, `<circle cx="20" cy="20" r="19" fill="#2a2f33"/><circle cx="20" cy="20" r="14" fill="${a}"/><path fill="#2a2f33" d="M18 6h4v28h-4zM6 18h28v4H6z"/><circle cx="20" cy="20" r="4" fill="#c8963c"/>`);
const ARCH = d(420, 130, `<path fill="#b9a68a" fill-rule="evenodd" d="M2 2h416v126H2z${[34, 156, 278].map((x) => `M${x} 128V76a54 54 0 0 1 108 0v52z`).join("")}"/>${[34, 156, 278].map((x) => `<path fill="none" stroke="#8f7c62" stroke-width="9" d="M${x - 4} 128V76a58 58 0 0 1 116 0v52"/>`).join("")}<path fill="#d3c3a6" d="M2 2h416v13H2z"/>`);
const MILL = d(100, 150, '<path fill="#efe4cc" d="M28 4h44l22 144H6z"/><path fill="#a4452f" d="M24 28h52l2 9H22zM13 104h74l2 9H11z"/>'), SAIL = d(200, 200, '<path fill="#6b4630" d="M96 0h8v96h96v8h-96v96h-8v-96H0v-8h96z"/><path fill="#f6ecd4" d="M107 6h26v80h-26zM114 107h80v26h-80zM67 114h26v80H67zM6 67h80v26H6z"/>');
const CLOCK = d(50, 50, '<circle cx="25" cy="25" r="24" fill="#6b4630"/><circle cx="25" cy="25" r="20" fill="#fff6e0"/><path stroke="#3a2a20" stroke-width="3.500" stroke-linecap="round" fill="none" d="M25 11v14l9 6"/>'), HULL = d(160, 40, '<path fill="#a8442f" d="M2 4h156l-18 26c-3 4-8 6-14 6H32c-8 0-13-3-16-8z"/><path fill="#f3e3bf" d="M2 3h156l-4 8H7z"/>');
/** A place to hang things on, turned by `yaw`. */
export const spot = (x: number, y: number, z: number, yaw: number) => (dx: number, dy: number, dz: number): V3 => [x + dx * cos(yaw) + dz * sin(yaw), y + dy, z - dx * sin(yaw) + dz * cos(yaw)];
const home = (x: number, z: number, yaw: number, s: number, k: number): Piece[] => {
  const y = height(x, z) - 0.05, o = spot(x, y, z, yaw), long = s * (1.15 + rnd(k) * 0.5), h = s * 1.075;
  return [{ svg: FRONT(pick(["#efe0c2", "#e6c9a0", "#d9d2c0", "#e9d5b8", "#cfa98a"], k + 0.2)), at: o(0, 0, 0), wide: s * 0.88, thick: long, yaw }, { svg: ROOF, color: pick(["#b5482f", "#8e3b32", "#5d5a6b", "#c4662f"], k + 0.4), at: o(0, h * 0.545, 0), wide: s * 1.16, thick: long + s * 0.22, yaw, rows: 7 }, { box: [s * 0.15, s * 0.5, s * 0.15], color: "#a5654a", at: o(s * 0.24, h * 0.72, -long * 0.22), yaw }, { box: [s * 0.2, s * 0.05, s * 0.2], color: "#d8c3a0", at: o(s * 0.24, h * 0.72 + s * 0.5, -long * 0.22), yaw },
    ...[-1, 1].flatMap((side) => [-0.27, 0.27].flatMap((q): Piece[] => [{ box: [0.07, s * 0.22, s * 0.24], color: "#fff6e0", at: o(side * s * 0.445, s * 0.16, q * long), yaw }, { box: [0.11, s * 0.16, s * 0.17], color: "#ffcf73", glow: 0.35, at: o(side * s * 0.445, s * 0.19, q * long), yaw }, { box: [0.22, 0.12, s * 0.27], color: pick(["#b04a3a", "#d98c3a", "#7a8f3c"], k + q), at: o(side * s * 0.47, s * 0.1, q * long), yaw }])),
    { box: [s * 0.34, 0.1, s * 0.22], color: "#b7a68c", at: o(0, 0, long / 2 + s * 0.1), yaw }];
};
/** The wind alone is left to the graphics chip; `lean` bends the whole tree. */
const tree = (t: Tree, lean = 0): Piece[] => {
  const y = height(t.x, t.z), blow = (h: number) => ({ sway: 0.025 * h, phase: t.k });
  if (t.pine) return [{ svg: PINE, spin: true, at: [t.x, y - 0.1, t.z], tall: t.r * 3.3, roll: lean * 0.7, seed: t.k, ...blow(t.r) }];
  const tr = t.r * 1.15, H = t.r * 1.5, tip = (h: number) => -sin(lean) * h, ball = (h: number, more: Partial<Piece> & { at: V3 }): Piece => ({ ball: true, lump: 0.055, color: t.c, ...blow(h), ...more });
  return [{ box: [t.r * 0.24, H, t.r * 0.24], color: "#6a4630", at: [t.x, y - 0.1, t.z], roll: lean }, ball(H, { lump: 0.05, seed: t.k, at: [t.x + tip(H + tr * 0.5), y + H - tr * 0.45, t.z], tall: tr * 1.75 }),
    ...Array.from({ length: 13 }, (_, i) => { const v = 1 - ((i + 0.5) / 13) * 1.5, q = sqrt(max(0, 1 - v * v)), a = i * 2.4 + t.k, j = 0.72 + rnd(t.k + i) * 0.16; return ball(H + tr * v, { seed: t.k + i * 3, at: [t.x + tip(H + tr * (0.4 + v * j)) + cos(a) * q * tr * j, y + H - tr * 0.02 + tr * v * j * 0.9, t.z + sin(a) * q * tr * j], tall: tr * (0.72 + rnd(t.k + i + 8) * 0.34) }); })];
};
/** `cheer` from 0 to 1 is how high they jump and wave. */
export const person = (x: number, y: number, z: number, k: number, t: number, cheer: number): Piece[] => { const hop = abs(sin(t * 7 + k)) * 0.45 * cheer, c = pick(["#a8322a", "#2f6a78", "#d99a35", "#5a6b3a", "#6a4a78"], k), arm = (side: number): Piece => ({ box: [0.11, 0.6, 0.11], color: c, at: [x + 0.16 * side, y + 0.68 + hop, z], roll: cheer > 0.05 ? side * (-0.5 + 0.55 * sin(t * 11 + k)) : -2.7 * side }); return [{ svg: CONE, spin: true, color: c, at: [x, y + hop, z], tall: 1.15, seed: k }, { ball: true, color: "#e8b48c", at: [x, y + 1.13 + hop, z], tall: 0.46 }, { ball: true, color: pick(["#4a2f22", "#8a5a32", "#2b2624"], k + 1), at: [x, y + 1.24 + hop, z - 0.05], tall: 0.44 }, arm(1), arm(-1)]; };

/** `a` is the engine and every other coach, `b` the rest of it. */
export interface Livery { a: string; b: string }
export interface Train { /** Where its nose is, along the line. */ s: number; speed: number; coaches: number; livery: Livery; /** What rides right behind the engine. */ cargo?: Piece[]; smoke?: boolean }
export const DECK = 0.86, CARGO = 9.2; // how high the flat car is, and how far behind the nose
const train = ({ s: h, coaches, livery: { a, b }, cargo }: Train, t: number): Piece[] => {
  const out: Piece[] = [], shake = (k: number) => 0.012 * sin(t * 23 + k), wheel = WHEEL(b);
  const place = (back: number, k: number) => { const p = on(h - back), o = spot(p.x, 0.12 + shake(k), p.z, p.yaw); return { o, yaw: p.yaw, wheels: (dx: number, r: number, wide: number) => { for (const side of [-1, 1]) out.push({ svg: wheel, hub: true, at: o(dx, r, side * wide), tall: r * 2, thick: 0.13, yaw: p.yaw, roll: -h / r }); } }; };
  const { o, yaw, wheels } = place(3, 0), pipe = (x: number, tall: number, sx: number, color: string): Piece => ({ svg: POST, spin: true, hub: true, color, at: o(x, 1.62, 0), tall, sx, yaw, roll: PI / 2 });
  out.push({ box: [6, 0.32, 1.5], color: b, at: o(0, 0.62, 0), yaw }, pipe(0.75, 3.9, 1.12, a), ...[-0.7, 0.5, 1.7].map((x) => pipe(x, 0.12, 38.4, "#c8963c")), pipe(2.72, 0.35, 13, "#23292d"), { svg: CHIM, spin: true, at: o(2.1, 2.1, 0), tall: 1.2, yaw }, { svg: DOME, spin: true, at: o(0.7, 2.1, 0), tall: 0.66, yaw }, { svg: CAB(a), at: o(-2, 0.8, 0), wide: 1.95, thick: 1.8, yaw }, { box: [2.3, 0.16, 2.1], color: "#23292d", at: o(-2, 2.9, 0), yaw }, { svg: CATCH, color: b, at: o(3.2, 0.12, 0), wide: 0.85, thick: 1.5, yaw }, { ball: true, color: "#fff0b8", glow: 1.6, at: o(2.98, 1.62, 0), tall: 0.42 }, ...[-1, 1].map((q): Piece => ({ box: [2.7, 0.12, 0.09], color: "#d9c9a4", at: o(0.6 + 0.26 * cos(h / 0.55), 0.5 + 0.26 * sin(h / 0.55), q * 0.93), yaw })));
  for (const x of [-0.6, 0.6, 1.8]) wheels(x, 0.56, 0.8); wheels(2.75, 0.32, 0.72); wheels(-2.2, 0.4, 0.78);
  if (cargo) { const f = place(CARGO, 1); out.push({ box: [5, 0.3, 1.9], color: "#8a5f3f", at: f.o(0, 0.44, 0), yaw: f.yaw }, { box: [5.1, 0.12, 2], color: b, at: f.o(0, 0.36, 0), yaw: f.yaw }, ...cargo.map((p) => ({ ...p, at: f.o(p.at[0], p.at[1] + DECK - 0.12, p.at[2]), yaw: (p.yaw ?? 0) + f.yaw }))); for (const x of [-1.7, 1.7]) f.wheels(x, 0.36, 0.78); }
  for (let i = 0; i < coaches; i++) { const c = place((cargo ? 15.4 : 9.9) + i * 6.9, i + 2); out.push({ box: [6.2, 0.26, 1.4], color: "#2b2f33", at: c.o(0, 0.5, 0), yaw: c.yaw }, { svg: CAR(i % 2 ? a : b), at: c.o(0, 0.72, 0), wide: 6.3, thick: 1.85, yaw: c.yaw }, { svg: LID, color: "#e6d9bd", at: c.o(0, 2.94, 0), wide: 2.2, thick: 6.6, yaw: c.yaw + PI / 2 }, ...[-2, 0, 2].map((x): Piece => ({ box: [0.45, 0.22, 0.4], color: "#8f8676", at: c.o(x, 3.24, 0), yaw: c.yaw }))); for (const x of [-2.4, -1.6, 1.6, 2.4]) c.wheels(x, 0.36, 0.78); }
  return out;
};
// Small uneven puffs that spread as they rise, so it reads as a cloud and not as beads.
const smoke = ({ s, speed }: Train): Piece[] => {
  const out: Piece[] = [], GAP = 0.42;
  for (let n = floor(s / GAP); n * GAP > s - speed * 2.6; n--) {
    const a = (s - n * GAP) / speed, life = a / 2.6, p = on(n * GAP - 0.9), puffs = life > 0.12 ? 3 : 2;
    for (let q = 0; q < puffs; q++) { const k = n * 3.1 + q, size = (0.42 + (0.7 + rnd(k) * 1.25) * sqrt(life)) * (1 - ease((life - 0.4) / 0.6)), wide = 0.12 + a * 0.75; if (size > 0.16) out.push({ ball: true, lump: 0.05, glow: -1, seed: k, color: life < 0.08 ? "#d8ccbe" : "#fbf3e8", at: [p.x + a * 0.7 + (rnd(k + 1) - 0.5) * wide * 1.6, 3.35 + 3.2 * (1 - exp(-a * 1.2)) + (rnd(k + 2) - 0.5) * wide, p.z - a * 1.2 + (rnd(k + 3) - 0.5) * wide * 1.4], tall: size }); }
  }
  return out;
};

/** Something heavy landed at `x`, `z`, `age` seconds ago. */
export interface Thud { x: number; z: number; age: number; power: number }
export const thud = ({ x, z, age: a, power }: Thud): Piece[] => {
  if (a < 0 || a > 3) return [];
  const y = height(x, z), out: Piece[] = [];
  for (let i = 0; i < 46 * power; i++) { const way = i * 2.4, r = (1.2 + (3 + rnd(i) * 3.4) * (1 - exp(-a * 3.4))) * power, life = a / (0.9 + rnd(i + 3) * 0.9), size = (0.5 + rnd(i + 7) * 1.1) * power * sqrt(min(1, a * 7)) * (1 - ease(life)); if (size > 0.04 && life < 1) out.push({ ball: true, lump: 0.05, glow: -1, seed: i, color: pick(["#e9d8b8", "#dcc69e", "#f1e6cf"], i), at: [x + cos(way) * r, y - 0.1 + a * rnd(i + 2) * 0.9, z + sin(way) * r * 0.85], tall: size }); }
  for (let i = 0; i < 130 * power; i++) { const way = rnd(i + 11) * 6.3, v = (2 + rnd(i + 12) * 7) * power, up = (4 + rnd(i + 13) * 8) * sqrt(power), T = up / 4.5, f = min(a, T), fall = a < T ? 1 : 0; out.push({ box: [0.26, 0.04, 0.19], hub: true, color: pick(AUTUMN, i), at: [x + cos(way) * (0.8 + v * (1 - exp(-f * 1.1))), y + 0.05 + up * f - 4.5 * f * f, z + sin(way) * (0.8 + v * (1 - exp(-f * 1.1)))], yaw: rnd(i) * 6 + f * 8, tip: fall * f * (8 + rnd(i) * 7), roll: fall * f * 10 }); }
  return out;
};
/** Bits of paper that fall slowly over a crowd. */
export const confetti = (x: number, z: number, a: number, colors: string[]): Piece[] => a <= 0 ? [] : Array.from({ length: 170 }, (_, i) => { const way = rnd(i + 5) * 6.3, r = 1 + rnd(i + 6) * 6, f = a - rnd(i + 7) * 0.25, out = 1 - exp(-max(0, f) * 2.6), y = height(x, z) + max(0.05, 1.5 + (6 + rnd(i + 8) * 5) * out - max(0, f - 0.4) * (1.6 + rnd(i))); return { box: [0.24, 0.035, 0.15] as V3, hub: true, color: colors[i % colors.length]!, at: [x + cos(way) * r * out + 0.25 * sin(f * 3 + i), y, z + sin(way) * r * out] as V3, yaw: i, tip: f * (3 + rnd(i) * 5), roll: f * 4 }; });

const FIXED: Piece[] = [];
function build() {
  VILLAGE.forEach(([x, z, yaw, s], i) => FIXED.push(...home(x, z, yaw, s, i * 3.7 + 1)));
  for (let x = -78; x < 78; x += 0.78) FIXED.push({ box: [0.3, 0.13, 2.1], color: rnd(x) > 0.5 ? "#6a4c36" : "#5a4130", at: [x, 0, lineZ(x)], yaw: slope(x) });
  for (let x = -78; x < 78; x += 1.2) { const z0 = lineZ(x), z1 = lineZ(x + 1.2), yaw = -atan2(z1 - z0, 1.2); for (const q of [-0.76, 0.76]) FIXED.push({ box: [hypot(1.2, z1 - z0) + 0.06, 0.13, 0.11], color: "#b9b2a6", at: [x + 0.6 + q * sin(yaw), 0.11, (z0 + z1) / 2 + q * cos(yaw)], yaw }); }
  { const x = riverX(lineZ(riverX(0))), yaw = slope(x), o = spot(x, 0, lineZ(x), yaw); FIXED.push({ svg: ARCH, at: o(0, -4.75, 0), wide: 15.4, thick: 3, yaw }, ...[-1, 1].flatMap((q): Piece[] => [{ box: [15.4, 0.5, 0.3], color: "#d3c3a6", at: o(0, 0, q * 1.62), yaw }, ...[-7.6, 7.6].map((e): Piece => ({ box: [0.7, 1, 0.7], color: "#c4b294", at: o(e, 0, q * 1.62), yaw }))])); }
  // Station
  for (let i = 0; i < 9; i++) { const x = 13.6 + i * 3, z = lineZ(x), yaw = slope(x); FIXED.push({ box: [3.1, 0.62, 2.5], color: "#c9bba0", at: [x, 0, z - 2.75], yaw }, { box: [3.1, 0.66, 0.28], color: "#f3ead6", at: [x, 0, z - 1.6], yaw }); if (i % 2 === 0) FIXED.push({ svg: POST, spin: true, color: "#2b3338", at: [x, 0.6, z - 3.7], tall: 2.6, sx: 0.12 }, { ball: true, color: "#ffe2a0", glow: 1.3, at: [x, 3.35, z - 3.7], tall: 0.46 }); }
  { const x = 25.6, z = lineZ(x) - 5.3, o = spot(x, 0, z, 0.02); FIXED.push(...home(x, z, PI / 2 + 0.02, 4.1, 71), { box: [7.4, 0.2, 2.1], color: "#a8322a", at: o(0, 2.75, 2.5), tip: 0.1 }, ...[-3.2, -1.1, 1.1, 3.2].map((q): Piece => ({ box: [0.16, 2.4, 0.16], color: "#f3ead6", at: o(q, 0.5, 3.2) })), { hub: true, svg: CLOCK, at: o(0, 3.5, 2.7), tall: 1.1, thick: 0.2 }); }
  // Church and mill
  { const x = 49.5, z = -8.2, y = height(x, z); FIXED.push(...home(x, z + 0.4, 0, 4.4, 12.2), { box: [2.3, 7.2, 2.3], color: "#e8dcc2", at: [x - 3, y, z] }, { box: [2.6, 0.3, 2.6], color: "#b9a68a", at: [x - 3, y + 7.1, z] }, { svg: CONE, spin: true, color: "#5d5a6b", at: [x - 3, y + 7.3, z], tall: 4.6 }, { svg: CLOCK, hub: true, at: [x - 3, y + 5.6, z + 1.2], tall: 1.5, thick: 0.2 }); }
  { const y = height(-24, -27); FIXED.push({ svg: MILL, spin: true, at: [-24, y, -27], tall: 7 }, { ball: true, color: "#a4452f", at: [-24, y + 6, -27], tall: 2.7 }); }
  FIELDS.forEach((f, n) => {
    for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, -1, 1, 1]] as const) { const m = Math.round((ax === bx ? f.d : f.w) / 1.7), post = (i: number) => { const x = f.x + ((ax + ((bx - ax) * i) / m) * f.w) / 2, z = f.z + ((az + ((bz - az) * i) / m) * f.d) / 2; return [x, height(x, z), z] as const; }; for (let i = 0; i <= m; i++) { const [x, y, z] = post(i); FIXED.push({ box: [0.15, 0.85, 0.15], color: "#8a6444", at: [x, y, z] }); if (i < m) { const [x2, y2, z2] = post(i + 1); for (const h of [0.35, 0.65]) FIXED.push({ box: [hypot(x2 - x, z2 - z), 0.09, 0.07], color: "#a57c56", at: [(x + x2) / 2, (y + y2) / 2 + h, (z + z2) / 2], yaw: ax === bx ? PI / 2 : 0, roll: ax === bx ? 0 : atan2(y2 - y, x2 - x) }); } } }
    if (n === 0) for (let i = 0; i < 13; i++) { const x = f.x + (rnd(i + 60) - 0.5) * (f.w - 2.5), z = f.z + (rnd(i + 90) - 0.5) * (f.d - 2); FIXED.push({ svg: POST, spin: true, hub: true, color: "#e2b650", at: [x, height(x, z) + 0.55, z], tall: 1.2, sx: 3.1, roll: PI / 2, yaw: rnd(i) * 3 }); }
    if (n === 1) for (let i = 0; i < 70; i++) { const x = f.x - f.w / 2 + 1 + (i % 10) * 1.12, z = f.z - f.d / 2 + 1 + floor(i / 10) * 1.65; FIXED.push({ ball: true, lump: 0.05, color: pick(["#e07b28", "#d96a22", "#eb9436"], i), at: [x + rnd(i) * 0.4, height(x, z) + 0.2, z + rnd(i + 4) * 0.4], tall: 0.5 + rnd(i + 2) * 0.35, sy: 0.78 }); }
  });
  // Rocks and reeds along the banks, bushes, grass and flowers
  const GREENS = ["#7d8a35", "#97953c", "#b8702c", "#c89a38"];
  for (let i = 0; i < 240; i++) { const z = -50 + rnd(i + 11) * 88, x = riverX(z) + (i % 2 ? 1 : -1) * (4.5 + rnd(i + 12) * 2.6) * 1.08, y = height(x, z); if (abs(z - lineZ(x)) < 3) continue; FIXED.push(i % 3 ? { ball: true, lump: 0.07, glow: -1, seed: i, color: pick(["#9a9184", "#847b70", "#b3a998"], i), at: [x, y - 0.2, z], tall: 0.5 + rnd(i + 13) * 0.9, sy: 0.7 } : { ball: true, lump: 0.09, seed: i, color: pick(["#8f8a35", "#a9762c", "#6f7f36"], i), at: [x, y - 0.25, z], tall: 0.9 + rnd(i + 14) * 0.7 }); }
  for (let i = 0; i < 620; i++) { const x = -72 + rnd(i + 2100) * 144, z = -46 + rnd(i + 3300) * 80, y = height(x, z); if (blocked(x, z, 0.3) || (meadow(x, z) && i % 4)) continue; FIXED.push({ ball: true, lump: 0.09, seed: i, color: pick(GREENS, i), at: [x, y - 0.2, z], tall: 0.5 + rnd(i + 5) * 0.65, sy: 0.85 }, { ball: true, lump: 0.09, seed: i + 5, color: pick(GREENS, i), at: [x + 0.4, y - 0.18, z + 0.15], tall: 0.4 + rnd(i + 6) * 0.4 }); }
  for (let i = 0; i < 2300; i++) { const x = -64 + rnd(i + 5100) * 122, z = lineZ(x) - 9 + rnd(i + 6200) * 27; if (abs(z - lineZ(x)) < 1.9 || river(x, z) < 5.6 || nearPath(x, z) < 1 || STATION(x, z) || FIELDS.some((f) => abs(x - f.x) < f.w / 2 && abs(z - f.z) < f.d / 2)) continue; const y = height(x, z) - 0.04, c = pick(["#7f8d38", "#93983f", "#a8a045", "#6f8036"], i), h = 0.24 + rnd(i + 1) * 0.3; for (let q = 0; q < 3; q++) FIXED.push({ svg: CONE, spin: true, color: c, at: [x + (q - 1) * 0.09, y, z + (q % 2) * 0.07], tall: h * (q === 1 ? 1.25 : 0.9), sx: 0.36, roll: (1 - q) * 0.42 }); if (i % 5 === 0) FIXED.push({ ball: true, color: pick(["#fff3dc", "#e9a13b", "#c4567a"], i), at: [x + 0.2, y + h * 0.7, z], tall: 0.17 }, { box: [0.03, h * 0.75, 0.03], color: "#6f8036", at: [x + 0.2, y, z] }); }
  for (const t of TREES) if (abs(t.z - lineZ(t.x)) >= 21) FIXED.push(...tree(t));
}

// Three times of day
export const DAYS = {
  gold: { sky: ["#a9c3cf", "#f0dcbc"], ground: "#8c8a4c", sun: [-0.74, 0.6, 0.42], warm: "#ffdaa8" },
  noon: { sky: ["#9cc7e6", "#e4eee9"], ground: "#8a9450", sun: [-0.42, 0.86, 0.5], warm: "#fff0d2" },
  dusk: { sky: ["#9c8fc0", "#f2b99a"], ground: "#7a6a5c", sun: [-0.82, 0.4, 0.34], warm: "#ffb27a" },
} satisfies Record<string, Pick<World, "sky" | "ground" | "sun" | "warm">>;
export type Day = keyof typeof DAYS;

let painted: HTMLCanvasElement | undefined;
export interface Moment { t: number; shot: Shot; pieces: Piece[]; day?: Day; /** Shadows reach this far. */ reach?: number; train?: Train; thuds?: Thud[]; sheep?: number }
/** One moment in the valley. The same moment always looks the same. */
export function valley({ t, shot, pieces, day = "gold", reach = 34, train: run, thuds = [], sheep = 0 }: Moment): World {
  if (!painted) { painted = paintLand(); build(); }
  const out = [...pieces, ...thuds.flatMap(thud)], since = (x: number) => (run ? (run.s - along(x)) / max(1, run.speed) : -1);
  if (run) out.push(...train(run, t), ...(run.smoke === false ? [] : smoke(run)));
  for (const tr of TREES) {
    const near = abs(tr.z - lineZ(tr.x)); if (near >= 21) continue;
    const a = since(tr.x) + 0.12; let lean = near < 9 && a > 0 ? -0.34 * exp(-near * 0.22) * exp(-a * 1.1) * sin(min(a * 9, 200)) * min(1, a / 0.17) - 0.12 * exp(-near * 0.2) * exp(-((a - 1) ** 2)) : 0;
    for (const h of thuds) { const far = hypot(tr.x - h.x, tr.z - h.z), late = h.age - far / 26; if (late > 0) lean -= (tr.x > h.x ? 1 : -1) * 0.5 * h.power * exp(-far * 0.055) * exp(-late * 1.5) * sin(late * 8); }
    out.push(...tree(tr, lean));
  }
  // Leaves lie by the line until the train throws them up
  if (run) for (let i = 0; i < 520; i++) { const x = -62 + rnd(i + 0.31) * 96, a = since(x) - 0.05 - rnd(i + 0.77) * 1.3, f = min(1, max(0, a / (1.1 + rnd(i + 0.41)))), up = 4 * f * (1 - f) * (0.9 + rnd(i + 0.51) * 2.3); if (river(x, lineZ(x)) < 8) continue; out.push({ box: [0.24, 0.035, 0.17], hub: true, color: pick(AUTUMN, i), at: [x + ease(f) * (2 + rnd(i) * 4), 0.07 + up, lineZ(x) + (i % 2 ? 1 : -1) * (1.25 + rnd(i + 0.11) * 1.9 + ease(f) * (0.8 + rnd(i + 0.9) * 2))], yaw: rnd(i) * 6 + f * 9, tip: f < 1 ? f * (9 + rnd(i) * 8) : 0, roll: f < 1 ? f * 11 : 0 }); }
  for (let i = 0; i < 16; i++) { const p = PATHS[i % 3]!, k = (rnd(i + 71) + t * 0.02 * (i % 2 ? 1 : -1) + 1) % 1 * (p.length - 1), n = floor(k), [ax, az] = p[n]!, [bx, bz] = p[n + 1]!, x = ax + (bx - ax) * (k - n), z = az + (bz - az) * (k - n) + rnd(i) - 0.5; out.push(...person(x, height(x, z), z, i + 30, t, 0)); }
  for (let i = 0; i < 12; i++) { const x = 13.4 + i * 2.1 + rnd(i) * 0.6; out.push(...person(x, 0.62, lineZ(x) - 2.1 - rnd(i + 4) * 1.3, i, t, i % 3 ? 0.3 : 0)); }
  for (let i = 0; i < sheep; i++) { const x = -52 + rnd(i + 21) * 42, z = lineZ(x) - 3.6 - rnd(i + 31) * 3, a = since(x - 5), go = max(0, min(1, a / 1.7)), on_ = go > 0 && go < 1, at = spot(x + ease(go) * 3.5, height(x, z) + (on_ ? abs(sin(a * 13 + i)) * 0.28 : 0), z - ease(go), go > 0 ? 0.4 : rnd(i) * 6), yaw = go > 0 ? 0.4 : rnd(i) * 6; out.push({ ball: true, lump: 0.13, glow: -1, seed: i, color: "#f6ecd9", at: at(0, 0.3, 0), tall: 1, sx: 1.25 }, { ball: true, color: "#3a302b", at: at(0.68, 0.62, 0), tall: 0.42, sx: 1.2 }, ...[[-0.35, 0.22], [0.35, 0.22], [-0.35, -0.22], [0.35, -0.22]].map(([u, v], q): Piece => ({ box: [0.11, 0.42, 0.11], color: "#3a302b", at: at(u!, 0, v!), yaw, roll: on_ ? 0.5 * sin(a * 13 + q * 2) : 0 }))); }
  out.push({ svg: SAIL, hub: true, at: [-24, height(-24, -27) + 6.6, -25.25], tall: 8.6, thick: 0.16, roll: t * 0.9 });
  VILLAGE.forEach(([x, z, yaw, s], i) => { if (i % 2) return; for (let n = 0; n < 7; n++) { const f = (t * 0.33 + n / 7 + rnd(i)) % 1, o = spot(x, height(x, z), z, yaw)(s * 0.24, 0, -s * 0.28); out.push({ ball: true, lump: 0.04, glow: -1, seed: n + i, color: "#efe4d4", at: [o[0] + f * 1.5, o[1] + s * 1.35 + f * 3, o[2] - f * 0.8], tall: max(0.02, (0.3 + f) * (1 - ease((f - 0.4) / 0.6))) }); } });
  { const z = 21 - ((t * 1.25 + 14) % 60), yaw = PI / 2 + 0.25, o = spot(riverX(z) + 1, WATER - 0.25 + 0.05 * sin(t * 3), z, yaw); out.push({ svg: HULL, at: o(0, 0, 0), wide: 3.3, thick: 1.3, yaw }, ...person(...o(-0.3, 0.5, 0), 5, t, 0)); }
  const { sky, sun, ...air } = DAYS[day];
  return { land: { ...AREA, paint: painted, height, water: WATER }, time: t, reach, fog: 0.0045, ...air, sky: [sky[0]!, sky[1]!], sun: sun as V3, fixed: FIXED, pieces: out, shot };
}
/** Birds that lift off when something happens, `a` seconds ago. */
export const birds = (x: number, z: number, a: number): Piece[] => a > 5 ? [] : Array.from({ length: 22 }, (_, i) => {
  const x0 = x + (rnd(i + 41) - 0.5) * 9, z0 = z + (rnd(i + 51) - 0.5) * 4, f = max(0, a - rnd(i + 61) * 0.5), flap = f > 0 ? sin(a * 25 + i) * 0.85 : 0.1, yaw = 0.15 + (rnd(i) - 0.5) * 0.4, o = spot(x0 + f * (4.4 + rnd(i) * 2), height(x0, z0) + 0.2 + 8 * (1 - exp(-f * 0.75)), z0 - f * (0.5 + rnd(i + 3)), yaw);
  if (!f) return [{ ball: true, color: "#fbf4e6", at: o(0, 0.02, 0), tall: 0.3, sx: 1.5, yaw }, { ball: true, color: "#fbf4e6", at: o(0.2, 0.2, 0), tall: 0.2, yaw }] satisfies Piece[]; // sitting in the grass
  return [{ ball: true, color: "#fbf4e6", at: o(0, -0.09, 0), tall: 0.18, sx: 2.6, yaw }, { ball: true, color: "#e79a3a", at: o(0.24, -0.03, 0), tall: 0.09, sx: 1.5, yaw }, ...[-1, 1].flatMap((s): Piece[] => [{ box: [0.24, 0.035, 0.44], color: "#fbf4e6", hub: true, at: o(-0.02, 0.22 * sin(flap), s * 0.22 * cos(flap)), yaw, tip: -s * flap }, { box: [0.17, 0.03, 0.4], color: "#59606a", hub: true, at: o(-0.1, 0.44 * sin(flap) + 0.2 * sin(flap * 0.3), s * (0.44 * cos(flap) + 0.18)), yaw: yaw - s * 0.35, tip: -s * flap * 0.3 }])] satisfies Piece[];
}).flat();

/** Someone's own thing as a solid, `size` meters along its longest side. */
/** Very wide things, like a name, get more room so they aren't tiny. */
const roomy = (svg: string, size: number) => size * min(1.4, max(1, Math.sqrt(aspect(svg) / 1.6)));
export const solid = (svg: string, size: number, at: V3, more: Partial<Piece> = {}): Piece => ({ svg, at, ...(aspect(svg) > 1 ? { wide: roomy(svg, size) } : { tall: size }), thick: size * 0.27, ...more });
/** How tall that comes out. */
export const tallOf = (svg: string, size: number) => roomy(svg, size) / max(1, aspect(svg));

interface Sign { x: number; y: number; z: number; yaw: number; w: number; h: number; color: string; thick?: number; /** Wooden beams and legs that hold it up. */ stand?: boolean; /** Lifts and tilts each letter. */ move?(i: number, x: number): { up?: number; size?: number; roll?: number; yaw?: number } }
/** Words as solid letters that stand in the world. `y` is where they start. */
export function sign(text: string, { x, y, z, yaw, w, h, color, thick, stand, move }: Sign): { pieces: Piece[]; w: number; h: number } {
  const K = 100, letters = headline(text, color, { x: 0, y: 0, w: w * K, h: h * K }), o = spot(x, y, z, yaw), rows = new Map<number, [number, number]>(), pieces: Piece[] = [];
  if (!letters.length) return { pieces, w: 0, h: 0 };
  const inks = letters.map((l) => glyph(l.text, "#000000")!), line = letters.map((l, i) => Math.round(l.y - (inks[i]!.top + inks[i]!.h / 2) * l.font)), low = max(...letters.map((l, i) => l.y + (inks[i]!.h * l.font) / 2)), top = min(...letters.map((l, i) => l.y - (inks[i]!.h * l.font) / 2));
  letters.forEach((l, i) => {
    const ink = inks[i]!, { up = 0, size = 1, roll = 0, yaw: more = 0 } = move?.(l.i, x + (l.x / K) * cos(yaw)) ?? {}, row = rows.get(line[i]!) ?? [Infinity, -Infinity], half = (ink.w * l.font) / 2;
    rows.set(line[i]!, [min(row[0], l.x - half), max(row[1], l.x + half)]);
    if (size > 0.02) pieces.push({ svg: l.svg, color: l.tint, at: o(l.x / K, (low - l.y - (ink.h * l.font) / 2) / K + up, 0), ...(ink.w > ink.h ? { wide: (ink.w * l.font * size) / K } : { tall: (ink.h * l.font * size) / K }), thick: thick ?? min(0.9, (l.font / K) * 0.24), yaw: yaw + more, roll });
  });
  if (stand) for (const [base, [a, b]] of rows) { const at = (low - base) / K, wide = (b - a) / K + 0.5, mid = (a + b) / 2 / K, legs = max(2, Math.round(wide / 3)); pieces.push({ box: [wide, 0.2, 0.55], color: "#7a5236", at: o(mid, at - 0.2, 0), yaw }); for (let i = 0; i < legs; i++) pieces.push({ box: [0.2, at + 1.2, 0.2], color: "#5f3f2a", at: o(mid - wide / 2 + 0.3 + ((wide - 0.6) * i) / (legs - 1), -1.3, -0.1), yaw }); }
  return { pieces, w: (max(...[...rows.values()].map((r) => r[1])) - min(...[...rows.values()].map((r) => r[0]))) / K, h: (low - top) / K };
}
/** A wooden board on two posts, its front at the given spot. */
export const board = (x: number, y: number, z: number, yaw: number, w: number, h: number, color: string): Piece[] => { const o = spot(x, y, z, yaw); return [{ box: [w, h, 0.24], color, at: o(0, 0, -0.14), yaw }, { box: [w + 0.4, h + 0.4, 0.2], color: "#7a5236", at: o(0, -0.2, -0.26), yaw }, ...[-1, 1].map((q): Piece => ({ box: [0.3, y + 1.2 + h * 0.5, 0.3], color: "#5f3f2a", at: o(q * w * 0.34, -y - 0.7 + height(x, z), -0.45), yaw }))]; };
/** A camera that sees at least `w` by `h` meters around a point, from any frame. */
export const frameOf = (ratio: number, at: V3, w: number, h: number, turn: number, lift: number, blur = 0.009): Shot => {
  const fov = ratio > 1.2 ? 34 : ratio > 0.8 ? 40 : 50, half = Math.tan((fov * PI) / 360), far = max(h / 2 / half, w / 2 / (half * ratio)), eye: V3 = [at[0] + far * sin(turn) * cos(lift), at[1] + far * sin(lift), at[2] + far * cos(turn) * cos(lift)];
  return { eye: [eye[0], max(eye[1], height(eye[0], eye[2]) + 0.7), eye[2]], look: at, fov, focus: at, blur };
};
