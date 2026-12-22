/**
 * Alien behaviour.
 *
 * Each `behaviour` in config/aliens.ts maps to one routine below. Routines set
 * a desired velocity and may attack; MotionSystem then integrates movement, so
 * knockback from hits blends naturally with steering.
 *
 * Shared rules:
 * - Targeting: up to 4 "hunters" always chase the player; the rest attack the
 *   nearest hero ship (companions included).
 * - Fleeing: badly hurt aliens that can flee run back to their friends (a boss
 *   or a same-tier group), then return together.
 * - Catch-up: fast fragile mobs chase a runaway player; slow ones hurry back if
 *   left far behind, so nobody can win by running.
 * - The Threat Director's pressure scales how often aliens attack.
 */
import { ALIENS, type AlienBehaviour } from '../../config/aliens';
import { ALIEN_LEASH, WARP_IN_SECONDS } from '../../config/arena';
import { approach, dist, turnToward } from '../../core/math';
import { blastHeroes, explode, killAlien } from '../combat';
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

const STEER = 2.6;
const CATCH_UP_DISTANCE = 1150;
const MAX_HUNTERS = 4;
const FLEE_HULL = 0.35;
const FLEE_CHANCE = 0.4;

function steer(a: Alien, angle: number, speed: number, dt: number, rate = STEER): void {
  a.vx = approach(a.vx, Math.cos(angle) * speed, rate, dt);
  a.vy = approach(a.vy, Math.sin(angle) * speed, rate, dt);
}

/** Approach to `keep` distance, strafe sideways once there. */
function holdRange(a: Alien, c: AIContext, keep: number, speed: number): void {
  if (c.d > keep + 60) steer(a, c.toTarget, speed, c.dt);
  else if (c.d < keep - 80) steer(a, c.toTarget + Math.PI, speed * 0.8, c.dt);
  else steer(a, c.toTarget + (Math.PI / 2) * (a.id % 2 === 0 ? 1 : -1), speed * 0.45, c.dt);
}

function fire(c: AIContext, a: Alien, angle: number, kind: 'spore' | 'laser', damage: number, speed: number, radius: number): void {
  c.world.spawnProjectile({
    team: 'alien', kind,
    x: a.x + Math.cos(angle) * a.def.radius, y: a.y + Math.sin(angle) * a.def.radius,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    life: 2.6, radius, damage, pierceLeft: 0, homing: 0, targetId: null,
    splash: 0, chain: 0, chainRange: 0, knockback: 0, spin: 0, stagger: 0,
  });
  c.world.bus.emit('shotFired', { team: 'alien', kind, x: a.x, y: a.y, angle, shipId: null });
}

const canAttack = (a: Alien): boolean => a.attackTimer <= 0 && a.stagger <= 0;
const cooldown = (a: Alien, c: AIContext): number => a.def.attackCooldown * c.world.director.cooldownMultiplier;

/** Heals allies within `radius`. Burning (scorched) aliens can't be healed; EMP stops the beams. */
function healAround(a: Alien, c: AIContext, perSecond: number, radius: number): void {
  if (a.emp > 0) return;
  a.actionTimer -= c.dt;
  const pulse = a.actionTimer <= 0;
  if (pulse) a.actionTimer = 0.6;
  for (const o of c.world.aliens) {
    if (o === a || !o.alive || o.phase !== 'active' || o.hull >= o.maxHull || o.burn > 0) continue;
    if (dist(a.x, a.y, o.x, o.y) > radius) continue;
    o.hull = Math.min(o.maxHull, o.hull + perSecond * c.dt);
    if (pulse) c.world.bus.emit('heal', { fromX: a.x, fromY: a.y, toX: o.x, toY: o.y });
  }
}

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
        a.attackTimer = cooldown(a, c);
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
    holdRange(a, c, a.def.keepDistance ?? 440, a.def.speed);
    if (a.actionState === 'windup') {
      a.actionTimer -= c.dt;
      if (a.actionTimer <= 0) {
        a.actionState = 'idle';
        fire(c, a, a.angle, 'laser', a.def.damage, a.def.projectileSpeed ?? 900, 9);
        a.attackTimer = cooldown(a, c);
      }
    } else if (canAttack(a) && c.d < (a.def.keepDistance ?? 440) + 280) {
      a.actionState = 'windup';
      a.actionTimer = 0.8;
    }
  },

  // Splitter: mid-range gunner, fires a fan of three spores.
  gunner: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 330, a.def.speed);
    if (canAttack(a) && c.d < (a.def.keepDistance ?? 330) + 300) {
      for (const off of [-0.22, 0, 0.22]) fire(c, a, c.toTarget + off, 'spore', a.def.damage, a.def.projectileSpeed ?? 520, 10);
      a.attackTimer = cooldown(a, c);
    }
  },

  // Spawnling: pure chaser, hurts on contact (see CollisionSystem).
  swarmer: (a, c) => {
    const wobble = Math.sin(c.world.time * 6 + a.id) * 0.5;
    steer(a, c.toTarget + wobble, a.def.speed, c.dt, 4);
  },

  // Juggernaut: slow, turns slowly to keep its shield facing the target, slams on contact.
  tank: (a, c) => steer(a, a.angle, a.def.speed, c.dt, 1.5),

  // Cloaker: invisible until close, then rushes.
  stalker: (a, c) => {
    const reveal = c.d < 420 || a.flash > 0 || a.burn > 0 ? 1 : 0.08;
    a.visibility = approach(a.visibility, reveal, 5, c.dt);
    steer(a, c.toTarget, a.def.speed * (a.visibility > 0.5 ? 1.25 : 1), c.dt);
  },

  // Medic: hangs back near its allies and heals everything around it.
  healer: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 560, a.def.speed);
    if (a.def.heal) healAround(a, c, a.def.heal.perSecond, a.def.heal.radius);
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
    a.attackTimer = cooldown(a, c);
  },

  // Stinger Mothership: keeps range, sprays spores and launches Stingers every few seconds.
  mothership: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 520, a.def.speed);
    a.actionTimer -= c.dt;
    const nearby = c.world.aliens.filter((o) => o.alive && o.def.id === 'stinger' && !o.def.boss).length;
    if (a.actionTimer <= 0 && nearby < 10) {
      a.actionTimer = 7 - (a.def.boss?.tier ?? 0);
      for (let i = 0; i < 3 + (a.def.boss?.tier ?? 0); i++) {
        const ang = a.angle + (i - 1) * 0.6;
        const s = c.world.spawnAlien(ALIENS.stinger, a.x + Math.cos(ang) * a.def.radius, a.y + Math.sin(ang) * a.def.radius, { waveId: null, warping: false, angle: ang });
        s.vx = Math.cos(ang) * 400;
        s.vy = Math.sin(ang) * 400;
      }
      c.world.bus.emit('comm', { text: 'MOTHERSHIP LAUNCHING STINGERS', priority: 'alert' });
    }
    if (canAttack(a)) {
      for (const off of [-0.25, 0, 0.25]) fire(c, a, c.toTarget + off, 'spore', a.def.damage, a.def.projectileSpeed ?? 560, 13);
      a.attackTimer = cooldown(a, c);
    }
  },

  // Mother Medic: never attacks, stays far from heroes and heals everything around it.
  mender: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 680, a.def.speed);
    if (a.def.heal) healAround(a, c, a.def.heal.perSecond, a.def.heal.radius);
  },

  // Juggernaut Alpha: tank with a ground-shaking shockwave when heroes get close.
  warlord: (a, c) => {
    steer(a, a.angle, a.def.speed, c.dt, 1.5);
    if (a.actionState === 'windup') {
      a.actionTimer -= c.dt;
      if (a.actionTimer <= 0) {
        a.actionState = 'idle';
        blastHeroes(c.world, a.x, a.y, 300, a.def.damage, a.def.color);
        a.attackTimer = cooldown(a, c);
      }
    } else if (canAttack(a) && c.d < 320) {
      a.actionState = 'windup';
      a.actionTimer = 0.8;
    }
  },
};

/** Turn rate (rad/s) per behaviour; tanks turn slowly so you can flank them. */
const TURN_RATE: Partial<Record<AlienBehaviour, number>> = { tank: 0.9, warlord: 0.8, boss: 1.2, dasher: 6, swarmer: 8 };

export class AlienAISystem implements System {
  update(world: World, { dt }: StepContext): void {
    const heroes = world.activeShips();
    let hunters = world.aliens.filter((a) => a.alive && a.hunter).length;

    for (const a of world.aliens) {
      if (!a.alive) continue;

      if (a.phase === 'warping') {
        a.warpTimer -= dt / WARP_IN_SECONDS;
        if (a.warpTimer <= 0) a.phase = 'active';
        continue;
      }
      a.age += dt;
      if (a.flash > 0) a.flash -= dt;
      if (a.stagger > 0) a.stagger -= dt;
      else if (a.attackTimer > 0) a.attackTimer -= dt;

      if (heroes.length === 0) {
        steer(a, a.angle, a.def.speed * 0.4, dt);
        continue;
      }

      // Hunter cap: a few aliens always go for the player.
      if (!a.hunter && hunters < MAX_HUNTERS && a.def.damage > 0 && !a.def.boss) {
        a.hunter = true;
        hunters++;
      }
      const target = this.pickTarget(world, a, heroes, dt);
      const d = dist(a.x, a.y, target.x, target.y);
      const toTarget = Math.atan2(target.y - a.y, target.x - a.x);

      if (this.proximityBomb(world, a, heroes)) continue;
      if (this.flee(world, a, target, dt)) continue;

      // Face the target unless mid-dash; staggered aliens can't re-aim.
      if (a.actionState !== 'dash' && a.stagger <= 0) {
        a.angle = turnToward(a.angle, toTarget, (TURN_RATE[a.def.behaviour] ?? 3) * dt);
      }

      const ctx: AIContext = { world, dt, target, d, toTarget };
      ROUTINES[a.def.behaviour](a, ctx);

      // Catch-up so a wave can't be beaten by running away.
      const catchUp = a.def.chaser ? (d > 700 ? 1.7 : 0) : d > CATCH_UP_DISTANCE ? 2.2 : 0;
      if (catchUp > 0) steer(a, toTarget, a.def.speed * catchUp, dt, 1.5);

      // Leash: nothing drifts off into deep space.
      if (Math.hypot(a.x, a.y) > ALIEN_LEASH) steer(a, Math.atan2(-a.y, -a.x), a.def.speed, dt, 4);
    }
  }

  private pickTarget(world: World, a: Alien, heroes: Ship[], dt: number): Ship {
    if (a.hunter && world.player.status === 'active') return world.player;
    a.retarget -= dt;
    const current = heroes.find((s) => s.id === a.targetId);
    if (current && a.retarget > 0) return current;
    a.retarget = 1.5;
    let best = heroes[0]!;
    let bestD = Infinity;
    for (const s of heroes) {
      const d = dist(a.x, a.y, s.x, s.y);
      if (d < bestD) [bestD, best] = [d, s];
    }
    a.targetId = best.id;
    return best;
  }

  /**
   * Juggernaut at 10% hull or below: shield gone, armed. It detonates when a
   * hero gets close, hurting heroes and aliens alike.
   */
  private proximityBomb(world: World, a: Alien, heroes: Ship[]): boolean {
    const bomb = a.def.proximityBomb;
    if (!bomb) return false;
    if (!a.armed && a.hull / a.maxHull <= 0.1) {
      a.armed = true;
      world.bus.emit('comm', { text: 'JUGGERNAUT CORE UNSTABLE. KEEP YOUR DISTANCE.', priority: 'alert' });
    }
    if (!a.armed) return false;
    if (!heroes.some((s) => dist(a.x, a.y, s.x, s.y) < bomb.trigger + s.def.radius)) return false;
    killAlien(world, a, null, { noBlast: true });
    explode(world, a.x, a.y, bomb.radius, bomb.damage, 0xffa040, false, a.id);
    world.bus.emit('hitStop', { ms: 90 });
    return true;
  }

  /** Badly hurt aliens may run back to friends, then return as a group. */
  private flee(world: World, a: Alien, threat: Ship, dt: number): boolean {
    if (a.fleeing > 0) {
      a.fleeing -= dt;
      const friends = world.aliens.filter((o) => o !== a && o.alive && o.phase === 'active' && (o.def.boss || o.def.cost >= a.def.cost));
      let tx = a.x + (a.x - threat.x);
      let ty = a.y + (a.y - threat.y);
      if (friends.length > 0) {
        tx = friends.reduce((s, o) => s + o.x, 0) / friends.length;
        ty = friends.reduce((s, o) => s + o.y, 0) / friends.length;
      }
      steer(a, Math.atan2(ty - a.y, tx - a.x), a.def.speed * 1.3, dt);
      a.angle = turnToward(a.angle, Math.atan2(a.vy, a.vx), 4 * dt);
      if (a.fleeing <= 0) {
        a.fleeing = -1; // regrouped; never flees twice
        a.hunter = false;
      }
      return true;
    }
    if (a.fleeing === 0 && a.def.flees && a.hull / a.maxHull < FLEE_HULL) {
      a.fleeing = world.rng.chance(FLEE_CHANCE) ? world.rng.range(5, 8) : -1;
      if (a.fleeing > 0) a.hunter = false;
    }
    return false;
  }
}
