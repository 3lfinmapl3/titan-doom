/**
 * The pause before a boss: the only place in a level where EXP can be spent.
 * Repairs for the ship and the wingmen, and power-ups for the player. What
 * this level has earned so far can be spent too.
 */
import { POWERUP_PRICE, refitCost, SUPPLY_SLOTS } from '../config/economy';
import type { PowerUpKind } from '../config/powerups';
import type { Profile } from '../platform/profile';
import type { Ship } from '../sim/types';
import type { World } from '../sim/World';
import type { Result } from './fleet';

const no = (reason: string): Result => ({ ok: false, reason });

export const purse = (p: Profile, w: World): number => p.exp + Math.max(0, Math.floor(w.stats.expEarned));

function pay(p: Profile, w: World, cost: number): Result {
  if (purse(p, w) < cost) return no(`NEED ${cost} EXP`);
  const saved = Math.min(p.exp, cost);
  p.exp -= saved;
  w.stats.expEarned -= cost - saved;
  return { ok: true };
}

/** What it takes to make a ship whole again, or 0 if it is. */
export function repairPrice(s: Ship): number {
  if (s.status === 'scrapped' || (s.hull >= s.maxHull - 0.5 && s.status !== 'wrecked')) return 0;
  return refitCost(s.def.id, s.def.tier ?? 0, 1 - s.hull / s.maxHull, s.status === 'wrecked');
}

/** Repairs a ship on the spot. A wreck waits at the station and can be called again. */
export function repairShip(p: Profile, w: World, s: Ship): Result {
  const cost = repairPrice(s);
  if (cost === 0) return no('NOTHING TO REPAIR');
  const paid = pay(p, w, cost);
  if (!paid.ok) return paid;
  s.hull = s.maxHull;
  if (s.status === 'wrecked') s.status = 'docked';
  return paid;
}

export const repairAllPrice = (w: World): number => w.ships.reduce((t, s) => t + repairPrice(s), 0);

/** The player's own ship first, then whatever the EXP is good for. Returns how many were repaired. */
export function repairAll(p: Profile, w: World): number {
  const order = [w.player, ...w.ships.filter((s) => s !== w.player).sort((a, b) => repairPrice(a) - repairPrice(b))];
  return order.filter((s) => repairShip(p, w, s).ok).length;
}

/** Straight into the supply pack: ready to use in the boss fight. */
export function buySupply(p: Profile, w: World, kind: PowerUpKind): Result {
  if (w.supply.length >= SUPPLY_SLOTS) return no('PACK FULL');
  const paid = pay(p, w, POWERUP_PRICE[kind]);
  if (paid.ok) w.supply.push(kind);
  return paid;
}
