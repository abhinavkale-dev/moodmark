// Cars that keep their distance and stop at lights. `step` moves them on by 1/30 s; `at` gives car i of a sort, k of the way through that step.
export type Ride = { x: number; z: number; a: number };
const LANE = 1.85, FAST = 14, GREEN = 2, CLEAR = 0.7, WHOLE = 2 * (GREEN + CLEAR), DT = 1 / 30, BOX = 6.6, STEP = 0.5;
export function traffic(xs: number[], stubs: number[], zs: number[], ring: number, rnd: () => number, most: number, sorts: (readonly [long: number, most: number, ...unknown[]])[]) {
  const FAR = 160, corner = (a: [number, number], b: [number, number], c: [number, number]) => { // a to c by way of b, with the corner rounded
    const r = 4, d = (p: [number, number], q: [number, number]) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l] as const; }, [ux, uz, l1] = d(a, b), [vx, vz, l2] = d(b, c), out: Ride[] = [], ang = (x: number, z: number) => Math.atan2(-z, x);
    for (let s = 0; s < l1 - r; s += STEP) out.push({ x: a[0] + ux * s, z: a[1] + uz * s, a: ang(ux, uz) });
    const n = Math.round((r * Math.PI) / 2 / STEP); for (let i = 0; i <= n; i++) { const q = ((i / n) * Math.PI) / 2, f = r * (1 - Math.sin(q)), g = r * (1 - Math.cos(q)); out.push({ x: b[0] - ux * f + vx * g, z: b[1] - uz * f + vz * g, a: ang(ux * Math.cos(q) + vx * Math.sin(q), uz * Math.cos(q) + vz * Math.sin(q)) }); }
    for (let s = r + STEP; s < l2; s += STEP) out.push({ x: b[0] + vx * s, z: b[1] + vz * s, a: ang(vx, vz) }); return out;
  }, line = (x0: number, z0: number, ux: number, uz: number): Ride[] => Array.from({ length: (2 * FAR) / STEP }, (_, i) => ({ x: x0 + ux * i * STEP, z: z0 + uz * i * STEP, a: Math.atan2(-uz, ux) }));
  const paths: Ride[][] = [];
  for (const z of zs) paths.push(line(-FAR, z + LANE, 1, 0), line(FAR, z - LANE, -1, 0));
  for (const x of xs) paths.push(line(x + LANE, FAR, 0, -1), line(x - LANE, -FAR, 0, 1));
  for (const x of stubs) paths.push(corner([x + LANE, FAR], [x + LANE, ring + LANE], [FAR, ring + LANE]), corner([x - LANE, -FAR], [x - LANE, -ring - LANE], [-FAR, -ring - LANE]), corner([-FAR, ring + LANE], [x - LANE, ring + LANE], [x - LANE, FAR]), corner([FAR, -ring - LANE], [x + LANE, -ring - LANE], [x + LANE, -FAR]));
  const nodes = [...xs, ...stubs].flatMap((x) => zs.filter((z) => xs.includes(x) || Math.abs(z) >= ring).map((z) => ({ x, z, off: (x + z) * 0.045 })));
  const stops = paths.map((p) => nodes.flatMap((n) => { const i = p.findIndex((q) => Math.abs(q.x - n.x) < BOX && Math.abs(q.z - n.z) < BOX); return i < 0 ? [] : [{ s: i * STEP, n, across: Math.abs(Math.cos(p[i]!.a)) > 0.7 }]; }).sort((a, b) => a.s - b.s));
  const go = (n: { off: number }, across: boolean, t: number) => { const u = ((((t + n.off) % WHOLE) + WHOLE) % WHOLE); return across ? u < GREEN : u >= GREEN + CLEAR && u < 2 * GREEN + CLEAR; };
  type Car = { path: number; s: number; was: number; v: number; half: number; sort: number; slot: number; p: Ride };
  const spot = (path: number, s: number) => paths[path]![Math.min(paths[path]!.length - 1, Math.max(0, Math.round(s / STEP)))]!;
  const smooth = (path: number, s: number): Ride => { const p = paths[path]!, j = Math.min(p.length - 2, Math.floor(s / STEP)), k = s / STEP - j, a = p[j]!, b = p[j + 1]!, turn = Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a)); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, a: a.a + turn * k }; };
  const slots: (Car | undefined)[][] = sorts.map(([, room]) => Array(room).fill(undefined)), due = paths.map(() => rnd() * 2); let live: Car[] = [], t = 0;
  const enter = (path: number, s = 0) => { const roll = rnd(), sort = roll < 0.66 ? 0 : roll < 0.89 ? 1 : 2, slot = slots[sort]!.indexOf(undefined), p = spot(path, s); if (slot < 0 || live.length >= most || live.some((c) => Math.hypot(c.p.x - p.x, c.p.z - p.z) < 13)) return false; const car: Car = { path, s, was: s, v: FAST, half: sorts[sort]![0] / 2, sort, slot, p }; slots[sort]![slot] = car; live.push(car); return true; };
  // Streets start busy, with nobody inside a crossing.
  paths.forEach((p, i) => { for (let s = 8 + rnd() * 20; s < p.length * STEP - 8; s += 12 + rnd() * 30) { const q = spot(i, s); if (!nodes.some((n) => Math.abs(n.x - q.x) < BOX + 5 && Math.abs(n.z - q.z) < BOX + 5)) enter(i, s); } });
  const step = () => {
    t += DT; paths.forEach((_, i) => { if (t >= due[i]! && enter(i)) due[i] = t + 1.6 + rnd() * 3; });
    const next = live.map((c) => {
      const h = c.p.a, ux = Math.cos(h), uz = -Math.sin(h); let gap = 1e9, lead: Car | undefined;
      for (const q of live) { if (q === c) continue; const dx = q.p.x - c.p.x, dz = q.p.z - c.p.z; if (Math.abs(dx) > 26 || Math.abs(dz) > 26 || dx * ux + dz * uz < 0) continue; for (let d = 1; d < 26; d += 1) { const f = spot(c.path, c.s + d); if (Math.abs(f.x - q.p.x) < 1.7 && Math.abs(f.z - q.p.z) < 1.7) { const g = d - q.half - c.half - 1.1; if (g < gap) { gap = g; lead = q; } break; } } }
      const stop = stops[c.path]!.find((s) => s.s > c.s + c.half - 0.6);
      if (stop) { const room = stop.s - c.s - c.half, full = lead && lead.v < 5 && gap < room + 2 * BOX + 2 * c.half; const side = Math.abs(Math.cos(h)) > 0.7, busy = room < 12 && live.some((q) => q !== c && Math.abs(q.p.x - stop.n.x) < BOX + 4 && Math.abs(q.p.z - stop.n.z) < BOX + 4 && ((Math.abs(Math.cos(q.p.a)) > 0.7) !== side || (Math.abs(Math.sin(q.p.a)) > 0.3 && Math.abs(Math.cos(q.p.a)) > 0.3)) && (side ? Math.abs(q.p.z - c.p.z) < BOX : Math.abs(q.p.x - c.p.x) < BOX)); if (room < 30 && (full || busy || !go(stop.n, stop.across, t)) && room > (c.v * c.v) / 90 - 0.7) gap = Math.min(gap, room); }
      const want = Math.min(FAST, Math.max(0, gap) * 2.2); return Math.max(0, c.v + Math.max(-46 * DT, Math.min(15 * DT, want - c.v)));
    });
    live.forEach((c, i) => { c.was = c.s; c.v = next[i]!; c.s += c.v * DT; c.p = spot(c.path, c.s); });
    live = live.filter((c) => c.s < paths[c.path]!.length * STEP - 1 || void (slots[c.sort]![c.slot] = undefined));
  };
  return { step, at(sort: number, i: number, k: number): Ride | undefined { const c = slots[sort]![i]; return c && smooth(c.path, c.was + (c.s - c.was) * k); }, all: () => live.map((c) => ({ ...c.p, long: c.half * 2, v: c.v })) };
}
