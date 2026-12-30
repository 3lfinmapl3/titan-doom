/** The Wreckers' tools, and the answer to each of them. */
import { describe, expect, it } from 'vitest';
import { ALIENS, type AlienId } from '../src/config/aliens';
import { BEAM, HOOK, JAWS } from '../src/config/wreckers';
import { Rng } from '../src/core/rng';
import { damageAlien, killAlien } from '../src/sim/combat';
import { hookOn, jawsOpen } from '../src/sim/systems/wreckers';
import type { Alien } from '../src/sim/types';
import { buildWave } from '../src/sim/waves';
import { World } from '../src/sim/World';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import { idle, run } from './helpers';

const DT = 1 / 60;
const space = (): World => new World({
  leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 0, seed: 4, scripted: true,
});
const add = (w: World, id: AlienId, x: number, y = 0, over = {}): Alien => {
  const a = w.spawnAlien({ ...ALIENS[id], flees: false, techChance: 0, ...over }, x, y, { waveId: null, warping: false, angle: Math.PI });
  a.attackTimer = 0;
  return a;
};
const hit = (w: World, a: Alien, fromX: number, over = {}): number => {
  const before = a.hull;
  damageAlien(w, a, { damage: 10, knockback: 0, spin: 0, stagger: 0, fromX, fromY: 0, sourceId: w.player.id, ...over });
  return before - a.hull;
};
/** Runs until something is true, and says how long that took. */
function until(w: World, done: () => boolean, limit = 12): number {
  let t = 0;
  for (; t < limit && !done(); t += DT) run(w, DT, idle);
  return t;
}

describe('who comes', () => {
  it('Wreckers in ordinary waves, the swarm only with a boss', () => {
    const rng = new Rng(3);
    for (let level = 1; level < 14; level++) {
      const wave = buildWave(level, 60, rng, 'wreckers');
      expect(wave.length).toBeGreaterThan(5);
      expect(wave.every((id) => ALIENS[id].wrecker)).toBe(true);
      for (const id of wave) expect(wave.filter((o) => o === id).length).toBeLessThanOrEqual(ALIENS[id].most ?? Infinity);
      expect(buildWave(level, 60, rng, 'swarm').some((id) => ALIENS[id].wrecker)).toBe(false);
    }
  });
});

describe('Ripper', () => {
  it('gets its saw back, and it cuts once each way', () => {
    const w = space();
    add(w, 'ripper', 300);
    const saw = (): boolean => w.projectiles.some((p) => p.kind === 'saw');
    until(w, saw);
    expect(saw()).toBe(true);
    until(w, () => !saw());
    const damage = w.player.maxHull - w.player.hull;
    expect(damage).toBeGreaterThan(0);
    expect(damage).toBeLessThanOrEqual(ALIENS.ripper.damage * 2 + 0.01);
  });
});

describe('Hookjaw', () => {
  it('drags a ship along until the cable is shot through', () => {
    const w = space();
    const a = add(w, 'hookjaw', 380);
    hookOn(w, a, w.player);
    run(w, 1.5);
    expect(a.grip?.kind).toBe('cable');
    expect(w.player.x).toBeGreaterThan(40);
    let cut = false;
    w.bus.on('cableCut', () => (cut = true));
    const [x, y] = [(a.x + w.player.x) / 2, (a.y + w.player.y) / 2];
    w.spawnProjectile({
      team: 'hero', ownerId: w.player.id, kind: 'pulse', x, y, vx: 1, vy: 1, life: 1, radius: 5, damage: HOOK.hull, pierceLeft: 0, homing: 0, targetId: null,
      splash: 0, chain: 0, chainRange: 0, knockback: 0, spin: 0, stagger: 0,
    });
    run(w, DT * 2);
    expect(cut).toBe(true);
    expect(a.grip).toBeNull();
  });

  it('lets go by itself, and only one cable holds a ship', () => {
    const w = space();
    const [a, b] = [add(w, 'hookjaw', 380), add(w, 'hookjaw', -380)];
    hookOn(w, a, w.player);
    hookOn(w, b, w.player);
    expect(b.grip).toBeNull();
    expect(until(w, () => a.grip === null)).toBeLessThan(HOOK.hold + 0.1);
  });
});

describe('Snatcher', () => {
  it('steals what lies about, never repairs, and gives it all back', () => {
    const w = space();
    const a = add(w, 'snatcher', 700);
    w.drops.push({ id: w.newId(), kind: 'rapidFire', x: 800, y: 0, life: 60 }, { id: w.newId(), kind: 'repair', x: 720, y: 60, life: 60 });
    w.hazards.add('turret', { x: 900, y: 0 });
    until(w, () => a.cargo.length === 2);
    expect(a.cargo).toEqual(['rapidFire', 'turret']);
    expect(w.drops.map((d) => d.kind)).toEqual(['repair']);
    killAlien(w, a, null);
    expect(w.drops.map((d) => d.kind)).toContain('rapidFire');
    expect(w.hazards.devices.map((d) => d.kind)).toEqual(['turret']);
  });
});

describe('Slinger', () => {
  it('throws a rock that hurts, unless it is shot first', () => {
    const w = space();
    w.hazards.harm = 1;
    const a = add(w, 'slinger', 460);
    until(w, () => a.grip !== null);
    until(w, () => a.grip === null);
    until(w, () => w.player.hull < w.player.maxHull, 3);
    expect(w.player.maxHull - w.player.hull).toBeCloseTo(ALIENS.slinger.damage);

    a.attackTimer = 0;
    until(w, () => a.grip !== null);
    w.hazards.rocks.length = 0;
    run(w, DT * 2);
    expect(a.grip).toBeNull();
    expect(a.attackTimer).toBeGreaterThan(1);
  });
});

describe('Welder', () => {
  it('protects a friend with a beam that burns whoever crosses it', () => {
    const w = space();
    const friend = add(w, 'ripper', 300, 0, { speed: 0, damage: 1, attackCooldown: 99 });
    friend.attackTimer = 99;
    const welder = add(w, 'welder', 300, 400, { speed: 0 });
    run(w, 0.2);
    expect(hit(w, friend, 0)).toBeCloseTo(10 * BEAM.leak);
    const hull = w.player.hull;
    Object.assign(w.player, { x: 300, y: 200 });
    run(w, 0.1);
    expect(w.player.hull).toBeLessThan(hull);
    killAlien(w, welder, w.player.id);
    run(w, 0.3);
    expect(hit(w, friend, 0)).toBe(10);
    expect(w.stats.supportKills).toBe(1);
  });
});

describe('Crusher', () => {
  it('can be hurt through its open jaws and hardly anywhere else', () => {
    const w = space();
    const a = add(w, 'crusher', 1200);
    expect(hit(w, a, 0)).toBeCloseTo(10 * JAWS.leak);
    a.x = 500;
    until(w, () => jawsOpen(a));
    expect(jawsOpen(a)).toBe(true);
    expect(hit(w, a, 0)).toBeCloseTo(10 * JAWS.inside);
    expect(hit(w, a, 5000)).toBeCloseTo(10 * JAWS.leak);
  });

  it('pulls a ship in, and chokes on a fuel pod', () => {
    const w = space();
    const a = add(w, 'crusher', 520, 0, { speed: 0 });
    until(w, () => jawsOpen(a));
    run(w, 0.8);
    expect(w.player.x).toBeGreaterThan(20);
    const before = a.hull;
    let ate = 0;
    w.bus.on('swallowed', () => ate++);
    w.hazards.add('fuel', { x: a.x - 130, y: a.y }, { vx: 0, vy: 0 });
    until(w, () => ate > 0, 2);
    expect(ate).toBe(1);
    expect(before - a.hull).toBeGreaterThanOrEqual(a.maxHull * JAWS.pod - 1);
    expect(jawsOpen(a)).toBe(false);
  });
});
