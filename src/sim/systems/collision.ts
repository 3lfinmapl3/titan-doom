/**
 * Resolves projectile hits and alien contact attacks.
 */
import { dist, dist2 } from '../../core/math';
import { damageAlien, damageShip, explode } from '../combat';
import { nearestAlien } from '../queries';
import type { Alien, Projectile } from '../types';
import type { StepContext, System, World } from '../World';

/** Extra chain jumps for arc bolts that hit early (i.e. close to the Tempest). */
const ARC_CLOSE_BONUS = 3;

function hitProps(p: Projectile, damage = p.damage) {
  // "From" point is slightly behind the projectile along its travel, so the
  // shield check and push use the direction the shot came from.
  const sp = Math.max(1, Math.hypot(p.vx, p.vy));
  return {
    damage, knockback: p.knockback, spin: p.spin, stagger: p.stagger,
    fromX: p.x - (p.vx / sp) * 40, fromY: p.y - (p.vy / sp) * 40,
  };
}

function chainLightning(world: World, p: Projectile, first: Alien): void {
  const closeness = Math.max(0, p.life / p.maxLife);
  const jumps = p.chain + Math.round(closeness * ARC_CLOSE_BONUS);
  const points = [{ x: p.x, y: p.y }, { x: first.x, y: first.y }];
  const hit = [first.id];
  let from: Alien = first;
  let damage = p.damage;
  for (let i = 0; i < jumps; i++) {
    const next = nearestAlien(world.aliens, from.x, from.y, p.chainRange, hit);
    if (!next) break;
    damage *= 0.85;
    hit.push(next.id);
    points.push({ x: next.x, y: next.y });
    damageAlien(world, next, { damage, knockback: p.knockback * 0.6, spin: p.spin, stagger: p.stagger, fromX: from.x, fromY: from.y });
    from = next;
  }
  world.bus.emit('arc', { points });
}

export class CollisionSystem implements System {
  update(world: World, _ctx: StepContext): void {
    const player = world.player;

    for (const p of world.projectiles) {
      if (p.life <= 0) continue;

      if (p.team === 'alien') {
        if (player.alive && dist2(p.x, p.y, player.x, player.y) < (p.radius + player.def.radius * 0.8) ** 2) {
          damageShip(world, player, p.damage);
          p.life = 0;
        }
        continue;
      }

      for (const a of world.aliens) {
        if (!a.alive || a.phase !== 'active' || p.hitIds.includes(a.id)) continue;
        if (dist2(p.x, p.y, a.x, a.y) > (p.radius + a.def.radius) ** 2) continue;

        p.hitIds.push(a.id);
        damageAlien(world, a, hitProps(p));
        if (p.kind === 'arc') chainLightning(world, p, a);
        if (p.splash > 0) explode(world, p.x, p.y, p.splash, p.damage * 0.6, 0xffd23c, true);

        if (p.pierceLeft > 0) p.pierceLeft--;
        else {
          p.life = 0;
          break;
        }
      }
    }

    // Contact attacks: dashers, swarmers, stalkers and tanks hurt by touching.
    if (!player.alive) return;
    for (const a of world.aliens) {
      if (!a.alive || a.phase !== 'active' || a.def.damage <= 0) continue;
      const reach = a.def.radius + player.def.radius * 0.85;
      const d = dist(a.x, a.y, player.x, player.y);
      if (d > reach) continue;
      const dashing = a.actionState === 'dash';
      const melee = a.def.behaviour === 'swarmer' || a.def.behaviour === 'stalker' || a.def.behaviour === 'tank' || dashing;
      if (!melee || (!dashing && a.attackTimer > 0)) continue;

      damageShip(world, player, a.def.damage);
      a.attackTimer = a.def.attackCooldown;
      if (dashing) a.actionState = 'idle';
      // Bounce apart so contact damage isn't applied every frame.
      const nx = (a.x - player.x) / Math.max(1, d);
      const ny = (a.y - player.y) / Math.max(1, d);
      a.vx += nx * 320 / a.def.mass;
      a.vy += ny * 320 / a.def.mass;
      player.vx -= nx * 160;
      player.vy -= ny * 160;
    }
  }
}
