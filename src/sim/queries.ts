/**
 * Read-only lookups over world state.
 */
import { dist2 } from '../core/math';
import type { Alien, EntityId } from './types';

/** An alien that can be targeted and damaged right now. */
export const isTargetable = (a: Alien): boolean => a.alive && a.phase === 'active' && a.visibility > 0.35;

export function nearestAlien(
  aliens: readonly Alien[],
  x: number,
  y: number,
  maxDistance: number,
  exclude?: readonly EntityId[],
): Alien | null {
  let best: Alien | null = null;
  let bestD = maxDistance * maxDistance;
  for (const a of aliens) {
    if (!isTargetable(a) || exclude?.includes(a.id)) continue;
    const d = dist2(x, y, a.x, a.y);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best;
}

export function aliensWithin(aliens: readonly Alien[], x: number, y: number, radius: number): Alien[] {
  const out: Alien[] = [];
  for (const a of aliens) {
    if (!a.alive || a.phase !== 'active') continue;
    const r = radius + a.def.radius;
    if (dist2(x, y, a.x, a.y) <= r * r) out.push(a);
  }
  return out;
}

export function findAlien(aliens: readonly Alien[], id: EntityId | null): Alien | null {
  if (id === null) return null;
  for (const a of aliens) if (a.id === id) return a.alive ? a : null;
  return null;
}
