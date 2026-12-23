import { describe, expect, it } from 'vitest';
import { ALIENS } from '../src/config/aliens';
import type { ShipId } from '../src/config/ships';
import { makeWorld, run } from './helpers';

/** Damage per second on one sturdy target straight ahead, over 40 s. */
function dps(lead: ShipId): number {
  const world = makeWorld({ lead });
  world.wave.gapTimer = 1e9;
  const a = world.spawnAlien({ ...ALIENS.medic, hull: 1e6, damage: 0, speed: 0, mass: 1e6, heal: undefined, behaviour: 'segment' }, 300, 0, { waveId: null, warping: false });
  world.player.def = { ...world.player.def, heavy: { ...world.player.def.heavy, charge: 1e9 } };
  for (let i = 0; i < 40; i++) {
    world.player.x = world.player.y = 0;
    run(world, 1, { moveX: 0, moveY: 0, fire: true });
  }
  return (1e6 - a.hull) / 40;
}

describe('thunder cannon', () => {
  it('deals a little more than the Falcon, not a lot more', () => {
    const ratio = dps('hammer') / dps('falcon');
    expect(ratio).toBeGreaterThan(1.02);
    expect(ratio).toBeLessThan(1.3);
  });

  it('never repeats a load and fires an explosive one every second or third shot', () => {
    const world = makeWorld({ lead: 'hammer' });
    const shots: string[] = [];
    world.bus.on('shotFired', (e) => e.team === 'hero' && shots.push(`${e.load === 'shell'}`) && loads.push(world.player.loads.last));
    const loads: string[] = [];
    run(world, 40, { moveX: 0, moveY: 0, fire: true });
    expect(shots.length).toBeGreaterThan(40);
    expect(new Set(loads).size).toBe(6);
    loads.slice(1).forEach((l, i) => expect(l).not.toBe(loads[i]));
    const at = shots.flatMap((s, i) => (s === 'true' ? [i] : []));
    at.slice(1).forEach((n, i) => expect([2, 3]).toContain(n - at[i]!));
  });
});
