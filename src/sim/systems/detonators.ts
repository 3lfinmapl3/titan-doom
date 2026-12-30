/**
 * Aiming at the things that go BOOM. While the guns rest, the nearest pod or mine
 * the player could blow up without being caught in it is marked; the first shot
 * after a tap flies straight at it. Every other shot goes for the enemies.
 *
 * It is an ordinary bullet: whoever flies into its way stops it.
 */
import { FUEL } from '../../config/hazards';
import type { Device } from '../hazards/HazardField';
import { aliensWithin } from '../queries';
import type { Ship } from '../types';
import type { World } from '../World';

/** The player stays out of the blast by this much. */
const CLEAR = 45;
/** Nothing is marked while there is nobody to blow up, units. */
const ENEMIES_WITHIN = 1500;
/** Pods with somebody beside them count as this much nearer. */
const CROWDED = 260;
const SHOT = { speed: 1300, radius: 9, damage: 16 } as const;
/** A short tap still counts while the gun is between two shots, seconds. */
const PATIENCE = 0.5;

/** The best thing to set off from here, or null. */
export function pickDetonator(world: World, s: Ship): Device | null {
  const { range } = s.def.weapon;
  if (aliensWithin(world.aliens, s.x, s.y, ENEMIES_WITHIN).length === 0) return null;
  let best: Device | null = null;
  let least = Infinity;
  for (const d of world.hazards.devices) {
    if ((d.kind !== 'fuel' && d.kind !== 'mine') || d.seeks || d.fuse !== null) continue;
    const away = Math.hypot(d.x - s.x, d.y - s.y);
    if (away > range || away < FUEL.blast + s.def.radius + CLEAR) continue;
    const cost = away - (aliensWithin(world.aliens, d.x, d.y, FUEL.blast).length > 0 ? CROWDED : 0);
    if (cost < least) [best, least] = [d, cost];
  }
  return best;
}

export class DetonatorAim {
  private held = false;
  private pending: { target: Device; left: number } | null = null;

  /** Once per step, before the guns look for an enemy. True: a new tap, so they should look afresh. */
  update(world: World, s: Ship, dt: number): boolean {
    const tapped = s.firing && !this.held;
    this.held = s.firing;
    if (tapped && world.detonator) this.pending = { target: world.detonator, left: PATIENCE };
    world.detonator = s.firing || this.pending || s.jam > 0 ? null : pickDetonator(world, s);
    if (this.pending) this.fire(world, s, dt);
    return tapped;
  }

  /** The gun is busy, or the guns are down: nothing is waiting any more. */
  reset(world: World): void {
    this.held = false;
    this.pending = null;
    world.detonator = null;
  }

  private fire(world: World, s: Ship, dt: number): void {
    const { target, left } = this.pending!;
    this.pending = left > dt && world.hazards.devices.includes(target) ? { target, left: left - dt } : null;
    if (!this.pending || s.fireTimer > dt || s.jam > 0) return;
    this.pending = null;
    const { weapon, radius, color } = s.def;
    const away = Math.hypot(target.x - s.x, target.y - s.y);
    const t = away / SHOT.speed;
    const a = Math.atan2(target.y + target.vy * t - s.y, target.x + target.vx * t - s.x);
    s.aim = a;
    s.fireTimer = weapon.cooldown + dt;
    world.spawnProjectile({
      team: 'hero', ownerId: s.id, kind: 'pulse', x: s.x + Math.cos(a) * radius * 0.7, y: s.y + Math.sin(a) * radius * 0.7,
      vx: Math.cos(a) * SHOT.speed, vy: Math.sin(a) * SHOT.speed, life: (weapon.range * 1.2) / SHOT.speed, radius: SHOT.radius, damage: SHOT.damage, tint: color,
      pierceLeft: 0, homing: 0, targetId: null, splash: 0, chain: 0, chainRange: 0, knockback: 60, spin: 1, stagger: 0,
    });
    world.stats.shotsFired++;
    world.bus.emit('shotFired', { team: 'hero', kind: 'pulse', x: s.x, y: s.y, angle: a, shipId: s.id });
  }
}
