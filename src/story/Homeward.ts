/**
 * The way home. The base station is a real place in the world: the GPS points
 * at it, and it comes into view when the ship gets there.
 *
 * How long the flight takes is up to the story, not to how straight the player
 * flies. So while the station is still far out of sight, it is slid along the
 * line to the ship to keep the distance near what the story has left to tell.
 * Flying towards it always shortens the distance, flying away lengthens it.
 */
import { clamp } from '../core/math';
import type { World } from '../sim/World';

/** Distance at the start, and the least while there is still story to come (world units). */
const START = 92_000;
const HOLD = 6_500;
/** How fast the journey goes by, units/s. */
const PACE = 205;
/** How far the player's own flying can put them ahead or behind. */
const AHEAD = 0.92;
const BEHIND = 1.1;
/** Final approach: just out of view on every screen. */
const ARRIVAL = 2200;
const UNITS_PER_KM = 100;

export class Homeward {
  x = 0;
  y = -START;
  private left = START;
  private landed = false;

  constructor(private readonly world: World) {}

  get distance(): number {
    const p = this.world.player;
    return Math.hypot(this.x - p.x, this.y - p.y);
  }

  get km(): number {
    return Math.round(this.distance / UNITS_PER_KM);
  }

  /** Direction from the ship, radians. */
  get bearing(): number {
    const p = this.world.player;
    return Math.atan2(this.y - p.y, this.x - p.x);
  }

  update(dt: number): void {
    if (this.landed) return;
    this.left = Math.max(HOLD, this.left - PACE * dt);
    this.place(clamp(this.distance, this.left * AHEAD, this.left * BEHIND));
  }

  /** The last stretch: from here on the station stays where it is. */
  arrive(): void {
    this.place(Math.min(this.distance, ARRIVAL));
    this.landed = true;
  }

  private place(distance: number): void {
    const p = this.world.player;
    const a = this.bearing;
    this.x = p.x + Math.cos(a) * distance;
    this.y = p.y + Math.sin(a) * distance;
  }
}
