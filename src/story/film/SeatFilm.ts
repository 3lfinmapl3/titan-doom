/**
 * The scene behind the pilot's visor (mission 3): Sable's ship drifts past with
 * her lamp still in the cockpit, and two sudden looks: the empty seat, and the
 * buckle. Times in seconds and positions in shares of the screen;
 * scenes/SeatScene.ts paints it.
 */
import { keyed, smooth, type Keys } from '../../core/ease';
import { clamp } from '../../core/math';

/** The three blinks of the lamp, the first look, the second, the moment the view lets go, and the end. */
export const BLINKS = [3.5, 5, 6.5] as const;
export const SEAT_AT = 8.6;
export const BUCKLE_AT = 11;
/** What the pilot thinks at the buckle, and then understands. */
export const THOUGHT_AT = 12.4;
export const TRUTH_AT = 17;
export const LET_GO_AT = 21.4;
export const SEAT_SECONDS = 26.4;
/** How long a sudden look takes to get there. */
const SNAP = 0.28;
const BLINK = 0.8;

export interface Placed {
  x: number;
  y: number;
  /** Width, in screen widths. */
  size: number;
  angle: number;
}

/** Black, 0..1: a slow start, and a slower end. */
export function dark(t: number): number {
  if (t < 2) return 1 - smooth((t - 0.3) / 1.5);
  return smooth((t - SEAT_SECONDS + 2.4) / 2.2);
}

/** Which picture is on: the ship going by, or one of the looks, and how far it has come closer, 0..1. */
export function look(t: number): { at: 'space' | 'seat' | 'buckle'; zoom: number; shake: number } {
  const shake = (from: number): number => (t < from ? 0 : Math.max(0, 1 - (t - from) / 0.45) ** 2);
  if (t >= SEAT_AT && t < BUCKLE_AT) return { at: 'seat', zoom: smooth((t - SEAT_AT) / SNAP), shake: shake(SEAT_AT) * 0.7 };
  if (t >= BUCKLE_AT && t < LET_GO_AT) return { at: 'buckle', zoom: smooth((t - BUCKLE_AT) / SNAP), shake: shake(BUCKLE_AT) * 0.5 };
  return { at: 'space', zoom: 0, shake: 0 };
}

/** How much of the last look is left while the view goes back to the ship. */
export const letGo = (t: number): number => (t < LET_GO_AT ? 0 : 1 - smooth((t - LET_GO_AT) / 0.9));

/** The wreck: in from the right, very close, and out to the left. It waits for nobody, but it is slow. */
const ACROSS: Keys = [[0.4, 1.4], [3.5, 0.74], [SEAT_AT, 0.48], [LET_GO_AT, 0.28], [SEAT_SECONDS, -0.62]];
const TILT: Keys = [[0.4, -0.2], [SEAT_AT, -0.03], [LET_GO_AT, 0.05], [SEAT_SECONDS, 0.2]];
export function wreck(t: number): Placed {
  const k = clamp((t - 0.4) / (SEAT_SECONDS - 0.4), 0, 1);
  return { x: keyed(t, ACROSS), y: 0.5 + Math.sin(k * 5) * 0.035, size: 1.02 + 0.16 * Math.sin(k * Math.PI), angle: keyed(t, TILT) };
}

/** Her lamp, 0..1: hardly there, and three blinks on the way. */
export function lamp(t: number): number {
  for (const at of BLINKS) {
    const k = (t - at) / BLINK;
    if (k >= 0 && k < 1) return Math.min(1, Math.sin(Math.PI * k) * 1.6);
  }
  return 0;
}
