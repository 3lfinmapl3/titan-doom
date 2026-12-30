/**
 * Power-up capsules and Alien Tech crystals: drift toward the player when
 * close, get collected on touch, expire after a while. Also turns the Threat
 * Director's mercy request into a repair drop near the player.
 */
import { MAGNET_RADIUS, PICKUP_RADIUS, REPAIR_AMOUNT } from '../../config/powerups';
import { TACTICS } from '../../config/pilots';
import { dist } from '../../core/math';
import type { StepContext, System, World } from '../World';

/** The player is near it or flying at it: wingmen leave it alone. */
export function playersOwn(world: World, d: { x: number; y: number }): boolean {
  const p = world.player;
  if (p.status !== 'active') return false;
  const [dx, dy] = [d.x - p.x, d.y - p.y];
  const away = Math.max(1, Math.hypot(dx, dy));
  if (away < TACTICS.yield) return true;
  const speed = Math.hypot(p.vx, p.vy);
  return away < TACTICS.yield * 2.2 && speed > 60 && (dx * p.vx + dy * p.vy) / (away * speed) > 0.86;
}

export class DropSystem implements System {
  update(world: World, { dt }: StepContext): void {
    const p = world.player;

    if (world.director.mercyRequested) {
      world.director.mercyRequested = false;
      if (p.status === 'active' && !world.drops.some((d) => d.kind === 'repair')) {
        const a = world.rng.range(0, Math.PI * 2);
        const id = world.newId();
        const x = p.x + Math.cos(a) * 260;
        const y = p.y + Math.sin(a) * 260;
        world.drops.push({ id, kind: 'repair', x, y, life: 12 });
        world.bus.emit('dropSpawned', { id, kind: 'repair', x, y });
      }
    }

    for (const d of world.drops) {
      d.life -= dt;
      if (this.taken(world, d)) continue;
      if (p.status !== 'active') continue;
      const r = dist(d.x, d.y, p.x, p.y);
      if (r < MAGNET_RADIUS) {
        const pull = 520 * dt;
        d.x += ((p.x - d.x) / Math.max(1, r)) * pull;
        d.y += ((p.y - d.y) / Math.max(1, r)) * pull;
      }
      if (r > PICKUP_RADIUS) continue;
      d.life = 0;
      world.bus.emit('pickedUp', { kind: d.kind, x: d.x, y: d.y });
      if (d.kind === 'tech') {
        world.tech += 1;
        world.stats.techEarned += 1;
      } else {
        world.grantPowerUp(d.kind);
      }
    }
  }

  /** A wingman helps itself: a repair mends it, anything else speeds up its guns. */
  private taken(world: World, d: World['drops'][number]): boolean {
    if (d.kind === 'tech') return false;
    const s = world.ships.find((o) => o !== world.player && o.status === 'active' && dist(d.x, d.y, o.x, o.y) < PICKUP_RADIUS
      && (d.kind === 'repair' ? o.hull < o.maxHull * TACTICS.thirsty : o.boost <= 0));
    if (!s || playersOwn(world, d)) return false;
    d.life = 0;
    if (d.kind === 'repair') s.hull = Math.min(s.maxHull, s.hull + s.maxHull * REPAIR_AMOUNT);
    else s.boost = TACTICS.boost;
    world.bus.emit('pickedUp', { kind: d.kind, x: d.x, y: d.y });
    return true;
  }
}
