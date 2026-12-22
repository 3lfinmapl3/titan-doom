/**
 * Ongoing effects: burning (with spread), EMP, napalm pools, power-up timers
 * and the multi-kill window.
 */
import { POWERUPS } from '../../config/powerups';
import { dist } from '../../core/math';
import { damageAlien } from '../combat';
import type { StepContext, System, World } from '../World';

/** Burning aliens set neighbours alight: chance per second within this radius. */
const SPREAD_RADIUS = 90;
const SPREAD_PER_SECOND = 0.8;

export class StatusSystem implements System {
  update(world: World, { dt }: StepContext): void {
    for (const a of world.aliens) {
      if (!a.alive || a.phase !== 'active') continue;
      if (a.emp > 0) a.emp -= dt;
      if (a.burn <= 0) continue;
      a.burn -= dt;
      // Burn damage: small, steady, no knockback.
      damageAlien(world, a, { damage: a.burnDps * dt, knockback: 0, spin: 0, stagger: 0, fromX: a.x, fromY: a.y, ignoresShield: true, sourceId: null });
      if (!world.rng.chance(SPREAD_PER_SECOND * dt)) continue;
      for (const o of world.aliens) {
        if (o === a || !o.alive || o.phase !== 'active' || o.burn > 0) continue;
        if (dist(a.x, a.y, o.x, o.y) > SPREAD_RADIUS + o.def.radius) continue;
        o.burn = 2;
        o.burnDps = a.burnDps * 0.8;
        break;
      }
    }

    for (const pool of world.pools) {
      pool.life -= dt;
      for (const a of world.aliens) {
        if (!a.alive || a.phase !== 'active') continue;
        if (dist(pool.x, pool.y, a.x, a.y) > pool.radius + a.def.radius * 0.5) continue;
        damageAlien(world, a, { damage: pool.dps * dt, knockback: 0, spin: 0, stagger: 0, fromX: a.x, fromY: a.y, ignoresShield: true, sourceId: world.player.id });
        a.burn = Math.max(a.burn, 1.5);
        a.burnDps = Math.max(a.burnDps, 8);
      }
    }

    for (const [kind, t] of world.buffs) {
      const left = t - dt;
      if (left > 0) world.buffs.set(kind, left);
      else {
        world.buffs.delete(kind);
        world.bus.emit('powerUpEnded', { kind });
        world.bus.emit('comm', { text: `${POWERUPS[kind].name.toUpperCase()} DEPLETED`, priority: 'info' });
      }
    }

    if (world.multi.timer > 0) world.multi.timer -= dt;
  }
}
