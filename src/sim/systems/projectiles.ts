/**
 * Moves projectiles, steers homing shots, runs storm-orb zaps and resolves
 * "on expire" effects (napalm pools, carpet bombs, storm-orb detonation).
 */
import { SAW } from '../../config/wreckers';
import { approach, turnToward } from '../../core/math';
import { damageAlien, explode } from '../combat';
import { findAlien, nearestAlien } from '../queries';
import type { Projectile } from '../types';
import type { StepContext, System, World } from '../World';

const ZAP_INTERVAL = 0.25;
const ZAP_TARGETS = 3;

export class ProjectileSystem implements System {
  update(world: World, { dt }: StepContext): void {
    for (const p of world.projectiles) {
      if (p.life <= 0) continue;
      p.life -= dt;

      if (p.homing > 0 && p.team === 'hero') this.home(world, p, dt);

      if (p.kind === 'flame') {
        // Flames slow down and billow out as they burn.
        const drag = Math.exp(-2.2 * dt);
        p.vx *= drag;
        p.vy *= drag;
        p.radius += 36 * dt;
      }
      if (p.kind === 'stormOrb') this.zap(world, p, dt);
      if (p.kind === 'saw') this.comeBack(world, p, dt);

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life <= 0) onExpire(world, p);
    }
  }

  private home(world: World, p: Projectile, dt: number): void {
    let t = findAlien(world.aliens, p.targetId);
    if (!t) {
      t = nearestAlien(world.aliens, p.x, p.y, 520, p.hitIds);
      p.targetId = t?.id ?? null;
    }
    if (!t) return;
    const speed = Math.hypot(p.vx, p.vy);
    const heading = turnToward(Math.atan2(p.vy, p.vx), Math.atan2(t.y - p.y, t.x - p.x), p.homing * dt);
    p.vx = Math.cos(heading) * speed;
    p.vy = Math.sin(heading) * speed;
  }

  /** A Ripper's saw flies out, turns, and is caught again. Without anyone to catch it, it just flies on. */
  private comeBack(world: World, p: Projectile, dt: number): void {
    if (p.maxLife - p.life < SAW.out) return;
    const owner = world.aliens.find((a) => a.id === p.ownerId && a.alive);
    if (!owner) return;
    if (p.bounces > 0) {
      p.bounces = 0;
      // The way back cuts just as well.
      p.hitIds.length = 0;
    }
    const d = Math.max(1, Math.hypot(owner.x - p.x, owner.y - p.y));
    p.vx = approach(p.vx, ((owner.x - p.x) / d) * SAW.back, 3.4, dt);
    p.vy = approach(p.vy, ((owner.y - p.y) / d) * SAW.back, 3.4, dt);
    if (d < owner.def.radius + p.radius) p.life = 0;
  }

  private zap(world: World, p: Projectile, dt: number): void {
    p.zapTimer -= dt;
    if (p.zapTimer > 0) return;
    p.zapTimer = ZAP_INTERVAL;
    const hit: number[] = [];
    for (let i = 0; i < ZAP_TARGETS; i++) {
      const t = nearestAlien(world.aliens, p.x, p.y, p.chainRange, hit);
      if (!t) break;
      hit.push(t.id);
      damageAlien(world, t, {
        damage: p.damage, knockback: 60, spin: 4, stagger: 0.3, fromX: p.x, fromY: p.y,
        emp: p.emp, sourceId: p.ownerId,
      });
      world.bus.emit('arc', { points: [{ x: p.x, y: p.y }, { x: t.x, y: t.y }] });
    }
  }
}

/** Effects for projectiles that end in a blast. Also used when they hit something. */
export function onExpire(world: World, p: Projectile): void {
  switch (p.kind) {
    case 'napalm':
      explode(world, p.x, p.y, p.splash * 0.6, p.damage, 0x7dff4a, true, p.ownerId);
      world.pools.push({ id: world.newId(), x: p.x, y: p.y, radius: p.splash, dps: p.damage, life: 5, maxLife: 5 });
      world.bus.emit('hitStop', { ms: 40 });
      break;
    case 'bomb':
      explode(world, p.x, p.y, p.splash, p.damage, 0xffd23c, true, p.ownerId);
      break;
    case 'stormOrb':
      explode(world, p.x, p.y, p.splash, 70, 0xc89bff, true, p.ownerId);
      world.bus.emit('hitStop', { ms: 60 });
      break;
    default:
      break;
  }
  p.life = 0;
}
