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
/** How fast the base comes to meet a player who never flies there, units/s. */
const PATIENCE = 60;

/** A flight home: how far it is at first, the least it gets while there is story left, and how fast it goes by. */
export interface Journey {
  start: number;
  hold: number;
  pace: number;
}

export class Homeward {
  x = 0;
  y: number;
  private left: number;
  /** It stays where it is. */
  private landed = false;
  /** The furthest it can be, once the player is sent there. */
  private furthest: number | null = null;

  constructor(private readonly world: World, private readonly journey: Journey = { start: START, hold: HOLD, pace: PACE }) {
    this.left = journey.start;
    this.y = -journey.start;
  }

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
    if (this.furthest !== null) {
      this.furthest = Math.max(0, this.furthest - PATIENCE * dt);
      this.place(Math.min(this.distance, this.furthest));
      return;
    }
    this.left = Math.max(this.journey.hold, this.left - this.journey.pace * dt);
    this.place(clamp(this.distance, this.left * AHEAD, this.left * BEHIND));
  }

  /** The player steers there alone: this far, and however they fly they will arrive. */
  approach(distance: number): void {
    this.place(distance);
    this.furthest = distance * BEHIND;
  }

  /** It is there, this far off that way, and doesn't move any more. */
  settle(distance: number, bearing: number): void {
    const p = this.world.player;
    this.x = p.x + Math.cos(bearing) * distance;
    this.y = p.y + Math.sin(bearing) * distance;
    this.landed = true;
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
