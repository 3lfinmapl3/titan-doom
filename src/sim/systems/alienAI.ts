/**
 * Alien behaviour.
 *
 * Each `behaviour` in config/aliens.ts maps to one routine below. Routines set
 * a desired velocity and may attack; MotionSystem then integrates movement, so
 * knockback from hits blends naturally with steering.
 *
 * Milestone 1 scope: every alien hunts the player. Tactics, fleeing, regrouping
 * and companion targeting come back in Milestone 2.
 */
import type { AlienBehaviour } from '../../config/aliens';
import { ALIEN_LEASH, WARP_IN_SECONDS } from '../../config/arena';
import { approach, dist, turnToward } from '../../core/math';
import type { Alien, Ship } from '../types';
import type { StepContext, System, World } from '../World';

interface AIContext {
  world: World;
  dt: number;
  target: Ship;
  /** Distance to target. */
  d: number;
  /** Angle from alien to target. */
  toTarget: number;
}

type Routine = (a: Alien, c: AIContext) => void;

/** How quickly aliens steer toward their desired velocity. */
const STEER = 2.6;
/** Non-chasers beyond this distance from their target hurry back into the fight. */
const CATCH_UP_DISTANCE = 1150;

function steer(a: Alien, angle: number, speed: number, dt: number, rate = STEER): void {
  a.vx = approach(a.vx, Math.cos(angle) * speed, rate, dt);
  a.vy = approach(a.vy, Math.sin(angle) * speed, rate, dt);
}

/** Approach to `keep` distance, strafe sideways once there. */
function holdRange(a: Alien, c: AIContext, keep: number, speed: number): void {
  if (c.d > keep + 60) steer(a, c.toTarget, speed, c.dt);
  else if (c.d < keep - 80) steer(a, c.toTarget + Math.PI, speed * 0.8, c.dt);
  else steer(a, c.toTarget + Math.PI / 2 * (a.id % 2 === 0 ? 1 : -1), speed * 0.45, c.dt);
}

function fire(c: AIContext, a: Alien, angle: number, kind: 'spore' | 'laser', damage: number, speed: number, radius: number): void {
  c.world.spawnProjectile({
    team: 'alien', kind,
    x: a.x + Math.cos(angle) * a.def.radius, y: a.y + Math.sin(angle) * a.def.radius,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    life: 2.6, radius, damage, pierceLeft: 0, homing: 0, targetId: null,
    splash: 0, chain: 0, chainRange: 0, knockback: 0, spin: 0, stagger: 0,
  });
  c.world.bus.emit('shotFired', { team: 'alien', kind, x: a.x, y: a.y, angle });
}

const canAttack = (a: Alien): boolean => a.attackTimer <= 0 && a.stagger <= 0;

const ROUTINES: Record<AlienBehaviour, Routine> = {
  // Stinger: closes in, flashes (windup), then dashes through the target.
  dasher: (a, c) => {
    if (a.actionState === 'windup') {
      steer(a, c.toTarget, 0, c.dt, 8);
      a.actionTimer -= c.dt;
      if (a.actionTimer <= 0) {
        a.actionState = 'dash';
        a.actionTimer = 0.45;
        a.vx = Math.cos(a.angle) * a.def.speed * 4;
        a.vy = Math.sin(a.angle) * a.def.speed * 4;
      }
      return;
    }
    if (a.actionState === 'dash') {
      a.actionTimer -= c.dt;
      if (a.actionTimer <= 0) {
        a.actionState = 'idle';
        a.attackTimer = a.def.attackCooldown;
      }
      return;
    }
    steer(a, c.toTarget, a.def.speed, c.dt);
    if (c.d < 330 && canAttack(a)) {
      a.actionState = 'windup';
      a.actionTimer = 0.4;
    }
  },

  // Lancer drone: keeps its distance, telegraphs, then fires a fast laser bolt.
  sniper: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 500, a.def.speed);
    if (a.actionState === 'windup') {
      a.actionTimer -= c.dt;
      if (a.actionTimer <= 0) {
        a.actionState = 'idle';
        fire(c, a, a.angle, 'laser', a.def.damage, a.def.projectileSpeed ?? 900, 9);
        a.attackTimer = a.def.attackCooldown;
      }
    } else if (canAttack(a) && c.d < (a.def.keepDistance ?? 500) + 260) {
      a.actionState = 'windup';
      a.actionTimer = 0.8;
    }
  },

  // Splitter: mid-range gunner, fires a fan of three spores.
  gunner: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 380, a.def.speed);
    if (canAttack(a) && c.d < (a.def.keepDistance ?? 380) + 300) {
      for (const off of [-0.22, 0, 0.22]) fire(c, a, c.toTarget + off, 'spore', a.def.damage, a.def.projectileSpeed ?? 520, 10);
      a.attackTimer = a.def.attackCooldown;
    }
  },

  // Spawnling: pure chaser, hurts on contact (see CollisionSystem).
  swarmer: (a, c) => {
    const wobble = Math.sin(c.world.time * 6 + a.id) * 0.5;
    steer(a, c.toTarget + wobble, a.def.speed, c.dt, 4);
  },

  // Juggernaut: slow, turns slowly to keep its shield facing the target, slams on contact.
  tank: (a, c) => {
    steer(a, a.angle, a.def.speed, c.dt, 1.5);
  },

  // Cloaker: invisible until close, then rushes.
  stalker: (a, c) => {
    const reveal = c.d < 420 || a.flash > 0 ? 1 : 0.08;
    a.visibility = approach(a.visibility, reveal, 5, c.dt);
    steer(a, c.toTarget, a.def.speed * (a.visibility > 0.5 ? 1.25 : 1), c.dt);
  },

  // Medic: hangs back near its allies and heals everything around it.
  healer: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 560, a.def.speed);
    const heal = a.def.heal;
    if (!heal) return;
    a.actionTimer -= c.dt;
    const pulse = a.actionTimer <= 0;
    if (pulse) a.actionTimer = 0.6;
    for (const o of c.world.aliens) {
      if (o === a || !o.alive || o.phase !== 'active' || o.hull >= o.maxHull) continue;
      if (dist(a.x, a.y, o.x, o.y) > heal.radius) continue;
      o.hull = Math.min(o.maxHull, o.hull + heal.perSecond * c.dt);
      if (pulse) c.world.bus.emit('heal', { fromX: a.x, fromY: a.y, toX: o.x, toY: o.y });
    }
  },

  // Titan: holds range, alternates aimed volleys with radial bursts.
  boss: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 520, a.def.speed);
    if (!canAttack(a)) return;
    const speed = a.def.projectileSpeed ?? 560;
    if (a.actionState === 'idle') {
      for (const off of [-0.3, -0.1, 0.1, 0.3]) fire(c, a, c.toTarget + off, 'spore', a.def.damage, speed, 14);
      a.actionState = 'windup';
    } else {
      for (let i = 0; i < 14; i++) fire(c, a, (i / 14) * Math.PI * 2 + c.world.time, 'spore', a.def.damage * 0.6, speed * 0.7, 12);
      a.actionState = 'idle';
    }
    a.attackTimer = a.def.attackCooldown;
  },
};

/** Turn rate (rad/s) per behaviour; tanks turn slowly so you can flank them. */
const TURN_RATE: Partial<Record<AlienBehaviour, number>> = { tank: 0.9, boss: 1.2, dasher: 6, swarmer: 8 };

export class AlienAISystem implements System {
  update(world: World, { dt }: StepContext): void {
    const target = world.player;
    for (const a of world.aliens) {
      if (!a.alive) continue;

      if (a.phase === 'warping') {
        a.warpTimer -= dt / WARP_IN_SECONDS;
        if (a.warpTimer <= 0) a.phase = 'active';
        continue;
      }

      if (a.flash > 0) a.flash -= dt;
      if (a.stagger > 0) a.stagger -= dt;
      else if (a.attackTimer > 0) a.attackTimer -= dt;

      const d = dist(a.x, a.y, target.x, target.y);
      const toTarget = Math.atan2(target.y - a.y, target.x - a.x);

      // Face the target unless mid-dash; staggered aliens can't re-aim.
      if (a.actionState !== 'dash' && a.stagger <= 0) {
        a.angle = turnToward(a.angle, toTarget, (TURN_RATE[a.def.behaviour] ?? 3) * dt);
      }

      ROUTINES[a.def.behaviour](a, { world, dt, target, d, toTarget });

      // Catch-up: fast fragile mobs chase a fleeing player hard; everything
      // else closes in once it falls far behind, so a wave never stalls.
      const catchUp = a.def.chaser ? (d > 700 ? 1.7 : 0) : d > CATCH_UP_DISTANCE ? 2.2 : 0;
      if (catchUp > 0) steer(a, toTarget, a.def.speed * catchUp, dt, 1.5);

      // Leash: nothing drifts off into deep space.
      if (Math.hypot(a.x, a.y) > ALIEN_LEASH) steer(a, Math.atan2(-a.y, -a.x), a.def.speed, dt, 4);
    }
  }
}
