import { describe, expect, it } from 'vitest';
import { ALIENS } from '../src/config/aliens';
import { SHIP_ORDER, SHIPS } from '../src/config/ships';
import { BOSS_CAP, LOADOUT_SIZE, SHIP_SPECIALS } from '../src/config/specials';
import { buySpecial, shipDefFor, toggleSpecial } from '../src/meta/fleet';
import { addShip, defaultProfile, isProfile, migrate } from '../src/platform/profile';
import { forgeBoss } from '../src/sim/factory';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import { World } from '../src/sim/World';
import { idle, run } from './helpers';

const ALL = Object.values(SHIP_SPECIALS).flat();

function arena(id: string, seed = 5): World {
  const def = ALL.find((d) => d.id === id)!;
  const world = new World({
    leadShip: { def: { ...SHIPS[def.ship], specials: [id] }, fleetUid: 1 }, squad: [], level: 1, mode: 'adaptive',
    emergencyCalls: true, skill: newSkillRecord(), tech: 0, now: 1, seed,
  });
  world.wave.gapTimer = 1e9; // only the aliens this test places
  world.player.hull = world.player.maxHull = 1e5;
  return world;
}

describe('specials', () => {
  it('gives every ship eight of its own, all different', () => {
    for (const ship of SHIP_ORDER) expect(SHIP_SPECIALS[ship]).toHaveLength(8);
    expect(new Set(ALL.map((d) => d.id)).size).toBe(48);
    expect(new Set(ALL.map((d) => d.name)).size).toBe(48);
    for (const ship of SHIP_ORDER) expect(new Set(SHIP_SPECIALS[ship].map((d) => d.icon)).size).toBe(8);
  });

  it.each(ALL.map((d) => [d.id]))('%s wipes out a chunk of a swarm', (id) => {
    let killed = 0;
    for (const seed of [5, 6, 7]) {
      const world = arena(id, seed);
      const kinds = [ALIENS.stinger, ALIENS.drone, ALIENS.cloaker, ALIENS.stinger, ALIENS.splitter];
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4;
        const r = 170 + (i % 8) * 60;
        world.spawnAlien(kinds[i % 5]!, Math.cos(a) * r, Math.sin(a) * r, { waveId: null, warping: false });
      }
      expect(world.useSpecial(0)).toBe(true);
      expect(world.useSpecial(0)).toBe(false); // cooling down
      // Fly a slow loop, as a player under pressure would.
      for (let t = 0; t < 8; t += 0.25) run(world, 0.25, { ...idle, moveX: Math.cos(t) * 0.8, moveY: Math.sin(t) * 0.8 });
      killed += world.stats.kills;
    }
    expect(killed / 3).toBeGreaterThanOrEqual(8);
  });

  it.each(ALL.map((d) => [d.id]))('%s cannot skip a boss', (id) => {
    const world = arena(id);
    const boss = world.spawnAlien(forgeBoss('titan', 0), 300, 0, { waveId: null, warping: false });
    world.useSpecial(0);
    run(world, 8);
    expect(boss.hull / boss.maxHull).toBeGreaterThan(1 - BOSS_CAP - 0.03);
  });

  it('never costs the last of the hull', () => {
    const world = arena('falcon.last-word');
    world.player.maxHull = 100;
    world.player.hull = 5;
    world.useSpecial(0);
    run(world, 1);
    expect(world.player.status).toBe('active');
    expect(world.player.hull).toBeGreaterThan(0);
  });

  it('is bought with Alien Tech for a ship type you own, four in the loadout', () => {
    const p = defaultProfile();
    const [a, b, c, d, e] = SHIP_SPECIALS.falcon;
    p.tech = 200;
    expect(buySpecial(p, a!).ok).toBe(false); // no Falcon yet
    const ship = addShip(p, 'falcon');
    for (const s of [a, b, c, d, e]) expect(buySpecial(p, s!).ok).toBe(true);
    expect(buySpecial(p, a!).ok).toBe(false);
    expect(p.specials.falcon.loadout).toHaveLength(LOADOUT_SIZE);
    expect(toggleSpecial(p, e!).ok).toBe(false);
    expect(toggleSpecial(p, a!).ok).toBe(true);
    expect(toggleSpecial(p, e!).ok).toBe(true);
    expect(shipDefFor(ship, p.specials.falcon.loadout).specials).toEqual([b, c, d, e].map((x) => x!.id));
    expect(isProfile(p)).toBe(true);
    p.specials.falcon.loadout = ['hammer.quake-slam'];
    expect(isProfile(p)).toBe(false);
  });

  it('pays Berserk rounds back when an old save is upgraded', () => {
    const { specials: _s, ...old } = defaultProfile();
    const up = migrate(6, { ...old, tech: 4, berserkOwned: true, berserkOn: true });
    expect(isProfile(up)).toBe(true);
    expect((up as { tech: number }).tech).toBe(16);
  });
});
