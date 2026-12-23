/**
 * Removes dead aliens, spent projectiles, closed portals, burnt-out pools,
 * finished zones and expired drops, in place.
 */
import type { StepContext, System, World } from '../World';

function removeWhere<T>(list: T[], dead: (item: T) => boolean): void {
  let w = 0;
  for (let r = 0; r < list.length; r++) {
    const item = list[r]!;
    if (!dead(item)) list[w++] = item;
  }
  list.length = w;
}

export class CleanupSystem implements System {
  update(world: World, _ctx: StepContext): void {
    removeWhere(world.aliens, (a) => !a.alive);
    removeWhere(world.projectiles, (p) => p.life <= 0);
    removeWhere(world.portals, (p) => p.age >= p.duration);
    removeWhere(world.zones, (z) => z.age >= z.life);
    removeWhere(world.pools, (p) => p.life <= 0);
    removeWhere(world.drops, (d) => d.life <= 0);
  }
}
