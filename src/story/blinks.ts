/** Three blinks, a pause, three blinks: "Still here." The same signal wherever it is seen. */
const AT = [0, 0.55, 1.1] as const;
const ON = 0.3;
const PAUSE = 2.2;

/** Seconds the three blinks take, and until they begin again. */
export const BLINKS_SECONDS = AT[2] + ON;
export const BLINK_PERIOD = BLINKS_SECONDS + PAUSE;

/** Brightness, 0..1, `t` seconds after the first blink began. */
export function threeBlinks(t: number): number {
  for (const at of AT) {
    const k = (t - at) / ON;
    if (k >= 0 && k < 1) return Math.min(1, Math.sin(Math.PI * k) * 1.8);
  }
  return 0;
}

/** Over and over. */
export const blinking = (t: number): number => (t < 0 ? 0 : threeBlinks(t % BLINK_PERIOD));
