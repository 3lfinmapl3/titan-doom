/**
 * The golden light: three short blinks in a corner of the picture, and dark
 * again. It is somewhere out there, beyond the edge of the screen. Whoever gets
 * there finds nothing, and it blinks in another corner.
 */
import type { World } from '../sim/World';
import { BLINKS_SECONDS, threeBlinks } from './blinks';

/** Out of the picture on every screen, and never further than that. */
const AWAY = 1900;
const FURTHEST = 2300;
/** From here on the place itself is in the picture: nothing shines there. */
const SEEN = 900;
/** This close is there. */
const REACH = 520;
/** Dark for this long before it reminds someone who is looking for it, seconds. */
const DARK = 5;
/** Off the horizontal, so that it shines in a corner on wide and narrow screens alike. */
const SLANT = 0.6;

/** Screen corners as bearings. Not the bottom left, where the stick is. */
export const CORNER = { topRight: -SLANT, bottomRight: SLANT } as const;

export class Signal {
  x = 0;
  y = 0;
  private clock = 0;
  private calling = false;

  /** How bright it is; it grows as somebody comes nearer. */
  power = 1;

  constructor(private readonly world: World, readonly color: 'gold' | 'violet' = 'gold') {}

  /** Blinks three times out there. `calling`: again after a while, until someone comes. */
  blink(bearing: number, calling = false): void {
    const p = this.world.player;
    this.x = p.x + Math.cos(bearing) * AWAY;
    this.y = p.y + Math.sin(bearing) * AWAY;
    this.clock = 0;
    this.calling = calling;
  }

  /** Brightness, 0..1. */
  get lit(): number {
    return this.distance < SEEN ? 0 : threeBlinks(this.clock);
  }

  get distance(): number {
    const p = this.world.player;
    return Math.hypot(this.x - p.x, this.y - p.y);
  }

  get reached(): boolean {
    return this.distance < REACH;
  }

  step(dt: number): void {
    this.clock += dt;
    if (this.calling && this.clock > BLINKS_SECONDS + DARK) this.clock = 0;
    // Flying the wrong way doesn't lose it.
    const p = this.world.player;
    const d = this.distance;
    if (d <= FURTHEST) return;
    this.x = p.x + ((this.x - p.x) / d) * FURTHEST;
    this.y = p.y + ((this.y - p.y) / d) * FURTHEST;
  }
}
