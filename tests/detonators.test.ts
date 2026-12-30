import { describe, expect, it } from 'vitest';
import { FUEL } from '../src/config/hazards';
import { ALIENS } from '../src/config/aliens';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import { World } from '../src/sim/World';
import { viewAround } from './helpers';

const DT = 1 / 60;
const make = (): World => {
  const w = new World({ leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed: 4, scripted: true });
  w.hazards.setCount(0);
  return w;
};
const run = (w: World, seconds: number, fire: boolean): void => {
  for (let t = 0; t < seconds; t += DT) w.step({ dt: DT, intent: { moveX: 0, moveY: 0, fire }, view: viewAround(w) });
};
const target = (w: World, x: number, y: number) => w.spawnAlien({ ...ALIENS.drone, speed: 0, damage: 0, hull: 5000, dodge: 0 } as never, x, y, { waveId: null, warping: false });
const range = (w: World): number => w.player.def.weapon.range;

describe('the first shot after a tap', () => {
  it('goes for the pod in range, although an enemy is nearer', () => {
    const w = make();
    const p = w.player;
    const pod = w.hazards.add('fuel', { x: p.x + Math.min(range(w) - 20, FUEL.blast + 120), y: p.y }, { vx: 0, vy: 0 });
    target(w, p.x, p.y + 180);
    run(w, 0.1, false);
    expect(w.detonator).toBe(pod);
    run(w, 1.2, true);
    expect(w.hazards.devices).not.toContain(pod);
    expect(w.detonator).toBeNull();
  });

  it('leaves a pod alone that would take the player with it, and goes for the enemy', () => {
    const w = make();
    const p = w.player;
    w.hazards.add('fuel', { x: p.x + 150, y: p.y }, { vx: 0, vy: 0 });
    const enemy = target(w, p.x, p.y + 180);
    run(w, 0.1, false);
    expect(w.detonator).toBeNull();
    run(w, 0.8, true);
    expect(enemy.hull).toBeLessThan(5000);
  });

  it('marks nothing while nobody is around', () => {
    const w = make();
    w.hazards.add('fuel', { x: w.player.x + FUEL.blast + 120, y: w.player.y }, { vx: 0, vy: 0 });
    run(w, 0.1, false);
    expect(w.detonator).toBeNull();
  });
});
