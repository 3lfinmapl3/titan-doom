/**
 * Resolves projectile hits and alien contact attacks.
 *
 * Special projectiles:
 * - Arc bolts chain to nearby aliens; more jumps the closer to the Tempest they hit.
 * - Breaker rounds plough through small aliens and ricochet off big ones
 *   (up to 5 times), dealing % of max hull, then end with a blast.
 * - Ricochet power-up: a shot bounces once to the next alien.
 * - Napalm bursts on contact.
 */
import { dist, dist2 } from '../../core/math';
import { damageAlien, damageShip, explode, type HitProps } from '../combat';
import { nearestAlien } from '../queries';
import { specialHit } from '../specials';
import type { Alien, Projectile } from '../types';
import type { StepContext, System, World } from '../World';
import { onExpire } from './projectiles';
import { hookOn } from './wreckers';

/** Extra chain jumps for arc bolts that hit early (i.e. close to the Tempest). */
const ARC_CLOSE_BONUS = 3;
/** Alien shots passing this close to the player without hitting count as dodged. */
const NEAR_MISS = 70;

function hitProps(p: Projectile, damage = p.damage): HitProps {
  // "From" point is slightly behind the projectile along its travel, so the
  // shield check and push use the direction the shot came from.
  const sp = Math.max(1, Math.hypot(p.vx, p.vy));
  return {
    damage, knockback: p.knockback, spin: p.spin, stagger: p.stagger,
    fromX: p.x - (p.vx / sp) * 40, fromY: p.y - (p.vy / sp) * 40,
    ignoresShield: p.ignoresShield, shieldBreak: p.shieldBreak, burn: p.burn, emp: p.emp,
    sourceId: p.ownerId, heavy: p.kind === 'breaker' || p.kind === 'hellfire',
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
    damageAlien(world, next, {
      damage, knockback: p.knockback * 0.6, spin: p.spin, stagger: p.stagger, fromX: from.x, fromY: from.y,
      emp: p.emp, sourceId: p.ownerId,
    });
    from = next;
  }
  world.bus.emit('arc', { points });
}

/** Hammer's explosive rounds: a jolt of hit-stop, and bomblets around the hit for cluster shells. */
function burstShell(world: World, p: Projectile): void {
  if (p.ownerId === world.player.id) world.bus.emit('hitStop', { ms: 28 });
  for (let i = 0; i < p.scatter; i++) {
    const a = (i / p.scatter) * Math.PI * 2 + world.rng.range(-0.4, 0.4);
    const r = world.rng.range(50, 105);
    world.spawnProjectile({
      team: 'hero', ownerId: p.ownerId, kind: 'bomb', x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, vx: 0, vy: 0,
      life: 0.1 + i * 0.07, radius: 1, damage: p.damage * 0.5, pierceLeft: 0, homing: 0, targetId: null,
      splash: 85, chain: 0, chainRange: 0, knockback: 120, spin: 3, stagger: 0.2,
    });
  }
}

/** Sends a projectile toward the nearest alien it hasn't hit yet. Returns false if none. */
function bounce(world: World, p: Projectile, from: Alien): boolean {
  const next = nearestAlien(world.aliens, from.x, from.y, 700, p.hitIds);
  if (!next) return false;
  const speed = Math.max(600, Math.hypot(p.vx, p.vy));
  const a = Math.atan2(next.y - p.y, next.x - p.x);
  p.vx = Math.cos(a) * speed;
  p.vy = Math.sin(a) * speed;
  p.targetId = next.id;
  p.life = Math.max(p.life, 0.8);
  return true;
}

function breakerHit(world: World, p: Projectile, a: Alien): void {
  const pct = p.percent!;
  const share = a.def.boss ? pct.boss : a.def.big || a.def.mass >= 1.3 ? pct.big : pct.small;
  damageAlien(world, a, hitProps(p, a.maxHull * share));
  world.bus.emit('hitStop', { ms: 35 });
  const tough = a.def.boss || a.def.big || a.def.mass >= 1.3;
  if (!tough) return; // ploughs straight through small aliens
  if (p.bounces > 0 && bounce(world, p, a)) {
    p.bounces--;
    return;
  }
  // Last impact: finishing blast for an extra 2%.
  if (a.alive) damageAlien(world, a, { ...hitProps(p, a.maxHull * 0.02), knockback: 0 });
  explode(world, p.x, p.y, 150, 25, 0xff9a3c, true, p.ownerId);
  p.life = 0;
}

export class CollisionSystem implements System {
  update(world: World, _ctx: StepContext): void {
    for (const p of world.projectiles) {
      if (p.life <= 0) continue;
      if (p.team === 'alien') this.alienShot(world, p);
      else this.heroShot(world, p);
    }
    this.contacts(world);
  }

  private alienShot(world: World, p: Projectile): void {
    for (const s of world.ships) {
      if (s.status !== 'active') continue;
      const r = p.radius + s.def.radius * 0.8;
      const d2 = dist2(p.x, p.y, s.x, s.y);
      if (d2 < r * r) {
        if (p.hitIds.includes(s.id)) continue;
        damageShip(world, s, p.damage);
        if (p.kind === 'saw') {
          p.hitIds.push(s.id);
          continue;
        }
        p.life = 0;
        const owner = p.kind === 'hook' ? world.aliens.find((a) => a.id === p.ownerId && a.alive) : undefined;
        if (owner) hookOn(world, owner, s);
        return;
      }
      // Near miss on the player: tracked once per shot for the evasion score.
      if (s === world.player && d2 < (r + NEAR_MISS) ** 2 && !p.hitIds.includes(-1)) {
        p.hitIds.push(-1);
        world.director.current.nearMisses++;
        world.stats.dodges++;
      }
    }
  }

  private heroShot(world: World, p: Projectile): void {
    if (p.kind === 'bomb' || p.kind === 'stormOrb') return; // area weapons resolve elsewhere
    for (const a of world.aliens) {
      if (!a.alive || a.phase !== 'active' || p.hitIds.includes(a.id) || a.id === p.ownerId) continue;
      if (dist2(p.x, p.y, a.x, a.y) > (p.radius + a.def.radius) ** 2) continue;
      // Accuracy: a player gun shot counts once, on its first hit. Heavy shots aren't in shotsFired, so they don't count here.
      if (p.hitIds.length === 0 && p.ownerId === world.player.id && (p.kind === world.player.def.weapon.kind || p.kind === 'slug' || p.kind === 'shell')) world.stats.shotsHit++;
      p.hitIds.push(a.id);

      if (p.kind === 'breaker') {
        breakerHit(world, p, a);
        if (p.life <= 0) return;
        continue;
      }
      if (p.power > 0) {
        specialHit(world, p, a);
        if (p.pierceLeft-- > 0) continue;
        p.life = 0;
        return;
      }
      if (p.kind === 'napalm') {
        onExpire(world, p);
        return;
      }

      damageAlien(world, a, hitProps(p));
      if (p.kind === 'arc') chainLightning(world, p, a);
      if (p.splash > 0) explode(world, p.x, p.y, p.splash, p.damage * 0.6, p.kind === 'hellfire' || p.kind === 'shell' ? 0xff7a3c : 0xffd23c, true, p.ownerId);
      if (p.kind === 'shell') burstShell(world, p);

      if (p.pierceLeft > 0) {
        p.pierceLeft--;
        continue;
      }
      if (p.bounces > 0 && bounce(world, p, a)) {
        p.bounces--;
        return;
      }
      p.life = 0;
      return;
    }
  }

  /** Dashers, swarmers, stalkers and tanks hurt by touching any hero ship. */
  private contacts(world: World): void {
    for (const a of world.aliens) {
      if (!a.alive || a.phase !== 'active' || a.def.damage <= 0 || a.frozen > 0) continue;
      const dashing = a.actionState === 'dash';
      const b = a.def.behaviour;
      if (a.berserk > 0) continue; // berserk aliens fight their own kind (alienAI)
      const melee = b === 'swarmer' || b === 'stalker' || b === 'tank' || b === 'warlord' || dashing;
      if (!melee || (!dashing && a.attackTimer > 0)) continue;
      for (const s of world.ships) {
        if (s.status !== 'active') continue;
        const d = dist(a.x, a.y, s.x, s.y);
        if (d > a.def.radius + s.def.radius * 0.85) continue;
        damageShip(world, s, a.def.damage);
        a.attackTimer = a.def.attackCooldown;
        if (dashing) a.actionState = 'idle';
        // Bounce apart so contact damage isn't applied every frame.
        const nx = (a.x - s.x) / Math.max(1, d);
        const ny = (a.y - s.y) / Math.max(1, d);
        a.vx += (nx * 320) / a.def.mass;
        a.vy += (ny * 320) / a.def.mass;
        s.vx -= nx * 160;
        s.vy -= ny * 160;
        break;
      }
    }
  }
}
