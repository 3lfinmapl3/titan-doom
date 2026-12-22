/**
 * Constructors for simulation entities. Keeping creation in one place means
 * every entity starts with a complete, valid shape.
 */
import type { AlienDef } from '../config/aliens';
import type { ShipDef } from '../config/ships';
import type { Alien, EntityId, Projectile, Ship } from './types';

export function createShip(id: EntityId, def: ShipDef, x: number, y: number): Ship {
  return {
    id, def, x, y, vx: 0, vy: 0, angle: 0,
    hull: def.hull, maxHull: def.hull, alive: true, flash: 0,
    fireTimer: 0, aim: 0, targetId: null,
  };
}

export function createAlien(
  id: EntityId,
  def: AlienDef,
  x: number,
  y: number,
  opts: { waveId: number | null; warping: boolean; angle?: number },
): Alien {
  return {
    id, def, x, y, vx: 0, vy: 0, angle: opts.angle ?? 0,
    hull: def.hull, maxHull: def.hull, alive: true, flash: 0,
    phase: opts.warping ? 'warping' : 'active',
    warpTimer: opts.warping ? 1 : 0,
    attackTimer: def.attackCooldown * 0.5,
    stagger: 0, spin: 0,
    waveId: opts.waveId,
    actionTimer: 0, actionState: 'idle',
    visibility: def.behaviour === 'stalker' ? 0 : 1,
  };
}

export function createProjectile(id: EntityId, p: Omit<Projectile, 'id' | 'hitIds' | 'maxLife'>): Projectile {
  return { ...p, id, maxLife: p.life, hitIds: [] };
}
