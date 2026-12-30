/**
 * How the Wreckers fly and when they use their tools. What a tool then does to
 * the world, step by step, is in wreckers.ts.
 */
import type { AlienBehaviour } from '../../config/aliens';
import { BEAM, HOOK, JAWS, LOOT, MAGNET, SAW } from '../../config/wreckers';
import { dist } from '../../core/math';
import type { Alien, Drop } from '../types';
import type { World } from '../World';
import { canAttack, cooldown, fire, holdRange, steer, type AIContext, type Routine } from './alienMoves';

type WreckerBehaviour = Extract<AlienBehaviour, 'ripper' | 'hookjaw' | 'snatcher' | 'slinger' | 'welder' | 'crusher'>;

/** Counts a windup down. True once, when it is over. */
function ready(a: Alien, c: AIContext): boolean {
  if (a.actionState !== 'windup' || (a.actionTimer -= c.dt) > 0) return false;
  a.actionState = 'idle';
  a.attackTimer = cooldown(a, c);
  return true;
}

function windUp(a: Alien, seconds: number): void {
  a.actionState = 'windup';
  a.actionTimer = seconds;
}

/** What a Snatcher would like: power-ups, but never the repairs somebody may need, and guns that are lying about. */
function nearestLoot(world: World, a: Alien): { x: number; y: number; take: () => void } | null {
  let best: number = LOOT.sight;
  let found: { x: number; y: number; take: () => void } | null = null;
  const offer = (o: { x: number; y: number }, take: () => void): void => {
    const d = dist(a.x, a.y, o.x, o.y);
    if (d < best) [best, found] = [d, { x: o.x, y: o.y, take }];
  };
  for (const d of world.drops as Drop[]) {
    const { kind } = d;
    if (d.life > 0 && kind !== 'tech' && kind !== 'repair') offer(d, () => { d.life = 0; a.cargo.push(kind); });
  }
  for (const t of world.hazards.devices) if (t.kind === 'turret') offer(t, () => { world.hazards.remove(t); a.cargo.push('turret'); });
  return found;
}

/** The loose piece a Slinger's magnet can reach. */
function nearestRock(world: World, a: Alien) {
  let best: number = MAGNET.reach;
  let found = null;
  for (const r of world.hazards.rocks) {
    if (r.comet || r.radius > MAGNET.biggest || world.aliens.some((o) => o.grip?.id === r.id)) continue;
    const d = dist(a.x, a.y, r.x, r.y);
    if (d < best) [best, found] = [d, r];
  }
  return found;
}

export const WRECKER_ROUTINES: Record<WreckerBehaviour, Routine> = {
  // Circles close in and throws its saw past the ship, so that it comes back through it.
  ripper: (a, c) => {
    if (c.d > 340) steer(a, c.toTarget, a.def.speed, c.dt);
    else steer(a, c.toTarget + (a.id % 2 ? 1.9 : -1.9), a.def.speed, c.dt);
    if (ready(a, c)) fire(c, a, a.angle, 'saw', a.def.damage, SAW.speed, SAW.radius, SAW.life).bounces = 1;
    else if (a.actionState === 'idle' && canAttack(a) && c.d < 430) windUp(a, 0.4);
  },

  // Shows where the hook will go, fires it, and hauls whatever it catches away from its friends.
  hookjaw: (a, c) => {
    if (a.grip) {
      steer(a, c.toTarget + Math.PI, a.def.speed * 0.9, c.dt);
      return;
    }
    holdRange(a, c, a.def.keepDistance ?? 420, a.def.speed);
    if (ready(a, c)) fire(c, a, a.angle, 'hook', a.def.damage, HOOK.speed, HOOK.radius, HOOK.reach / HOOK.speed);
    else if (a.actionState === 'idle' && canAttack(a) && c.d < HOOK.reach - 80) windUp(a, 0.75);
  },

  // Steals first, shoots when there is nothing to steal, and keeps away once it has something.
  snatcher: (a, c) => {
    const loot = a.cargo.length < LOOT.hold ? nearestLoot(c.world, a) : null;
    if (loot) {
      steer(a, Math.atan2(loot.y - a.y, loot.x - a.x), a.def.speed * 1.3, c.dt, 4);
      if (dist(a.x, a.y, loot.x, loot.y) > a.def.radius + LOOT.grab) return;
      loot.take();
      c.world.bus.emit('looted', { x: loot.x, y: loot.y });
      return;
    }
    holdRange(a, c, a.cargo.length > 0 ? 620 : (a.def.keepDistance ?? 460), a.def.speed);
    if (!canAttack(a) || c.d > 760) return;
    fire(c, a, c.toTarget, 'spore', a.def.damage, a.def.projectileSpeed ?? 560, 9);
    a.attackTimer = cooldown(a, c);
  },

  // Picks something up with its magnet, holds it long enough to be seen, and throws it.
  slinger: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 480, a.def.speed);
    if (a.grip || !canAttack(a) || c.d > 720) return;
    const field = c.world.hazards;
    // Out of things to throw: a piece of the scrap it brought along.
    const rock = nearestRock(c.world, a) ?? field.addRock({ x: a.x, y: a.y, radius: MAGNET.scrap, look: 'yard' });
    a.grip = { kind: 'magnet', id: rock.id, left: MAGNET.aim, hull: 0, length: 0 };
  },

  // Stays behind a friend with its beam on it.
  welder: (a, c) => {
    holdRange(a, c, a.def.keepDistance ?? 470, a.def.speed);
    if (a.grip || !canAttack(a)) return;
    let best: number = BEAM.reach;
    let friend: Alien | null = null;
    for (const o of c.world.aliens) {
      if (o === a || !o.alive || o.phase !== 'active' || o.ward > 0 || o.def.behaviour === 'welder' || o.def.damage <= 0) continue;
      const d = dist(a.x, a.y, o.x, o.y) - (o.def.big ? 200 : 0);
      if (d < best) [best, friend] = [d, o];
    }
    if (friend) a.grip = { kind: 'beam', id: friend.id, left: 0, hull: 0, length: 0 };
  },

  // Rolls on, turning slowly; every few seconds the jaws open and everything in front of them is pulled in.
  crusher: (a, c) => {
    if (ready(a, c)) return;
    steer(a, a.angle, a.def.speed * (a.actionState === 'windup' ? 1.2 : 1), c.dt, 1.5);
    if (a.actionState === 'idle' && canAttack(a) && c.d < JAWS.reach + 60) windUp(a, JAWS.open);
  },
};
