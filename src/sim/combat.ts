/**
 * Damage rules shared by every system that hurts something.
 *
 * - Hits push aliens back, spin them and briefly stop them firing, so every
 *   shot visibly lands (no damage numbers).
 * - Juggernaut shields block frontal hits; shield strength drops 10% for each
 *   10% of hull lost and is gone at 10% hull.
 * - Big aliens explode on death and the blast hurts nearby aliens only. A blast
 *   can kill more big aliens and chain; it always ends because an alien is
 *   marked dead before its own blast goes off.
 */
import { ALIENS } from '../config/aliens';
import { angleDiff, clamp, dist } from '../core/math';
import type { Alien, Ship } from './types';
import type { World } from './World';

export interface HitProps {
  damage: number;
  knockback: number;
  spin: number;
  stagger: number;
  /** Where the hit came from (for shield direction and push direction). */
  fromX: number;
  fromY: number;
  /** Explosions and beams that wrap around shields set this. */
  ignoresShield?: boolean;
}

/** Current shield strength 0..1 for shielded aliens. */
export function shieldStrength(a: Alien): number {
  if (!a.def.shield) return 0;
  const frac = a.hull / a.maxHull;
  if (frac <= 0.1) return 0;
  const lostTenths = Math.floor((1 - frac) * 10 + 1e-9);
  return clamp(1 - lostTenths * 0.1, 0, 1);
}

/** True when a hit from (fromX, fromY) lands on the alien's frontal shield. */
export function hitsShield(a: Alien, fromX: number, fromY: number): boolean {
  if (!a.def.shield || shieldStrength(a) <= 0) return false;
  const incoming = Math.atan2(fromY - a.y, fromX - a.x);
  return Math.abs(angleDiff(a.angle, incoming)) < a.def.shield.halfAngle;
}

export function damageAlien(world: World, a: Alien, hit: HitProps): void {
  if (!a.alive || a.phase !== 'active') return;

  let damage = hit.damage;
  let shielded = false;
  if (!hit.ignoresShield && hitsShield(a, hit.fromX, hit.fromY)) {
    const s = shieldStrength(a);
    const leak = a.def.shield?.leak ?? 1;
    damage *= leak + (1 - leak) * (1 - s);
    shielded = true;
  }

  a.hull -= damage;
  a.flash = 0.08;

  // Push away from the hit source, scaled down by mass.
  const d = Math.max(1, dist(hit.fromX, hit.fromY, a.x, a.y));
  const push = (shielded ? 0.4 : 1) * hit.knockback / a.def.mass;
  a.vx += ((a.x - hit.fromX) / d) * push;
  a.vy += ((a.y - hit.fromY) / d) * push;
  a.spin += (world.rng.chance(0.5) ? 1 : -1) * hit.spin / Math.sqrt(a.def.mass);
  a.stagger = Math.max(a.stagger, hit.stagger / Math.sqrt(a.def.mass));

  world.bus.emit('alienHit', { id: a.id, x: a.x, y: a.y, damage, shielded });
  if (a.hull <= 0) killAlien(world, a);
}

export function killAlien(world: World, a: Alien): void {
  if (!a.alive) return;
  a.alive = false;
  world.kills++;
  if (a.waveId === world.wave.number) world.wave.killed++;
  world.bus.emit('alienKilled', { id: a.id, type: a.def.id, x: a.x, y: a.y, radius: a.def.radius, color: a.def.color });

  if (a.def.splitsInto) {
    const child = ALIENS[a.def.splitsInto.id];
    for (let i = 0; i < a.def.splitsInto.count; i++) {
      const ang = (i / a.def.splitsInto.count) * Math.PI * 2 + world.rng.range(-0.3, 0.3);
      const c = world.spawnAlien(child, a.x + Math.cos(ang) * 14, a.y + Math.sin(ang) * 14, { waveId: null, warping: false, angle: ang });
      c.vx = Math.cos(ang) * 260;
      c.vy = Math.sin(ang) * 260;
      c.attackTimer = 0.8;
    }
  }

  if (a.def.deathBlast) {
    explode(world, a.x, a.y, a.def.deathBlast, a.maxHull * 0.22 + 20, a.def.color, true);
  }
}

/** Area blast. `friendly` blasts (alien death explosions) hurt aliens only. */
export function explode(world: World, x: number, y: number, radius: number, damage: number, color: number, friendly: boolean): void {
  world.bus.emit('explosion', { x, y, radius, color, friendly });
  for (const a of world.aliens) {
    if (!a.alive || a.phase !== 'active') continue;
    const d = dist(x, y, a.x, a.y);
    if (d > radius + a.def.radius) continue;
    const falloff = 1 - 0.5 * clamp(d / radius, 0, 1);
    damageAlien(world, a, {
      damage: damage * falloff, knockback: 220 * falloff, spin: 4, stagger: 0.4,
      fromX: x, fromY: y, ignoresShield: true,
    });
  }
  if (!friendly) {
    for (const s of world.ships) {
      if (s.alive && dist(x, y, s.x, s.y) < radius + s.def.radius) damageShip(world, s, damage * 0.5);
    }
  }
}

export function damageShip(world: World, s: Ship, damage: number): void {
  if (!s.alive) return;
  s.hull -= damage;
  s.flash = 0.1;
  world.bus.emit('shipHit', { x: s.x, y: s.y, damage });
  if (s.hull <= 0) {
    s.hull = 0;
    s.alive = false;
    world.bus.emit('shipDestroyed', { x: s.x, y: s.y });
    world.bus.emit('explosion', { x: s.x, y: s.y, radius: 160, color: s.def.color, friendly: true });
    if (s === world.player) world.outcome = 'lost';
  }
}
