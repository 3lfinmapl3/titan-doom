import { describe, expect, it } from 'vitest';
import { SERPENT_SEGMENTS, SERPENT_SPACING } from '../src/config/bosses';
import { damageAlien, killAlien } from '../src/sim/combat';
import { forgeBoss } from '../src/sim/factory';
import { buildWave } from '../src/sim/waves';
import { Rng } from '../src/core/rng';
import { makeWorld, run } from './helpers';

const hit = (damage: number) => ({ damage, knockback: 0, spin: 0, stagger: 0, fromX: 0, fromY: -500 });

describe('leviathan', () => {
  const spawn = () => {
    const world = makeWorld();
    const head = world.spawnAlien(forgeBoss('leviathan', 0), 0, -600, { waveId: null, warping: false, angle: 0 });
    const parts = world.aliens.filter((a) => a.owner === head.id);
    return { world, head, parts };
  };

  it('spawns its body and tail as a linked chain', () => {
    const { head, parts } = spawn();
    expect(parts).toHaveLength(SERPENT_SEGMENTS + 1);
    expect(parts[0]!.link).toBe(head.id);
    expect(parts[parts.length - 1]!.def.id).toBe('leviathanTail');
    for (let i = 1; i < parts.length; i++) expect(parts[i]!.link).toBe(parts[i - 1]!.id);
  });

  it('body follows the head as it moves', () => {
    const { world, head, parts } = spawn();
    run(world, 2);
    const first = parts[0]!;
    const gap = Math.hypot(first.x - head.x, first.y - head.y);
    // The head moves after its body each step, so allow one step of travel.
    expect(Math.abs(gap - (head.def.radius + first.def.radius) * SERPENT_SPACING)).toBeLessThan(20);
  });

  it('head is armoured until the body is gone', () => {
    const { world, head, parts } = spawn();
    damageAlien(world, head, hit(100));
    expect(head.maxHull - head.hull).toBeCloseTo(20);
    for (const p of parts) killAlien(world, p, world.player.id);
    const before = head.hull;
    damageAlien(world, head, hit(100));
    expect(before - head.hull).toBeCloseTo(100);
  });

  it('killing a middle segment closes the gap; killing the head kills the rest', () => {
    const { world, head, parts } = spawn();
    const [a, b, c] = parts;
    killAlien(world, b!, world.player.id);
    expect(c!.link).toBe(a!.id);
    killAlien(world, head, world.player.id);
    expect(world.aliens.filter((x) => x.owner === head.id && x.alive)).toHaveLength(0);
  });
});

describe('hive queen', () => {
  it('hatches brood while it lives and bursts into spawnlings on death', () => {
    const world = makeWorld();
    const queen = world.spawnAlien(forgeBoss('hiveQueen', 0), 0, -700, { waveId: null, warping: false, angle: 0 });
    run(world, 1);
    const brood = world.aliens.filter((a) => a.alive && a.def.id === 'spawn').length;
    expect(brood).toBeGreaterThan(0);
    killAlien(world, queen, world.player.id);
    expect(world.aliens.filter((a) => a.alive && a.def.id === 'spawn').length).toBeGreaterThan(brood);
  });
});

describe('waves', () => {
  it('never puts boss-only aliens in a regular wave', () => {
    const rng = new Rng(3);
    for (let level = 1; level < 120; level += 7) {
      for (const id of buildWave(level, 60, rng, level % 2 ? 'swarm' : 'wreckers')) expect(['titan', 'leviathanHead', 'leviathanBody', 'leviathanTail']).not.toContain(id);
    }
  });
});
