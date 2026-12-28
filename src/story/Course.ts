/**
 * A course of rings through the scrapyard. Rings are set out ahead of the ship
 * as it goes, two at a time, with wreckage beside the way. Nothing is failed:
 * a ring that was flown past goes dark, and one left far behind is set out again.
 */
import type { World } from '../sim/World';

export interface Gate {
  id: number;
  x: number;
  y: number;
  /** The way through it. */
  angle: number;
  state: 'waiting' | 'next' | 'passed' | 'missed';
  /** Seconds in this state. */
  age: number;
}

const FIRST = 900;
const STEP = 820;
const TURN = 0.6;
/** Half the opening, and how close to its plane counts as through. */
const HALF = 140;
const DEPTH = 70;
/** This far past it, it is missed; this far away from it, the course comes to the ship. */
const PAST = 260;
const LOST = 1900;
/** Wreckage beside each ring. */
const JUNK = { near: 210, far: 330 } as const;
/** Seconds a ring stays after it is done. */
const LINGER = 2.5;

export class Course {
  readonly gates: Gate[] = [];
  passed = 0;
  private placed = 0;
  private settled = 0;

  constructor(private readonly world: World, private readonly count: number, private readonly onPassed: () => void) {
    this.place();
    this.place();
  }

  get done(): boolean {
    return this.settled >= this.count;
  }

  /** The ring to fly through. */
  get next(): Gate | null {
    return this.gates.find((g) => g.state === 'next') ?? null;
  }

  step(dt: number): void {
    const p = this.world.player;
    for (const g of this.gates) g.age += dt;
    const next = this.next;
    if (next) {
      const dx = p.x - next.x;
      const dy = p.y - next.y;
      const along = dx * Math.cos(next.angle) + dy * Math.sin(next.angle);
      const across = -dx * Math.sin(next.angle) + dy * Math.cos(next.angle);
      if (Math.abs(along) < DEPTH && Math.abs(across) < HALF) {
        this.passed++;
        this.settle(next, 'passed');
        this.onPassed();
      } else if (Math.hypot(dx, dy) > LOST) this.again();
      else if (along > PAST) this.settle(next, 'missed');
    }
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const g = this.gates[i]!;
      if ((g.state === 'passed' || g.state === 'missed') && g.age > LINGER) this.gates.splice(i, 1);
    }
  }

  private settle(g: Gate, state: 'passed' | 'missed'): void {
    Object.assign(g, { state, age: 0 });
    this.settled++;
    const following = this.gates.find((o) => o.state === 'waiting');
    if (following) Object.assign(following, { state: 'next', age: 0 });
    this.place();
  }

  /** The player went somewhere else: so does the course. */
  private again(): void {
    const open = this.gates.filter((g) => g.state === 'next' || g.state === 'waiting');
    for (const g of open) this.gates.splice(this.gates.indexOf(g), 1);
    this.placed -= open.length;
    this.place();
    this.place();
  }

  private place(): void {
    if (this.placed >= this.count) return;
    this.placed++;
    const { rng, hazards, player: p } = this.world;
    const last = this.gates.filter((g) => g.state === 'next' || g.state === 'waiting').pop();
    const from = last ?? { x: p.x, y: p.y, angle: Math.hypot(p.vx, p.vy) > 40 ? Math.atan2(p.vy, p.vx) : p.angle };
    const angle = from.angle + (last ? rng.range(-TURN, TURN) : 0);
    const distance = last ? STEP : FIRST;
    const g: Gate = { id: this.world.newId(), x: from.x + Math.cos(angle) * distance, y: from.y + Math.sin(angle) * distance, angle, state: last ? 'waiting' : 'next', age: 0 };
    this.gates.push(g);
    // The way through is always free.
    for (let i = hazards.rocks.length - 1; i >= 0; i--) if (Math.hypot(hazards.rocks[i]!.x - g.x, hazards.rocks[i]!.y - g.y) < JUNK.near) hazards.rocks.splice(i, 1);
    for (const side of [-1, 1]) {
      const d = rng.range(JUNK.near, JUNK.far) * side;
      hazards.addRock({ x: g.x - Math.sin(angle) * d, y: g.y + Math.cos(angle) * d, vx: 0, vy: 0, radius: rng.range(40, 62) });
    }
  }
}
