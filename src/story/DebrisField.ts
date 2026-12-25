/**
 * The wreck field: broken alien ships to steer around, and mines that go off
 * when the ship comes close. Wreckage knocks the ship aside, and mines throw it;
 * with `harm` set, both cost hull as well.
 *
 * The field travels with the player. Pieces left behind come round again ahead
 * of the ship, so it never runs out, whichever way the player flies.
 */
import { clamp } from '../core/math';
import { damageShip } from '../sim/combat';
import type { World } from '../sim/World';

export interface Wreck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spin: number;
  /** Which piece of wreckage it looks like. */
  look: number;
}

export interface Mine {
  x: number;
  y: number;
  /** Drifts towards the ship, so it can't be missed (the first one). */
  seeks: boolean;
  /** Distance at which it arms. */
  trigger: number;
  /** Seconds since it was laid. */
  age: number;
  /** Seconds until it goes off; null = not armed yet. */
  fuse: number | null;
}

export const WRECK_LOOKS = 5;
const AHEAD = 1450;
const BEHIND = 1750;
const FUSE = 0.4;
const BUMP_GAP = 0.35;
const BLAST = 250;
/** Hull lost at `harm` 1. */
const BUMP_DAMAGE = 2.5;
const MINE_DAMAGE = 11;

export class DebrisField {
  readonly wrecks: Wreck[] = [];
  readonly mines: Mine[] = [];
  /** Mines that have gone off so far. */
  tripped = 0;
  /** Mines the player got past, and hard knocks against wreckage. */
  cleared = 0;
  bumps = 0;
  /** 0 = only shoves, 1 = full damage. */
  harm = 0;
  /** Seconds between new mines ahead of the ship, or null for none. */
  mineEvery: number | null = null;
  private count = 0;
  private bump = 0;
  private mineTimer = 0;

  constructor(private readonly world: World) {}

  /** How many pieces drift around the ship. New ones appear ahead; spare ones are left behind. */
  setCount(count: number): void {
    this.count = count;
    for (let i = this.wrecks.length; i < count; i++) {
      const rng = this.world.rng;
      const at = this.ahead(AHEAD + rng.range(0, 1500), 0.75);
      this.wrecks.push({ ...at, vx: rng.range(-22, 22), vy: rng.range(-22, 22), radius: rng.range(38, 92), angle: rng.range(0, 6.28), spin: rng.range(-0.4, 0.4), look: rng.int(0, WRECK_LOOKS - 1) });
    }
  }

  addMine(seeks: boolean, distance = AHEAD, spread = 0.3): void {
    this.mines.push({ ...this.ahead(distance, spread), seeks, trigger: seeks ? 185 : 150, age: 0, fuse: null });
  }

  /** A point ahead of the ship, up to `spread` radians to either side. */
  ahead(distance: number, spread: number): { x: number; y: number } {
    const p = this.world.player;
    const speed = Math.hypot(p.vx, p.vy);
    const heading = (speed > 40 ? Math.atan2(p.vy, p.vx) : p.angle) + this.world.rng.range(-spread, spread);
    return { x: p.x + Math.cos(heading) * distance, y: p.y + Math.sin(heading) * distance };
  }

  update(dt: number): void {
    const p = this.world.player;
    this.bump -= dt;
    if (this.mineEvery !== null && (this.mineTimer -= dt) <= 0) {
      this.mineTimer = this.mineEvery;
      this.addMine(false, AHEAD, 0.45);
    }
    for (let i = this.wrecks.length - 1; i >= 0; i--) {
      const w = this.wrecks[i]!;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.angle += w.spin * dt;
      if (Math.hypot(w.x - p.x, w.y - p.y) > (this.wrecks.length <= this.count ? BEHIND + 1300 : BEHIND)) {
        if (this.wrecks.length <= this.count) Object.assign(w, this.ahead(AHEAD + this.world.rng.range(0, 500), 0.7));
        else this.wrecks.splice(i, 1);
        continue;
      }
      this.collide(w);
    }
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i]!;
      if (this.updateMine(m, dt)) this.mines.splice(i, 1);
    }
  }

  /** Solid wreckage: the ship is pushed out and loses the speed it hit with. */
  private collide(w: Wreck): void {
    const p = this.world.player;
    if (p.status !== 'active') return;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const reach = w.radius * 0.82 + p.def.radius;
    if (d >= reach) return;
    const nx = dx / d;
    const ny = dy / d;
    p.x = w.x + nx * reach;
    p.y = w.y + ny * reach;
    const into = p.vx * nx + p.vy * ny;
    if (into >= 0) return;
    p.vx -= nx * into * 1.5;
    p.vy -= ny * into * 1.5;
    w.vx += nx * into * 0.25;
    w.vy += ny * into * 0.25;
    w.spin = clamp(w.spin + (this.world.rng.chance(0.5) ? 0.5 : -0.5), -1.2, 1.2);
    if (this.bump > 0 || into > -60) return;
    this.bump = BUMP_GAP;
    this.bumps++;
    this.hurt(BUMP_DAMAGE, p.x - nx * p.def.radius, p.y - ny * p.def.radius);
  }

  private hurt(damage: number, x: number, y: number): void {
    const p = this.world.player;
    if (this.harm > 0) damageShip(this.world, p, damage * this.harm);
    else this.world.bus.emit('shipHit', { id: p.id, x, y, damage: 0 });
  }

  /** True once the mine is gone. */
  private updateMine(m: Mine, dt: number): boolean {
    const p = this.world.player;
    const dx = p.x - m.x;
    const dy = p.y - m.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    m.age += dt;
    if (m.seeks) {
      // Unhurried up close, but it gains speed the longer it chases, so nobody outruns it for long.
      const speed = clamp(d * 0.55, 150 + m.age * 40, 700);
      m.x += (dx / d) * speed * dt;
      m.y += (dy / d) * speed * dt;
    }
    if (m.fuse === null) {
      if (d < m.trigger) m.fuse = FUSE;
      const gone = !m.seeks && d > BEHIND + 900;
      if (gone) this.cleared++;
      return gone;
    }
    m.fuse -= dt;
    if (m.fuse > 0) return false;
    const { bus } = this.world;
    bus.emit('explosion', { x: m.x, y: m.y, radius: BLAST, color: 0xff6a2a, friendly: true });
    if (this.tripped === 0) bus.emit('killCam', { x: m.x, y: m.y, reason: 'story' });
    this.tripped++;
    if (d < BLAST * 1.3) {
      p.vx += (dx / d) * 420;
      p.vy += (dy / d) * 420;
      this.hurt(MINE_DAMAGE, p.x, p.y);
    }
    return true;
  }
}
