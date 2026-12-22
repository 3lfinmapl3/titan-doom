import { describe, expect, it } from 'vitest';
import { ALIENS } from '../src/config/aliens';
import { damageAlien, explode, shieldStrength } from '../src/sim/combat';
import { World } from '../src/sim/World';

const hit = (fromX: number, fromY: number, damage = 10) => ({ damage, knockback: 0, spin: 0, stagger: 0, fromX, fromY });

function juggernautAt(world: World, x = 0, y = 0) {
  const j = world.spawnAlien(ALIENS.juggernaut, x, y, { waveId: null, warping: false, angle: 0 });
  return j;
}

describe('juggernaut shield', () => {
  it('drops 10% strength per 10% hull lost and vanishes at 10% hull', () => {
    const world = new World({ shipId: 'falcon', seed: 1 });
    const j = juggernautAt(world);
    expect(shieldStrength(j)).toBe(1);
    j.hull = j.maxHull * 0.85;
    expect(shieldStrength(j)).toBeCloseTo(0.9);
    j.hull = j.maxHull * 0.5;
    expect(shieldStrength(j)).toBeCloseTo(0.5);
    j.hull = j.maxHull * 0.1;
    expect(shieldStrength(j)).toBe(0);
  });

  it('blocks frontal hits but not hits from behind', () => {
    const world = new World({ shipId: 'falcon', seed: 1 });
    const front = juggernautAt(world, 0, 0); // facing +x
    const back = juggernautAt(world, 0, 1000);
    damageAlien(world, front, hit(200, 0));
    damageAlien(world, back, hit(-200, 1000));
    const frontLoss = front.maxHull - front.hull;
    const backLoss = back.maxHull - back.hull;
    expect(backLoss).toBeCloseTo(10);
    expect(frontLoss).toBeLessThan(backLoss * 0.2);
  });
});

describe('explosions', () => {
  it('alien death blasts hurt aliens but never the player', () => {
    const world = new World({ shipId: 'falcon', seed: 1 });
    const victim = world.spawnAlien(ALIENS.stinger, 50, 0, { waveId: null, warping: false });
    world.player.x = 0;
    world.player.y = 0;
    explode(world, 0, 0, 200, 80, 0xffffff, true);
    expect(victim.alive).toBe(false);
    expect(world.player.hull).toBe(world.player.maxHull);
  });

  it('a big alien dying can chain into its neighbours', () => {
    const world = new World({ shipId: 'falcon', seed: 1 });
    const j = juggernautAt(world, 0, 0);
    const near = world.spawnAlien(ALIENS.stinger, 120, 0, { waveId: null, warping: false });
    j.hull = 1;
    damageAlien(world, j, hit(-100, 0, 50));
    expect(j.alive).toBe(false);
    expect(near.alive).toBe(false);
  });

  it('warping aliens cannot be damaged', () => {
    const world = new World({ shipId: 'falcon', seed: 1 });
    const a = world.spawnAlien(ALIENS.stinger, 0, 0, { waveId: 1, warping: true });
    damageAlien(world, a, hit(-100, 0, 999));
    expect(a.alive).toBe(true);
    expect(a.hull).toBe(a.maxHull);
  });
});
