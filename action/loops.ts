import { ease, POSES } from "../src/motion";
import { MOVES, type Move } from "../demo/moves";

const TAU = Math.PI * 2, { sin } = Math;
const still = { clock: 0, level: 0, shadow: false };

// People look at a README for a second, so each loop spends most of its time on the answer.
export const LOOPS: Record<"passing" | "failing" | "running" | "idle", Move> = {
  //    0 ms  hops and becomes a tick
  // 1500 ms  holds the tick, turning a little
  // 4500 ms  turns back, then starts again
  passing: { name: "Passing", length: 5.6, at(u, wide) {
    const t = u * 5.6, held = Math.min(1, Math.max(0, (t - 1.5) / 3)), pose = POSES.done({ ...still, wide, since: t < 1.5 ? t : Math.max(1.5, t - 3) });
    return { ...pose, yaw: (pose.yaw ?? 0) + 0.3 * sin(held * Math.PI) ** 2 };
  } },
  // Stays slumped, and shakes its head once per loop.
  failing: { name: "Failing", length: 4, at(u, wide) {
    const t = u * 4, shake = ease(t / 0.3) * (1 - ease((t - 0.5) / 0.9));
    return { ...POSES.error({ ...still, wide, since: 60 }), roll: 0.05 + 0.13 * shake * sin(t * TAU * 2.5), sy: 0.5 + 0.02 * sin(u * TAU) };
  } },
  running: MOVES.spin!,
  idle: { name: "Idle", length: 1, at: () => ({ yaw: 0 }) },
};
