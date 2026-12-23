import { POSES, REST, type Pose } from "../src/motion";

const TAU = Math.PI * 2, { sin, cos, abs, exp, PI } = Math;
const ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (6 * t - 15) + 10); };

export interface Move { name: string; /** Seconds in one loop. */ length: number; /** Pose at `u`, from 0 to 1. Both ends match, so it loops. */ at(u: number, wide: boolean): Partial<Pose> & { turn?: number } }

export const MOVES: Record<string, Move> = {
  jump: { name: "Jump", length: 1.2, at(u) {
    const s = u * 1.2, squat = ease(s / 0.16) - ease((s - 0.16) / 0.08), air = s > 0.2 && s < 0.72 ? sin(((s - 0.2) / 0.52) * PI) : 0, land = s > 0.72 ? exp(-(s - 0.72) * 9) * cos((s - 0.72) * 21) * (1 - ease((s - 1) / 0.2)) : 0;
    return { y: 0.29 * air - 0.1, // starts low, so tall logos have room to jump
      sy: 1 - 0.24 * squat + 0.09 * air - 0.2 * land, sx: 1 + 0.16 * squat - 0.06 * air + 0.14 * land, yaw: 0.3 * sin(u * TAU) };
  } },
  spin: { name: "Spin", length: 2, at: (u, wide) => (wide ? { yaw: 0.8 * sin(u * TAU), pitch: 0.08 } : { turn: TAU * (u - 0.065 * sin(2 * TAU * u)), pitch: 0.1 }) },
  wave: { name: "Wave", length: 1.6, at: (u) => ({ roll: 0.26 * sin(u * TAU), yaw: 0.35 * cos(u * TAU), y: 0.04 * abs(sin(u * TAU)) }) },
  tick: { name: "Tick", length: 3, at(u, wide) {
    const s = u * 3, pose = POSES.done({ clock: 0, since: s, wide, shadow: true, level: 0 });
    return { ...pose, yaw: pose.yaw! + 0.12 * sin(u * TAU) ** 2 };
  } },
  think: { name: "Think", length: 2.4, at: (u) => ({ twist: 0.95 * sin(u * TAU), yaw: 0.3 * sin(u * TAU + 0.6), y: 0.04 * sin(2 * u * TAU) }) },
  talk: { name: "Talk", length: 2, at(u) {
    const v = abs(sin(3 * u * TAU)) * (0.55 + 0.45 * sin(u * TAU));
    return { sx: 1 + 0.15 * v, sy: 1 + 0.15 * v, ripple: 0.004 + 0.02 * v, yaw: 0.25 * sin(u * TAU), pitch: -0.1 };
  } },
  flop: { name: "Flop", length: 3, at(u) {
    const s = u * 3, sag = ease((s - 0.45) / 0.6) - ease((s - 2.2) / 0.45), pop = s > 2.6 ? 0.07 * sin(((s - 2.6) / 0.4) * PI) : 0;
    return { roll: 0.36 * exp(-s * 4) * sin(s * 25) * ease(s / 0.12) * (1 - ease((s - 1) / 1)), sy: 1 - 0.5 * sag + pop, sx: 1 + 0.2 * sag - pop * 0.6, melt: 0.22 * sag, fade: 0.55 * sag, y: -0.19 * sag };
  } },
  float: { name: "Float", length: 3, at: (u) => ({ y: 0.05 * sin(u * TAU), yaw: 0.3 * cos(u * TAU), pitch: 0.07 * sin(u * TAU) }) },
};

export const poseAt = (move: Move, u: number, wide: boolean) => { const { turn = 0, ...pose } = move.at(u, wide); return { pose: { ...REST, ...pose }, turn }; };
