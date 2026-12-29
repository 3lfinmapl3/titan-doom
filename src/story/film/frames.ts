/** A film that is worked out once, frame by frame, and then looked up at any moment. */
import { clamp, lerp } from '../../core/math';

/** Part of a film's frame at `t` seconds, between the two frames around it. `step`: seconds from frame to frame. */
export function between<F, T extends object>(frames: readonly F[], step: number, t: number, pick: (f: F) => T): T {
  const x = clamp(t / step, 0, frames.length - 1);
  const i = Math.min(frames.length - 2, Math.floor(x));
  const a = pick(frames[i]!) as Record<string, number>;
  const b = pick(frames[i + 1]!) as Record<string, number>;
  return Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k]!, b[k]!, x - i)])) as T;
}
