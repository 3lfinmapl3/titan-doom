/** Steering and shooting shared by the routines of every alien (alienAI.ts, wreckerAI.ts). */
import { angleDiff, approach } from '../../core/math';
import type { Alien, Projectile, ProjectileKind, Ship } from '../types';
import type { World } from '../World';

export interface AIContext {
  world: World;
  dt: number;
  target: Ship;
  /** Distance to target. */
  d: number;
  /** Angle from alien to target. */
  toTarget: number;
}

export type Routine = (a: Alien, c: AIContext) => void;

const STEER = 2.6;

/** Share of the full lead a perfect shot would need: nobody shoots perfectly. */
const LEAD = 0.8;

export function steer(a: Alien, angle: number, speed: number, dt: number, rate = STEER): void {
  a.vx = approach(a.vx, Math.cos(angle) * speed, rate, dt);
  a.vy = approach(a.vy, Math.sin(angle) * speed, rate, dt);
}

/** Approach to `keep` distance, strafe sideways once there. */
export function holdRange(a: Alien, c: AIContext, keep: number, speed: number): void {
  if (c.d > keep + 60) steer(a, c.toTarget, speed, c.dt);
  else if (c.d < keep - 80) steer(a, c.toTarget + Math.PI, speed * 0.8, c.dt);
  else steer(a, c.toTarget + (Math.PI / 2) * (a.id % 2 === 0 ? 1 : -1), speed * 0.45, c.dt);
}

/** How far off its line a shot must go to meet a target that keeps flying as it does. Clever enemies aim there. */
function ahead(c: AIContext, a: Alien, speed: number): number {
  const { target, d, toTarget, world } = c;
  const t = Math.min(1.1, d / Math.max(1, speed));
  const to = Math.atan2(target.y + target.vy * t - a.y, target.x + target.vx * t - a.x);
  return angleDiff(toTarget, to) * world.director.cunning * LEAD;
}

export function fire(c: AIContext, a: Alien, line: number, kind: ProjectileKind, damage: number, speed: number, radius: number, life = 2.6): Projectile {
  const angle = line + ahead(c, a, speed);
  const shot = c.world.spawnProjectile({
    team: 'alien', kind, ownerId: a.id,
    x: a.x + Math.cos(angle) * a.def.radius, y: a.y + Math.sin(angle) * a.def.radius,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    life, radius, damage, pierceLeft: 0, homing: 0, targetId: null,
    splash: 0, chain: 0, chainRange: 0, knockback: 0, spin: 0, stagger: 0,
  });
  c.world.bus.emit('shotFired', { team: 'alien', kind, x: a.x, y: a.y, angle, shipId: null });
  return shot;
}

export const canAttack = (a: Alien): boolean => a.attackTimer <= 0 && a.stagger <= 0;
export const cooldown = (a: Alien, c: AIContext): number => a.def.attackCooldown * c.world.director.cooldownMultiplier;
