/**
 * Barrow's tow cable with a part of Sable's ship on it. It drifts until the
 * Falcon comes close, then hangs behind her and swings in every turn, and
 * whatever it swings into breaks. The Hammer can pull one as well.
 */
import { damageAlien } from '../sim/combat';
import type { Ship } from '../sim/types';
import type { World } from '../sim/World';

export const CABLE = 250;
/** This close hooks it on. */
const CATCH = 190;
export const TAIL_RADIUS = 66;
/** How much of its swing it loses per second. */
const DRAG = 0.55;
/** Slower than this against something, it only nudges, units/s. */
const HARD = 150;
const DAMAGE = 420;
/** Seconds before it can hit the same one again. */
const AGAIN = 0.5;

export class Tow {
  vx = 0;
  vy = 0;
  angle = 0.6;
  hooked = false;
  /** Barrow has sent the cable: it can be hooked on. */
  ready = false;
  /** 0..1: how hard the cable pulls. */
  strain = 0;
  /** Enemies it has struck. */
  hits = 0;
  onHook: () => void = () => undefined;
  onTaut: () => void = () => undefined;
  onHit: () => void = () => undefined;
  private readonly rest = new Map<number, number>();
  private slack = true;

  /** `by`: the ship that pulls it. */
  constructor(private readonly world: World, public x: number, public y: number, readonly by: Ship = world.player) {}

  step(dt: number): void {
    const p = this.by;
    const [dx, dy] = [p.x - this.x, p.y - this.y];
    const d = Math.max(1, Math.hypot(dx, dy));
    if (!this.hooked) {
      this.angle += 0.12 * dt;
      if (this.ready && d < CATCH) {
        this.hooked = true;
        this.onHook();
      }
      return;
    }
    const keep = Math.exp(-DRAG * dt);
    this.vx *= keep;
    this.vy *= keep;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.pull();
    this.strike(dt);
  }

  /** The cable doesn't stretch: what flies outwards is turned along the circle. */
  private pull(): void {
    const p = this.by;
    const [dx, dy] = [p.x - this.x, p.y - this.y];
    const d = Math.max(1, Math.hypot(dx, dy));
    this.strain *= 0.92;
    const [nx, ny] = [dx / d, dy / d];
    // It turns its broken end to the cable.
    this.angle = Math.atan2(dy, dx);
    if (d <= CABLE) {
      if (d < CABLE * 0.9) this.slack = true;
      return;
    }
    const out = (this.vx - p.vx) * nx + (this.vy - p.vy) * ny;
    if (out < 0) {
      this.vx -= out * nx;
      this.vy -= out * ny;
      this.strain = Math.min(1, this.strain - out / 500);
      if (this.slack && -out > 120) this.onTaut();
      this.slack = false;
    }
    this.x = p.x - nx * CABLE;
    this.y = p.y - ny * CABLE;
  }

  private strike(dt: number): void {
    for (const [id, left] of this.rest) {
      if (left <= dt) this.rest.delete(id);
      else this.rest.set(id, left - dt);
    }
    for (const a of this.world.aliens) {
      if (!a.alive || a.phase !== 'active' || this.rest.has(a.id) || a.def.behaviour === 'crusher') continue;
      if (Math.hypot(a.x - this.x, a.y - this.y) > a.def.radius + TAIL_RADIUS) continue;
      if (Math.hypot(this.vx - a.vx, this.vy - a.vy) < HARD) continue;
      this.rest.set(a.id, AGAIN);
      this.hits++;
      damageAlien(this.world, a, {
        damage: DAMAGE, knockback: 520, spin: 9, stagger: 0.6, fromX: this.x, fromY: this.y, sourceId: this.by.id, heavy: true, ignoresShield: true,
      });
      this.onHit();
    }
  }
}
