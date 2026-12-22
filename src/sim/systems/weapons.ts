/**
 * Fires every active ship's weapons.
 *
 * - Primary: fires while `ship.firing` is held.
 * - Heavy: while FIRE is held the charge ring fills over `heavy.charge`
 *   seconds; releasing at full charge fires the heavy shot, then it cools down.
 *   Primary fire keeps going while charging, so holding is never wasted.
 *
 * Adding a weapon = config entry + one emitter here (open for extension).
 * Power-ups only apply to the player's ship.
 */
import {
  BERSERK_CHANCE, BERSERK_EVERY, BERSERK_MAX, EXPLOSIVE_SPLASH, OVERCHARGE_DAMAGE, OVERCHARGE_SIZE, RAPID_FIRE_COOLDOWN,
} from '../../config/powerups';
import type { HeavyDef, HeavyKind, WeaponDef, WeaponKind } from '../../config/ships';
import { damageAlien } from '../combat';
import type { ProjectileSpec } from '../factory';
import { findAlien, nearestAlien } from '../queries';
import type { Ship } from '../types';
import type { StepContext, System, World } from '../World';

/** Modifiers from power-ups and ship signatures applied to one shot. */
interface ShotMods {
  damage: number;
  size: number;
  ignoresShield: boolean;
  splash: number;
  bounces: number;
  berserk: boolean;
}

function mods(world: World, s: Ship, w: WeaponDef): ShotMods {
  const isPlayer = s === world.player;
  const over = isPlayer && world.hasBuff('overcharge');
  return {
    damage: over ? OVERCHARGE_DAMAGE : 1,
    size: over ? OVERCHARGE_SIZE : 1,
    ignoresShield: !!w.pierceShields || (isPlayer && world.hasBuff('armourPiercing')),
    splash: isPlayer && world.hasBuff('explosive') ? Math.max(w.splash ?? 0, EXPLOSIVE_SPLASH) : w.splash ?? 0,
    bounces: isPlayer && world.hasBuff('ricochet') ? 1 : 0,
    berserk: false,
  };
}

/** Berserk rounds: every 5th volley, 50% chance, while fewer than 3 aliens are berserk. */
function berserkVolley(world: World): boolean {
  world.volleys++;
  if (world.volleys % BERSERK_EVERY !== 0 || !world.rng.chance(BERSERK_CHANCE)) return false;
  return world.aliens.filter((a) => a.alive && a.berserk > 0).length < BERSERK_MAX;
}

function nose(s: Ship, offset = 0): { x: number; y: number } {
  return {
    x: s.x + Math.cos(s.aim) * s.def.radius * 1.1 + Math.cos(s.aim + Math.PI / 2) * offset,
    y: s.y + Math.sin(s.aim) * s.def.radius * 1.1 + Math.sin(s.aim + Math.PI / 2) * offset,
  };
}

function shoot(world: World, s: Ship, w: WeaponDef, m: ShotMods, angle: number, opts: { speedMul?: number; offset?: number } = {}): void {
  const speed = w.projectileSpeed * (opts.speedMul ?? 1);
  const at = nose(s, opts.offset ?? 0);
  // Falcon signature: critical hits (15%) double damage and stagger hard.
  const crit = s.def.id === 'falcon' && world.rng.chance(0.15);
  if (s === world.player) world.stats.shotsFired++;
  world.spawnProjectile({
    team: 'hero', ownerId: s.id, kind: w.kind, x: at.x, y: at.y,
    vx: Math.cos(angle) * speed + s.vx * 0.3, vy: Math.sin(angle) * speed + s.vy * 0.3,
    life: w.lifetime, radius: w.size * m.size, damage: w.damage * m.damage * (crit ? 2 : 1),
    pierceLeft: w.pierce ?? 0, homing: w.homing ?? 0, targetId: s.targetId,
    splash: m.splash, chain: w.chain ?? 0, chainRange: w.chainRange ?? 0,
    knockback: w.knockback * (crit ? 1.8 : 1), spin: w.spin, stagger: crit ? 0.6 : w.stagger,
    burn: w.burn ?? null, emp: w.emp ?? 0, ignoresShield: m.ignoresShield, bounces: m.bounces,
    shieldBreak: s.def.id === 'hammer' ? 3 : 1,
    berserk: m.berserk,
  });
}

type Emitter = (world: World, s: Ship, w: WeaponDef, m: ShotMods) => void;

const PRIMARY: Record<WeaponKind, Emitter> = {
  pulse: (world, s, w, m) => shoot(world, s, w, m, s.aim, { offset: world.rng.chance(0.5) ? 8 : -8 }),
  shotgun: (world, s, w, m) => {
    const n = w.pellets ?? 6;
    const spread = w.spread ?? 0.5;
    for (let i = 0; i < n; i++) {
      const a = s.aim - spread / 2 + (spread * i) / (n - 1) + world.rng.range(-0.04, 0.04);
      shoot(world, s, w, m, a, { speedMul: world.rng.range(0.85, 1.1) });
    }
  },
  flame: (world, s, w, m) => {
    const spread = w.spread ?? 0.3;
    for (let i = 0; i < 2; i++) shoot(world, s, w, m, s.aim + world.rng.range(-spread / 2, spread / 2), { speedMul: world.rng.range(0.8, 1.15) });
  },
  rail: (world, s, w, m) => shoot(world, s, w, m, s.aim),
  missile: (world, s, w, m) => {
    const n = w.pellets ?? 2;
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      shoot(world, s, w, m, s.aim + side * 0.5, { offset: side * 14, speedMul: 0.8 });
    }
  },
  arc: (world, s, w, m) => shoot(world, s, w, m, s.aim),
};

function heavyProjectile(world: World, s: Ship, spec: Partial<ProjectileSpec> & Pick<ProjectileSpec, 'kind' | 'vx' | 'vy' | 'life' | 'radius' | 'damage'>): void {
  const at = nose(s);
  world.spawnProjectile({
    team: 'hero', ownerId: s.id, x: at.x, y: at.y, pierceLeft: 0, homing: 0, targetId: s.targetId,
    splash: 0, chain: 0, chainRange: 0, knockback: 300, spin: 6, stagger: 0.7, ...spec,
  });
}

const HEAVY: Record<HeavyKind, (world: World, s: Ship, h: HeavyDef) => void> = {
  // Falcon: six homing missiles, each aimed at a different alien when possible.
  hellfire: (world, s, h) => {
    const taken: number[] = [];
    for (let i = 0; i < 6; i++) {
      const t = nearestAlien(world.aliens, s.x, s.y, 1100, taken);
      if (t) taken.push(t.id);
      const a = s.aim + (i - 2.5) * 0.35;
      heavyProjectile(world, s, {
        kind: 'hellfire', vx: Math.cos(a) * 700, vy: Math.sin(a) * 700, life: 2.2, radius: 12,
        damage: h.damage, homing: 6, splash: h.radius, targetId: t?.id ?? s.targetId, knockback: 260,
      });
    }
  },
  // Hammer: huge shell, ploughs through small aliens, ricochets off big ones up to 5 times.
  breaker: (world, s, h) => {
    heavyProjectile(world, s, {
      kind: 'breaker', vx: Math.cos(s.aim) * 1150, vy: Math.sin(s.aim) * 1150, life: 2, radius: h.radius,
      damage: 0, pierceLeft: 99, bounces: 5, percent: { small: 0.1, big: 0.2, boss: 0.04 },
      ignoresShield: true, shieldBreak: 3, knockback: 520, stagger: 0.9, spin: 8,
    });
  },
  // Viper: lobbed bomb that bursts into a burning pool.
  napalm: (world, s, h) => {
    const t = findAlien(world.aliens, s.targetId);
    const d = t ? Math.min(700, Math.hypot(t.x - s.x, t.y - s.y)) : 450;
    const speed = 900;
    heavyProjectile(world, s, {
      kind: 'napalm', vx: Math.cos(s.aim) * speed, vy: Math.sin(s.aim) * speed, life: d / speed, radius: 18,
      damage: h.damage, splash: h.radius, burn: { dps: 12, seconds: 4 },
    });
  },
  // Lancer: instant beam across the screen. Pierces everything and ignores shields.
  solarLance: (world, s, h) => {
    const len = 2600;
    const at = nose(s);
    const x2 = at.x + Math.cos(s.aim) * len;
    const y2 = at.y + Math.sin(s.aim) * len;
    for (const a of world.aliens) {
      if (!a.alive || a.phase !== 'active') continue;
      const d = distToSegment(a.x, a.y, at.x, at.y, x2, y2);
      if (d > h.radius + a.def.radius) continue;
      damageAlien(world, a, {
        damage: h.damage, knockback: 420, spin: 7, stagger: 0.9, fromX: a.x - Math.cos(s.aim) * 50, fromY: a.y - Math.sin(s.aim) * 50,
        ignoresShield: true, sourceId: s.id, heavy: true,
      });
    }
    world.bus.emit('beam', { x1: at.x, y1: at.y, x2, y2, width: h.radius * 2, color: s.def.color });
    world.bus.emit('hitStop', { ms: 70 });
  },
  // Hornet: a line of bombs walking out ahead of the ship.
  carpet: (world, s, h) => {
    for (let i = 0; i < 10; i++) {
      const d = 160 + i * 120;
      const side = (i % 2 === 0 ? 1 : -1) * 40;
      world.spawnProjectile({
        team: 'hero', ownerId: s.id, kind: 'bomb',
        x: s.x + Math.cos(s.aim) * d + Math.cos(s.aim + Math.PI / 2) * side,
        y: s.y + Math.sin(s.aim) * d + Math.sin(s.aim + Math.PI / 2) * side,
        vx: 0, vy: 0, life: 0.12 + i * 0.08, radius: 1, damage: h.damage, pierceLeft: 99, homing: 0, targetId: null,
        splash: h.radius, chain: 0, chainRange: 0, knockback: 280, spin: 5, stagger: 0.5,
      });
    }
  },
  // Tempest: slow orb that zaps everything near it with EMP lightning, then detonates.
  stormOrb: (world, s, h) => {
    heavyProjectile(world, s, {
      kind: 'stormOrb', vx: Math.cos(s.aim) * 300, vy: Math.sin(s.aim) * 300, life: 3, radius: 30,
      damage: h.damage, pierceLeft: 999, chainRange: h.radius, emp: 3, splash: 230,
    });
  },
};

export function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2)) : 0;
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

const NEEDS_LOCK: ReadonlySet<WeaponKind> = new Set(['rail', 'missile', 'arc']);

export class WeaponSystem implements System {
  update(world: World, { dt }: StepContext): void {
    for (const s of world.ships) {
      if (s.status !== 'active') {
        s.charge = 0;
        continue;
      }
      this.primary(world, s, dt);
      this.heavy(world, s, dt);
    }
  }

  private primary(world: World, s: Ship, dt: number): void {
    s.fireTimer -= dt;
    if (!s.firing || s.fireTimer > 0) return;
    const w = s.def.weapon;
    if (NEEDS_LOCK.has(w.kind) && !findAlien(world.aliens, s.targetId)) return;

    const m = mods(world, s, w);
    if (s === world.player && world.berserk) m.berserk = berserkVolley(world);
    PRIMARY[w.kind](world, s, w, m);
    const rapid = s === world.player && world.hasBuff('rapidFire') ? RAPID_FIRE_COOLDOWN : 1;
    s.fireTimer = w.cooldown * rapid;
    world.bus.emit('shotFired', { team: 'hero', kind: w.kind, x: s.x, y: s.y, angle: s.aim, shipId: s.id });
  }

  private heavy(world: World, s: Ship, dt: number): void {
    const h = s.def.heavy;
    if (s.heavyCooldown > 0) {
      s.heavyCooldown -= dt;
      s.charge = 0;
      return;
    }
    if (s.firing) {
      s.charge = Math.min(1, s.charge + dt / h.charge);
      return;
    }
    if (s.charge >= 1) {
      HEAVY[h.kind](world, s, h);
      s.heavyCooldown = h.cooldown;
      if (s === world.player) world.director.current.heavyShots++;
      world.bus.emit('heavyFired', { kind: h.kind, x: s.x, y: s.y, angle: s.aim, shipId: s.id });
    }
    s.charge = 0;
  }
}
