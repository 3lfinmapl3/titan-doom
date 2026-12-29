/**
 * The golden light between the wrecks. It blinks three times, over and over,
 * never far away. It keeps a little distance until the talking is done; then it
 * stays where it is and can be reached.
 */
import type { World } from '../sim/World';
import { blinking } from './blinks';

/** Close enough to be seen at once. */
const START = 600;
const NEAREST = 400;
const FURTHEST = 1150;
/** This close is nearly there. */
const REACH = 270;

export class Signal {
  x: number;
  y: number;
  /** Goes out for good. */
  out = false;
  /** Holds still for whoever flies to it. */
  open = false;
  private clock = 0;

  constructor(private readonly world: World, bearing: number) {
    const p = world.player;
    this.x = p.x + Math.cos(bearing) * START;
    this.y = p.y + Math.sin(bearing) * START;
  }

  /** Brightness, 0..1. */
  get lit(): number {
    return this.out ? 0 : blinking(this.clock);
  }

  get distance(): number {
    const p = this.world.player;
    return Math.hypot(this.x - p.x, this.y - p.y);
  }

  /** 0 far away .. 1 within reach. */
  get near(): number {
    return Math.max(0, Math.min(1, 1 - (this.distance - REACH) / (FURTHEST - REACH)));
  }

  get reached(): boolean {
    return this.open && this.distance < REACH;
  }

  step(dt: number): void {
    this.clock += dt;
    if (this.out) return;
    const p = this.world.player;
    const d = Math.max(1, this.distance);
    const keep = Math.max(this.open ? 0 : NEAREST, Math.min(FURTHEST, d));
    this.x = p.x + ((this.x - p.x) / d) * keep;
    this.y = p.y + ((this.y - p.y) / d) * keep;
  }
}
