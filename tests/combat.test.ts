import { describe, expect, it } from 'vitest';
import { ALIENS } from '../src/config/aliens';
import { damageAlien, explode, shieldStrength } from '../src/sim/combat';
import { forgeBoss } from '../src/sim/factory';
import type { World } from '../src/sim/World';
import { makeWorld, run } from './helpers';

const hit = (fromX: number, fromY: number, damage = 10) => ({ damage, knockback: 0, spin: 0, stagger: 0, fromX, fromY });
const jugg = (world: World, x = 0, y = 0) => world.spawnAlien(ALIENS.juggernaut, x, y, { waveId: null, warping: false, angle: 0 });

describe('juggernaut shield', () => {
  it('drops 10% strength per 10% hull lost and vanishes at 10% hull', () => {
    const world = makeWorld();
    const j = jugg(world);
    expect(shieldStrength(j)).toBe(1);
    j.hull = j.maxHull * 0.85;
    expect(shieldStrength(j)).toBeCloseTo(0.9);
    j.hull = j.maxHull * 0.5;
    expect(shieldStrength(j)).toBeCloseTo(0.5);
    j.hull = j.maxHull * 0.1;
    expect(shieldStrength(j)).toBe(0);
  });

  it('blocks frontal hits but not hits from behind', () => {
    const world = makeWorld();
    const front = jugg(world, 0, 0); // facing +x
    const back = jugg(world, 0, 1000);
    damageAlien(world, front, hit(200, 0));
    damageAlien(world, back, hit(-200, 1000));
    expect(back.maxHull - back.hull).toBeCloseTo(10);
    expect(front.maxHull - front.hull).toBeLessThan(2);
  });

  it('EMP switches the shield off; Hammer shield-break triples shield damage', () => {
    const world = makeWorld();
    const a = jugg(world, 0, 0);
    const b = jugg(world, 0, 1000);
    const c = jugg(world, 0, 2000);
    damageAlien(world, a, hit(200, 0));
    damageAlien(world, b, { ...hit(200, 1000), shieldBreak: 3 });
    c.emp = 3;
    damageAlien(world, c, hit(200, 2000));
    expect(b.maxHull - b.hull).toBeCloseTo((a.maxHull - a.hull) * 3);
    expect(c.maxHull - c.hull).toBeCloseTo(10);
  });

  it('armed juggernaut detonates when a hero gets close and hurts the hero', () => {
    const world = makeWorld();
    world.player.x = 0;
    world.player.y = 0;
    const j = jugg(world, 600, 0);
    j.hull = j.maxHull * 0.08;
    run(world, 0.1);
    expect(j.armed).toBe(true);
    world.player.x = 520;
    run(world, 0.1);
    expect(j.alive).toBe(false);
    // The hull itself may be whole again: a big alien leaves repairs behind for a hurt pilot.
    expect(world.stats.damageTaken).toBeGreaterThan(0);
  });
});

describe('explosions and status', () => {
  it('alien death blasts hurt aliens but never the player', () => {
    const world = makeWorld();
    const victim = world.spawnAlien(ALIENS.stinger, 50, 0, { waveId: null, warping: false });
    explode(world, 0, 0, 200, 80, 0xffffff, true);
    expect(victim.alive).toBe(false);
    expect(world.player.hull).toBe(world.player.maxHull);
  });

  it('a big alien dying can chain into its neighbours', () => {
    const world = makeWorld();
    const j = jugg(world, 0, 0);
    const near = world.spawnAlien(ALIENS.stinger, 120, 0, { waveId: null, warping: false });
    j.hull = 1;
    damageAlien(world, j, hit(-100, 0, 50));
    expect(j.alive).toBe(false);
    // It burns for a moment before it goes up.
    expect(near.alive).toBe(true);
    run(world, 0.6);
    expect(near.alive).toBe(false);
  });

  it('warping aliens cannot be damaged', () => {
    const world = makeWorld();
    const a = world.spawnAlien(ALIENS.stinger, 0, 0, { waveId: 1, warping: true });
    damageAlien(world, a, hit(-100, 0, 999));
    expect(a.hull).toBe(a.maxHull);
  });

  it('burning aliens cannot be healed by medics', () => {
    const world = makeWorld();
    world.player.x = -3000; // keep the player out of the way
    world.spawnAlien(ALIENS.medic, 0, 0, { waveId: null, warping: false });
    const hurt = world.spawnAlien(ALIENS.splitter, 100, 0, { waveId: null, warping: false });
    hurt.hull = 40;
    hurt.burn = 5;
    hurt.burnDps = 0.001;
    run(world, 1);
    expect(hurt.hull).toBeLessThanOrEqual(40);
  });
});

describe('accuracy stats', () => {
  it('counts each player projectile once, on its first hit', () => {
    const world = makeWorld({ lead: 'hammer' });
    const target = world.spawnAlien(ALIENS.juggernaut, 200, 0, { waveId: null, warping: false, angle: Math.PI });
    target.hull = 99999;
    target.maxHull = 99999;
    run(world, 2, { moveX: 0, moveY: 0, fire: true });
    expect(world.stats.shotsFired).toBeGreaterThan(10);
    expect(world.stats.shotsHit).toBeGreaterThan(0);
    expect(world.stats.shotsHit).toBeLessThanOrEqual(world.stats.shotsFired);
  });
});

describe('heavy shots', () => {
  it('holding FIRE charges the heavy shot and releasing fires it', () => {
    const world = makeWorld({ lead: 'lancer' });
    world.spawnAlien(ALIENS.splitter, 400, 0, { waveId: null, warping: false }).hull = 9999;
    let fired = 0;
    world.bus.on('heavyFired', () => fired++);
    run(world, 1.2, { moveX: 0, moveY: 0, fire: true });
    expect(world.player.charge).toBe(1);
    run(world, 0.05, { moveX: 0, moveY: 0, fire: false });
    expect(fired).toBe(1);
    expect(world.player.heavyCooldown).toBeGreaterThan(0);
  });

  it('breaker round ricochets off big aliens and deals % damage', () => {
    const world = makeWorld({ lead: 'hammer' });
    const a = world.spawnAlien(ALIENS.juggernaut, 300, 0, { waveId: null, warping: false, angle: Math.PI });
    const b = world.spawnAlien(ALIENS.juggernaut, 300, 500, { waveId: null, warping: false, angle: 0 });
    run(world, 1.0, { moveX: 0, moveY: 0, fire: true });
    const hullA = a.hull;
    run(world, 0.05, { moveX: 0, moveY: 0, fire: false });
    run(world, 1.5);
    expect(a.hull).toBeLessThan(hullA - a.maxHull * 0.15);
    expect(b.hull).toBeLessThan(b.maxHull);
  });
});

describe('boss forge', () => {
  it('builds tougher tiers from the same base alien', () => {
    const t0 = forgeBoss('stingerMothership', 0);
    const t2 = forgeBoss('stingerMothership', 2);
    expect(t0.hull).toBeGreaterThan(ALIENS.stinger.hull * 10);
    expect(t2.hull).toBeGreaterThan(t0.hull);
    expect(forgeBoss('motherMedic', 0).damage).toBe(0);
  });
});
