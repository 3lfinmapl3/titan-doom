/**
 * Power-up capsules and Alien Tech crystals: drift toward the player when
 * close, get collected on touch, expire after a while. Also turns the Threat
 * Director's mercy request into a repair drop near the player.
 */
import { MAGNET_RADIUS, PICKUP_RADIUS, POWERUPS } from '../../config/powerups';
import { dist } from '../../core/math';
import type { StepContext, System, World } from '../World';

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
        world.bus.emit('comm', { text: 'ALIEN TECH RECOVERED', priority: 'info' });
      } else {
        world.grantPowerUp(d.kind);
        world.bus.emit('comm', { text: `${POWERUPS[d.kind].name.toUpperCase()} ONLINE`, priority: 'info' });
      }
    }
  }
}
