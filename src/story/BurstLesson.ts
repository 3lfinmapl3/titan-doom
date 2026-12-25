/**
 * The burst-fire lesson: a tight pack too tough for the cannons, hovering in
 * front of the ship while time is slowed. Only the charged salvo breaks it, and
 * the salvo always clears all of it.
 */
import type { AlienDef } from '../config/aliens';
import { killAlien } from '../sim/combat';
import type { Alien } from '../sim/types';
import type { World } from '../sim/World';
import { TRAINER } from './squadrons';
import { until, wait, type Script } from './script';

const HULL = 420;
const SIZE = 7;
export const BURST_SLOWMO = 0.22;
const AHEAD = 1300;
/** The pack hovers this far from the ship, wherever it flies. */
const NEAR = 270;
const FAR = 310;
const RING = 72;

export class BurstLesson {
  private readonly pack: Alien[] = [];
  private readonly def: AlienDef = { ...TRAINER, hull: HULL, speed: 260 };
  /** Centre of the hovering pack; null while it moves freely. */
  private hover: { x: number; y: number } | null = null;
  private clock = 0;

  constructor(private readonly world: World) {}

  /** A tight bunch around a point. */
  gather(ahead: (distance: number, spread: number) => { x: number; y: number }): void {
    const { player: p } = this.world;
    const at = ahead(AHEAD, 0);
    const angle = Math.atan2(p.y - at.y, p.x - at.x);
    for (let i = 0; i < SIZE; i++) {
      const ring = i === 0 ? 0 : RING;
      const a = (i / (SIZE - 1)) * Math.PI * 2;
      this.pack.push(this.world.spawnAlien(this.def, at.x + Math.cos(a) * ring, at.y + Math.sin(a) * ring, { waveId: null, warping: false, angle }));
    }
  }

  get close(): boolean {
    const { player: p } = this.world;
    const c = this.centre();
    return Math.hypot(c.x - p.x, c.y - p.y) < FAR + 40;
  }

  hold(): void {
    this.hover = this.centre();
  }

  /** After the salvo: whatever the missiles miss goes up with the rest. */
  *breakUp(): Script {
    const { world, pack } = this;
    this.hover = null;
    this.def.speed = 45;
    for (const a of pack) a.hull = Math.min(a.hull, 12);
    yield wait(0.35);
    world.bus.emit('killCam', { ...this.centre(), reason: 'story' });
    yield until(() => pack.every((a) => !a.alive), 2.2);
    for (const a of pack) {
      if (!a.alive) continue;
      world.bus.emit('explosion', { x: a.x, y: a.y, radius: 120, color: a.def.color, friendly: true });
      killAlien(world, a, world.player.id);
      yield wait(0.12);
    }
  }

  step(dt: number): void {
    this.clock += dt;
    // The pack holds its fire.
    for (const a of this.pack) a.attackTimer = 9;
    if (this.hover) this.keepUp(this.hover, dt);
  }

  /** Keeps the pack bunched up in sight: never on top of the ship, never out of reach. */
  private keepUp(c: { x: number; y: number }, dt: number): void {
    const p = this.world.player;
    const dx = c.x - p.x;
    const dy = c.y - p.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const want = d < NEAR ? NEAR : Math.max(Math.min(d, FAR), d - 1400 * dt);
    c.x = p.x + (dx / d) * want;
    c.y = p.y + (dy / d) * want;
    this.pack.forEach((a, i) => {
      const ring = i === 0 ? 0 : RING + Math.sin(this.clock * 6 + i * 2) * 8;
      const at = (i / (SIZE - 1)) * Math.PI * 2 + this.clock * 0.5;
      a.x = c.x + Math.cos(at) * ring;
      a.y = c.y + Math.sin(at) * ring;
      a.vx = a.vy = 0;
    });
  }

  private centre(): { x: number; y: number } {
    const n = Math.max(1, this.pack.length);
    return { x: this.pack.reduce((s, a) => s + a.x, 0) / n, y: this.pack.reduce((s, a) => s + a.y, 0) / n };
  }
}
