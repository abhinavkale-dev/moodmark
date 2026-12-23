export const STATES = ["idle", "listening", "thinking", "talking", "working", "worried", "done", "error"] as const;
export type State = (typeof STATES)[number];

export const REST = { yaw: 0, pitch: 0, roll: 0, twist: 0, y: 0, sx: 1, sy: 1, melt: 0, check: 0, ripple: 0, fade: 0 };
export type Pose = typeof REST;

export interface Moment {
  /** Seconds since the logo appeared, and since this state began. */
  clock: number;
  since: number;
  wide: boolean;
  shadow: boolean;
  level: number;
}

const TAU = Math.PI * 2, { sin, exp } = Math;
export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const ease = (t: number) => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };
/** Up and back down between 0 and 1, starting and ending still. */
const bump = (t: number) => sin(clamp(t) * Math.PI) ** 2;

/** Stand-in for a microphone: short bursts, like speech. */
export const speech = (t: number) => clamp(0.5 + 0.5 * sin(t * 9.1) * sin(t * 3.7 + 1)) * clamp(0.55 + 0.6 * sin(t * 1.7));

// The pose each state asks for. Springs carry the logo there, so any state can interrupt any other.
export const POSES: Record<State, (m: Moment) => Partial<Pose>> = {
  idle: ({ clock: t }) => ({ y: 0.025 * sin(t * 1.7), yaw: 0.16 * sin(t * 0.8), pitch: 0.05 * sin(t * 0.63) }),
  listening: ({ clock: t, level: v }) => ({ yaw: 0.3 * sin(t * 0.9), pitch: -0.12, sx: 1 + 0.12 * v, sy: 1 + 0.12 * v, ripple: 0.004 + 0.02 * v }),
  thinking: ({ since: s, wide }) => ({ twist: 0.95 * sin(s * 2.1), yaw: 0.3 * sin(s * 1.3), roll: 0.07 * sin(s * 1.05), pitch: 0.1 * sin(s * 0.9), y: 0.05 * sin(s * 2.1), melt: wide ? 0 : 0.07 + 0.05 * sin(s * 4.2) }),
  // Talking stretches up and down where listening swells, so the two never look alike. Without a shadow the frame is tighter, so it squashes more than it stretches.
  talking: ({ clock: t, level: v, shadow }) => ({ sy: shadow ? 0.96 + 0.26 * v : 0.84 + 0.2 * v, sx: (shadow ? 1.03 : 1.05) - 0.1 * v, y: shadow ? 0.09 * v : -0.01, roll: 0.09 * sin(t * 2.3), yaw: 0.22 * sin(t * 1.4), pitch: 0.06 - 0.16 * v }),
  worried: ({ clock: t, level: v }) => ({ roll: 0.035 * v * sin(t * 22) + 0.06 * sin(t * 1.1), yaw: 0.32 * sin(t * 2.6) * (0.5 + 0.5 * v), sx: 1 + 0.05 * v, sy: 1 - 0.2 * v, y: -0.1 * v, pitch: 0.12 * v, melt: 0.05 * v }),
  // Wide logos swing instead of spinning, so the word stays readable.
  working: ({ since: s, wide }) => ({ yaw: wide ? 0.75 * sin((s * TAU) / 1.5) : 0, pitch: 0.1, roll: 0.06 * sin((s * TAU) / 1.5), sy: 1 + 0.035 * sin((s * TAU) / 0.75), sx: 1 - 0.03 * sin((s * TAU) / 0.75) }),
  //    0 ms  crouches
  //  130 ms  hops
  //  160 ms  becomes a tick, halfway there at the top of the hop
  //  740 ms  lands and settles
  // 1750 ms  turns back during a smaller hop, then sways again
  done: ({ clock: t, since: s, shadow }) => {
    const crouch = bump(s / 0.3), hop = bump((s - 0.13) / 0.64), land = s > 0.74 ? exp(-(s - 0.74) * 8) * sin((s - 0.74) * 16) : 0, back = ease((s - 1.75) / 0.55), again = bump((s - 1.7) / 0.6);
    return { y: (shadow ? 0.3 : 0.07) * hop + (shadow ? 0.08 : 0.04) * again, sy: 1 - 0.16 * crouch - 0.15 * land + (shadow ? 0.06 : 0.02) * hop, sx: 1 + 0.1 * crouch + 0.1 * land - 0.04 * hop, check: ease((s - 0.16) / 0.56) - back, yaw: -0.18 * ease(s / 0.5) * (1 - back) + 0.16 * sin(t * 0.8) * back };
  },
  error: ({ clock: t, since: s }) => {
    const sag = ease((s - 0.5) / 0.7);
    return { roll: 0.36 * exp(-s * 4) * sin(s * 25) * ease(s / 0.12) + 0.05 * sag, sy: 1 - 0.5 * sag + 0.012 * sin(t * 1.4) * sag, sx: 1 + 0.2 * sag, melt: 0.22 * sag, fade: 0.55 * sag, pitch: -0.1 * sag, y: -0.19 * sag };
  },
};

// Reduced motion: one still pose per state, with no looping.
export const STILL: Record<State, Partial<Pose>> = { idle: {}, listening: { sx: 1.08, sy: 1.08 }, thinking: { yaw: 0.45 }, talking: { sy: 1.12, y: 0.05 }, worried: { sy: 0.85, y: -0.08, roll: 0.12 }, working: { yaw: -0.45 }, done: { check: 1 }, error: { sx: 1.2, sy: 0.55, y: -0.17, fade: 0.55 } };

export const STIFFNESS: Partial<Record<State, number>> = { done: 900, error: 900, listening: 420, talking: 520, worried: 700 };
