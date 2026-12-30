/**
 * Constructors for simulation entities. Keeping creation in one place means
 * every entity starts with a complete, valid shape.
 */
import { ALIENS, type AlienDef } from '../config/aliens';
import { BOSS_TIER, BOSSES, type BossId } from '../config/bosses';
import type { ShipDef } from '../config/ships';
import { specialById } from '../config/specials';
import type { Alien, EntityId, Projectile, Ship } from './types';

/** Specials as battle state, keeping the cooldowns of those the ship already carried. */
export function loadSpecials(ids: readonly string[], old: Ship['specials'] = []): Ship['specials'] {
  return ids.filter((id) => specialById(id)).map((id) => ({ id, left: old.find((o) => o.id === id)?.left ?? 0 }));
}

export function createShip(id: EntityId, def: ShipDef, x: number, y: number, slot = 0, fleetUid: number | null = null): Ship {
  return {
    id, def, x, y, vx: 0, vy: 0, angle: 0,
    hull: def.hull, maxHull: def.hull, alive: false, flash: 0,
    status: 'docked', firing: false, fireTimer: 0, charge: 0, heavyCooldown: 0,
    aim: 0, targetId: null, fleetUid, travel: null, depart: null, emergency: false, slot, shield: 0,
    thrustX: 0, thrustY: 0, specials: loadSpecials(def.specials ?? []), guard: 0, jam: 0, surge: null, dash: null, decoy: 0, boost: 0, order: null, stall: 0,
    loads: { untilShell: 1, last: '' },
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
    burn: 0, burnDps: 0, emp: 0,
    targetId: null, retarget: 0, hunter: false, fleeing: 0, armed: false, age: 0,
    link: null, owner: null, berserk: 0, hitByPlayer: -99, hitByWing: -99, frozen: 0, toll: 0, tollCast: 0,
    grip: null, cargo: [], ward: 0,
  };
}

/** Projectile fields that most shots leave at their defaults. */
export type ProjectileSpec = Omit<Projectile,
  'id' | 'hitIds' | 'maxLife' | 'burn' | 'emp' | 'ignoresShield' | 'bounces' | 'percent' | 'shieldBreak' | 'zapTimer' | 'ownerId' | 'power' | 'cast' | 'tint' | 'scatter'
> & Partial<Pick<Projectile, 'burn' | 'emp' | 'ignoresShield' | 'bounces' | 'percent' | 'shieldBreak' | 'ownerId' | 'power' | 'cast' | 'tint' | 'scatter'>>;

export function createProjectile(id: EntityId, p: ProjectileSpec): Projectile {
  return {
    burn: null, emp: 0, ignoresShield: false, bounces: 0, percent: null, shieldBreak: 1, ownerId: null, power: 0, cast: 0, tint: null, scatter: 0,
    ...p,
    id, maxLife: p.life, zapTimer: 0, hitIds: [],
  };
}

/**
 * Boss Forge: builds a boss definition from a regular alien.
 * See config/bosses.ts.
 */
export function forgeBoss(id: BossId, tier: number): AlienDef {
  const b = BOSSES[id];
  const base = ALIENS[b.base];
  const t = BOSS_TIER[Math.min(2, Math.max(0, tier))]!;
  const def: AlienDef = {
    ...base,
    behaviour: b.behaviour,
    name: b.name,
    hull: Math.round(base.hull * b.hullMul * t.hull),
    damage: base.damage * b.damageMul * t.damage,
    radius: base.radius * b.scale,
    mass: base.mass * b.scale * b.scale,
    speed: base.speed * (b.scale > 1 ? 0.75 : 1),
    deathBlast: Math.max(base.deathBlast ?? 0, 320),
    big: true,
    techChance: 1,
    flees: false,
    chaser: false,
    splitsInto: undefined,
    proximityBomb: undefined,
    boss: { id, tier, name: tier > 0 ? `${b.name} ${['', 'II', 'III'][tier]}` : b.name },
  };
  if (id === 'stingerMothership') {
    def.keepDistance = 520;
    def.projectileSpeed = 560;
    def.attackCooldown = 1.4;
  }
  if (id === 'motherMedic') {
    def.heal = { perSecond: 45 * t.hull, radius: 620 };
    def.keepDistance = 680;
  }
  if (id === 'hiveQueen') {
    def.keepDistance = 560;
    def.projectileSpeed = 480;
    def.attackCooldown = 2.2;
    def.drawScale = 2.6;
    def.splitsInto = { id: 'spawn', count: 10 };
  }
  if (id === 'juggernautAlpha') {
    def.shield = { halfAngle: 1.1, leak: 0.08 };
    def.attackCooldown = 5;
  }
  return def;
}
