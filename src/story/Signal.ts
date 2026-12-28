/**
 * The light between the wrecks. It blinks three times, over and over. Flying
 * towards it makes it brighter, but it always keeps its distance; flying away
 * doesn't lose it. Remembers which of the two the player did.
 */
import type { World } from '../sim/World';
import { blinking } from './blinks';

const START = 1500;
/** It never lets anyone closer than this, and never falls further behind than that. */
const NEAREST = 640;
const FURTHEST = 2300;
/** Closing in by this much is flying towards it. */
const TOWARDS = 320;

export class Signal {
  x: number;
  y: number;
  /** Goes out for good. */
  out = false;
  private clock = 0;
  /** How far the ship itself has flown towards it. */
  private closing = 0;
  private mark = 0;

  constructor(private readonly world: World, bearing: number) {
    const p = world.player;
    this.x = p.x + Math.cos(bearing) * START;
    this.y = p.y + Math.sin(bearing) * START;
  }

  /** Brightness, 0..1. */
  get lit(): number {
    return this.out ? 0 : blinking(this.clock);
  }

  /** 0 far away .. 1 as close as it gets. */
  get near(): number {
    const p = this.world.player;
    return Math.max(0, Math.min(1, 1 - (Math.hypot(this.x - p.x, this.y - p.y) - NEAREST) / (FURTHEST - NEAREST)));
  }

  step(dt: number): void {
    this.clock += dt;
    const p = this.world.player;
    const dx = this.x - p.x;
    const dy = this.y - p.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    this.closing += ((p.vx * dx + p.vy * dy) / d) * dt;
    const keep = Math.max(NEAREST, Math.min(FURTHEST, d));
    this.x = p.x + (dx / d) * keep;
    this.y = p.y + (dy / d) * keep;
  }

  /** From here on it counts which way the player flies. */
  watch(): void {
    this.mark = this.closing;
  }

  get followed(): boolean {
    return this.closing - this.mark > TOWARDS;
  }
}
