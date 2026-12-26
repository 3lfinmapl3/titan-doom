/**
 * Turns the way a phone is held into where the player is looking: -1..1 across
 * and down. Only changes count, so any way of holding it is "straight ahead";
 * a view that is held off centre drifts back. Works from whole rotations, not
 * from the raw angles, which jump when a phone is held upright.
 */
import { clamp } from './math';

/** W3C device orientation angles, degrees. */
export interface Orientation {
  alpha: number;
  beta: number;
  gamma: number;
}

/** Turning this far (radians) looks all the way to one side. */
const RANGE = 0.2;
/** Seconds for a held view to drift back. */
const RECENTRE = 7;
/** A larger turn between two readings is a glitch or a new session, not a hand. */
const GLITCH = 0.7;

/** Device to world, 3x3, rows first. */
export type Matrix = readonly number[];

/** The same from W3C angles. */
export function matrix({ alpha, beta, gamma }: Orientation): Matrix {
  const k = Math.PI / 180;
  const [ca, sa, cb, sb, cg, sg] = [Math.cos(alpha * k), Math.sin(alpha * k), Math.cos(beta * k), Math.sin(beta * k), Math.cos(gamma * k), Math.sin(gamma * k)];
  return [
    ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg,
    sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg,
    -cb * sg, sb, cb * cg,
  ];
}

export class TiltView {
  x = 0;
  y = 0;
  private last: Matrix | null = null;

  /** The next reading only sets where "straight ahead" is. For when nobody was looking for a while. */
  restart(): void {
    this.last = null;
  }

  /** A new reading; `screenAngle` is how far the screen is turned from the device's upright, degrees. */
  turn(now: Matrix, screenAngle: number): void {
    const was = this.last;
    this.last = now;
    if (!was) return;
    // The turn since the last reading, seen from the device itself.
    const cell = (r: number, c: number): number => was[r]! * now[c]! + was[r + 3]! * now[c + 3]! + was[r + 6]! * now[c + 6]!;
    const wx = (cell(2, 1) - cell(1, 2)) / 2;
    const wy = (cell(0, 2) - cell(2, 0)) / 2;
    if (cell(0, 0) + cell(1, 1) + cell(2, 2) < 1 + 2 * Math.cos(GLITCH)) return;
    const s = Math.sin((screenAngle * Math.PI) / 180);
    const c = Math.cos((screenAngle * Math.PI) / 180);
    this.x = clamp(this.x - (wx * s + wy * c) / RANGE, -1, 1);
    this.y = clamp(this.y - (wx * c - wy * s) / RANGE, -1, 1);
  }

  update(dt: number): void {
    const k = Math.exp(-dt / RECENTRE);
    this.x *= k;
    this.y *= k;
  }
}
