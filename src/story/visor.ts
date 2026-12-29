/**
 * The light behind a visor, the only face anyone in this world has. The lamps
 * never move or change shape: a mood is how brightly they burn and how steadily.
 */
import type { Mood } from './cast';

interface MoodLight {
  /** Brightness of the lamps, 0..1, and of the light they throw on the glass. */
  lamp: number;
  spill: number;
  /** Slow swell: share of the brightness, and seconds per breath. */
  breath: number;
  period: number;
  /** Fast, uneven shimmer: share of the brightness. */
  shimmer: number;
}

const MOODS: Readonly<Record<Mood, MoodLight>> = {
  calm: { lamp: 0.82, spill: 0.5, breath: 0.08, period: 4, shimmer: 0 },
  stern: { lamp: 1, spill: 0.42, breath: 0, period: 1, shimmer: 0 },
  alert: { lamp: 0.95, spill: 0.8, breath: 0, period: 1, shimmer: 0.22 },
  // Too bright, and never steady.
  panicky: { lamp: 1, spill: 1, breath: 0.25, period: 0.55, shimmer: 0.4 },
  // Turned down, with one slow sigh after another.
  disappointed: { lamp: 0.62, spill: 0.26, breath: 0.28, period: 2.6, shimmer: 0 },
  // Burnt down to embers, and close to going out at the bottom of each breath.
  grief: { lamp: 0.36, spill: 0.2, breath: 0.65, period: 3.4, shimmer: 0 },
};

/** Seconds for the light to settle into a new mood: it sinks slowly and flares up fast. */
const SINK = 0.9;
const FLARE = 0.18;

export interface VisorLight {
  lamp: number;
  spill: number;
}

/** Where the light is heading at `clock` seconds. */
export function moodLight(mood: Mood, clock: number, talking: boolean): VisorLight {
  const m = MOODS[mood];
  const breath = 1 - m.breath * (0.5 - 0.5 * Math.cos((clock / m.period) * Math.PI * 2));
  const shimmer = 1 - m.shimmer * (0.5 + 0.5 * Math.sin(clock * 47) * Math.sin(clock * 31));
  // Speech shows on the glass, a little in the lamps.
  const voice = talking ? 0.5 + 0.5 * Math.sin(clock * 21) * Math.sin(clock * 13.3) : 0;
  const level = breath * shimmer;
  return { lamp: m.lamp * level * (1 - 0.14 * voice), spill: m.spill * level * (1 + 0.7 * voice) };
}

/** One frame on the way from `now` to `goal`. */
export function settle(now: VisorLight, goal: VisorLight, dt: number): VisorLight {
  const step = (from: number, to: number): number => from + (to - from) * (1 - Math.exp(-dt / (to < from ? SINK / 3 : FLARE / 3)));
  return { lamp: step(now.lamp, goal.lamp), spill: step(now.spill, goal.spill) };
}
