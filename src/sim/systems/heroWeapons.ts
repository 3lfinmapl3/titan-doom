/**
 * Fires the player's primary weapon while FIRE is held.
 *
 * Each weapon kind has a small emitter function. Adding a weapon means adding
 * a config entry plus one emitter here (open for extension, closed for change).
 */
import type { WeaponDef, WeaponKind } from '../../config/ships';
import { findAlien } from '../queries';
import type { Ship } from '../types';
import type { StepContext, System, World } from '../World';

type Emitter = (world: World, s: Ship, w: WeaponDef) => void;

function shoot(world: World, s: Ship, w: WeaponDef, angle: number, overrides: { speedMul?: number; offset?: number } = {}): void {
  const speed = w.projectileSpeed * (overrides.speedMul ?? 1);
  const off = overrides.offset ?? 0;
  // Spawn at the nose, optionally offset sideways (twin launchers).
  const nx = s.x + Math.cos(s.aim) * s.def.radius * 1.1 + Math.cos(s.aim + Math.PI / 2) * off;
  const ny = s.y + Math.sin(s.aim) * s.def.radius * 1.1 + Math.sin(s.aim + Math.PI / 2) * off;
  world.spawnProjectile({
    team: 'hero', kind: w.kind, x: nx, y: ny,
    vx: Math.cos(angle) * speed + s.vx * 0.3, vy: Math.sin(angle) * speed + s.vy * 0.3,
    life: w.lifetime, radius: w.size, damage: w.damage,
    pierceLeft: w.pierce ?? 0, homing: w.homing ?? 0, targetId: s.targetId,
    splash: w.splash ?? 0, chain: w.chain ?? 0, chainRange: w.chainRange ?? 0,
    knockback: w.knockback, spin: w.spin, stagger: w.stagger,
  });
}

const EMITTERS: Record<WeaponKind, Emitter> = {
  pulse: (world, s, w) => {
    shoot(world, s, w, s.aim, { offset: world.rng.chance(0.5) ? 7 : -7 });
  },
  shotgun: (world, s, w) => {
    const n = w.pellets ?? 6;
    const spread = w.spread ?? 0.5;
    for (let i = 0; i < n; i++) {
      const a = s.aim - spread / 2 + (spread * i) / (n - 1) + world.rng.range(-0.04, 0.04);
      shoot(world, s, w, a, { speedMul: world.rng.range(0.85, 1.1) });
    }
  },
  flame: (world, s, w) => {
    const spread = w.spread ?? 0.3;
    for (let i = 0; i < 2; i++) {
      shoot(world, s, w, s.aim + world.rng.range(-spread / 2, spread / 2), { speedMul: world.rng.range(0.8, 1.15) });
    }
  },
  rail: (world, s, w) => shoot(world, s, w, s.aim),
  missile: (world, s, w) => {
    const n = w.pellets ?? 2;
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      // Missiles launch wide and curve in.
      shoot(world, s, w, s.aim + side * 0.5, { offset: side * 14, speedMul: 0.8 });
    }
  },
  arc: (world, s, w) => shoot(world, s, w, s.aim),
};

const NEEDS_LOCK: ReadonlySet<WeaponKind> = new Set(['rail', 'missile', 'arc']);

export class HeroWeaponSystem implements System {
  update(world: World, { dt, intent }: StepContext): void {
    const s = world.player;
    if (!s.alive) return;
    s.fireTimer -= dt;
    if (!intent.fire || s.fireTimer > 0) return;

    const w = s.def.weapon;
    // Rails, missiles and arcs need a lock; guns and flames spray wherever the ship points.
    if (NEEDS_LOCK.has(w.kind) && !findAlien(world.aliens, s.targetId)) return;

    EMITTERS[w.kind](world, s, w);
    s.fireTimer = w.cooldown;
    world.bus.emit('shotFired', { team: 'hero', kind: w.kind, x: s.x, y: s.y, angle: s.aim });
  }
}
