/**
 * Somewhere to go while somebody talks. One arrow, always the same way: onwards.
 * The place it points at stays ahead of the ship, however far the player flies,
 * until the next thing is ready to happen there.
 */
import type { World } from '../sim/World';

/** How far ahead the place is: never in the picture. */
const AHEAD = 1700;
/** Where the next thing stands: near enough to get there, and never in the player's face. */
const NEXT = 1000;

export class Trail {
  at: { x: number; y: number };

  /** `way`: where onwards is, radians. */
  constructor(private readonly world: World, readonly way: number) {
    this.at = this.ahead(AHEAD);
  }

  step(): void {
    this.at = this.ahead(AHEAD);
  }

  /** Where the next thing should stand. */
  end(): { x: number; y: number } {
    return this.ahead(NEXT);
  }

  private ahead(distance: number): { x: number; y: number } {
    const { player: p } = this.world;
    return { x: p.x + Math.cos(this.way) * distance, y: p.y + Math.sin(this.way) * distance };
  }
}
