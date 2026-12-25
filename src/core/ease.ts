/** Smooth curves through a few points, for scenes that must run the same way every time. */
import { clamp, lerp } from './math';

/** 0..1 with a soft start and stop. */
export const smooth = (k: number): number => {
  const c = clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};

export type Keys = readonly (readonly [at: number, value: number])[];

/** The value at `t` on a curve that eases from key to key and holds at both ends. */
export function keyed(t: number, keys: Keys): number {
  const last = keys[keys.length - 1]!;
  if (t <= keys[0]![0]) return keys[0]![1];
  if (t >= last[0]) return last[1];
  const i = keys.findIndex(([at]) => at > t);
  const [from, a] = keys[i - 1]!;
  const [to, b] = keys[i]!;
  return lerp(a, b, smooth((t - from) / (to - from)));
}
