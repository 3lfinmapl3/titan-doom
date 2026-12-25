/** The scenery's rules: the same for the player, the wingmen and the aliens. */
import { describe, expect, it } from 'vitest';
import { ALIENS, type AlienId } from '../src/config/aliens';
import { FUEL, LEVEL_TERRITORY, MAX_DEVICES, ROCK, TERRITORIES, WELL, WIRE } from '../src/config/hazards';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import { explode } from '../src/sim/combat';
import type { Alien, Projectile } from '../src/sim/types';
import { World } from '../src/sim/World';

const DT = 1 / 60;
const STILL = { moveX: 0, moveY: 0, fire: false };

function space(opts: { hazards?: boolean; level?: number; seed?: number } = {}): World {
  const world = new World({
    leadShip: 'falcon', squad: ['hammer'], level: opts.level ?? 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(),
    tech: 0, now: 0, seed: opts.seed ?? 4, hazards: opts.hazards ?? false, scripted: !opts.hazards,
  });
  world.hazards.harm = 1;
  return world;
}

function run(world: World, seconds: number, intent = STILL): void {
  for (let t = 0; t < seconds; t += DT) {
    const p = world.player;
    world.step({ dt: DT, intent, view: { x: p.x - 1100, y: p.y - 540, width: 2200, height: 1080 } });
  }
}

const alien = (world: World, id: AlienId, x: number, y: number): Alien => world.spawnAlien(ALIENS[id], x, y, { waveId: null, warping: false });
const shot = (world: World, over: Partial<Projectile>): Projectile => world.spawnProjectile({
  team: 'hero', kind: 'pulse', x: 0, y: 0, vx: 900, vy: 0, life: 2, radius: 6, damage: 10, pierceLeft: 0, homing: 0, targetId: null,
  splash: 0, chain: 0, chainRange: 0, knockback: 0, spin: 0, stagger: 0, ...over,
});
const still = { vx: 0, vy: 0, spin: 0 };

describe('rocks', () => {
  it('shield from shots of either side', () => {
    const world = space();
    world.hazards.addRock({ x: 300, y: 0, radius: 90, ...still });
    const enemy = shot(world, { team: 'alien', kind: 'laser', x: 700, y: 0, vx: -900, damage: 20 });
    run(world, 1);
    expect(enemy.life).toBeLessThanOrEqual(0);
    expect(world.player.hull).toBe(world.player.maxHull);
  });

  it('shrug off weak shots, and break into fragments under strong ones', () => {
    const world = space();
    const rock = world.hazards.addRock({ x: 300, y: 0, radius: 90, ...still });
    shot(world, { x: 100, damage: 10 });
    run(world, 0.3);
    expect(rock.maxHull - rock.hull).toBeCloseTo(10 * ROCK.leak);
    shot(world, { x: 100, damage: 400, ownerId: world.player.id });
    run(world, 0.3);
    expect(world.hazards.rocks).not.toContain(rock);
    expect(world.hazards.rocks.length).toBeGreaterThanOrEqual(2);
    expect(world.hazards.rocks.every((r) => r.thrownBy === world.player.id && r.radius < 60)).toBe(true);
  });

  it('hurt the player and aliens that fly into them, but not heavy ones', () => {
    const world = space();
    world.hazards.addRock({ x: 160, y: 0, radius: 80, ...still });
    world.player.vx = 400;
    run(world, 0.5);
    expect(world.player.hull).toBeLessThan(world.player.maxHull);
    expect(world.hazards.bumps).toBe(1);

    const other = space();
    other.hazards.addRock({ x: 900, y: 0, radius: 80, ...still });
    const stinger = alien(other, 'stinger', 780, 0);
    stinger.vx = 600;
    run(other, 0.2);
    expect(stinger.hull).toBeLessThan(stinger.maxHull);

    const third = space();
    const rock = third.hazards.addRock({ x: 900, y: 0, radius: 60, ...still });
    const tank = alien(third, 'juggernaut', 860, 0);
    run(third, 0.1);
    expect(tank.hull).toBe(tank.maxHull);
    expect(third.hazards.rocks).not.toContain(rock);
  });

  it('become weapons when a blast throws them, with extra EXP for the kill', () => {
    const world = space();
    world.hazards.addRock({ x: 600, y: 0, radius: 60, ...still });
    const spawn = alien(world, 'spawn', 760, 0);
    run(world, DT);
    explode(world, 540, 0, 90, 1, 0, true, world.player.id);
    run(world, 0.6);
    expect(spawn.alive).toBe(false);
    expect(world.stats.trapKills).toBe(1);
    expect(world.hazards.kills).toBe(1);
  });
});

describe('devices', () => {
  it('fuel pods go off when shot and set each other off', () => {
    const world = space();
    const { hazards } = world;
    hazards.add('fuel', { x: 700, y: 0 }, { angle: 0 });
    hazards.add('fuel', { x: 700 + FUEL.blast * 0.8, y: 0 });
    for (const d of hazards.devices) d.vx = d.vy = 0;
    const drone = alien(world, 'drone', 760, 60);
    shot(world, { x: 500, damage: 30, ownerId: world.player.id });
    run(world, 1);
    expect(hazards.devices).toHaveLength(0);
    expect(drone.alive).toBe(false);
  });

  it('mines go off for aliens too', () => {
    const world = space();
    world.hazards.add('mine', { x: 900, y: 0 });
    const stinger = alien(world, 'stinger', 880, 0);
    run(world, 0.7);
    expect(stinger.alive).toBe(false);
    expect(world.hazards.tripped).toBe(0);
    expect(world.player.hull).toBe(world.player.maxHull);
  });

  it('wires stun whoever crosses, then need a moment', () => {
    const world = space();
    const a = world.hazards.add('wire', { x: 900, y: -100 });
    Object.assign(a.partner!, { x: 900, y: 100 });
    const splitter = alien(world, 'splitter', 900, 0);
    run(world, DT);
    expect(splitter.hull).toBeCloseTo(splitter.maxHull - WIRE.alienDamage);
    expect(splitter.stagger).toBeGreaterThan(0.5);
    run(world, 0.5);
    expect(splitter.hull).toBeCloseTo(splitter.maxHull - WIRE.alienDamage);
  });

  it('wells bend shots and pull ships in', () => {
    const world = space();
    world.hazards.add('well', { x: 300, y: 200 });
    const p = shot(world, { x: 0, y: 0, vx: 500 });
    world.player.x = 300 - WELL.radius * 0.7;
    world.player.y = 200;
    run(world, 0.5);
    expect(p.vy).toBeGreaterThan(50);
    expect(world.player.x).toBeGreaterThan(300 - WELL.radius * 0.7 + 15);
  });

  it('turrets fight for whoever touched them last', () => {
    const world = space();
    const t = world.hazards.add('turret', { x: 60, y: 0 });
    const drone = alien(world, 'drone', 420, 0);
    run(world, 0.5);
    expect(t.side).toBe('hero');
    expect(drone.hull).toBeLessThan(drone.maxHull);
    world.player.x = -900;
    drone.x = t.x + 10;
    drone.y = t.y;
    run(world, DT);
    expect(t.side).toBe('alien');
  });
});

describe('a battle with scenery', () => {
  it('keeps space clean enough to fight in, and changes with the territory', () => {
    const world = space({ hazards: true, level: 4 });
    let rocks = 0;
    let devices = 0;
    world.player.guard = 999;
    for (let i = 0; i < 60; i++) {
      run(world, 1, { moveX: Math.cos(i / 6), moveY: Math.sin(i / 6), fire: true });
      rocks = Math.max(rocks, world.hazards.rocks.length);
      devices = Math.max(devices, world.hazards.devices.filter((d) => !d.partner || d.id < d.partner.id).length);
    }
    expect(world.hazards.territory).toBe(LEVEL_TERRITORY[3]);
    expect(rocks).toBeGreaterThan(4);
    expect(rocks).toBeLessThan(TERRITORIES.yard.calm + 16);
    expect(devices).toBeGreaterThan(0);
    expect(devices).toBeLessThanOrEqual(MAX_DEVICES);
  });

  it('sends a comet at a pilot who parks', () => {
    const world = space({ hazards: true });
    world.player.guard = 99;
    let comet = false;
    for (let i = 0; i < 8 && !comet; i++) {
      run(world, 1);
      comet = world.hazards.rocks.some((r) => r.comet);
    }
    expect(comet).toBe(true);
  });

  it('leaves battles without scenery alone', () => {
    const world = space();
    run(world, 5);
    expect(world.hazards.active).toBe(false);
  });
});
