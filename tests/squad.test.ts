import { describe, expect, it } from 'vitest';
import { COMMS_RANGE } from '../src/config/arena';
import { COMMAND_CALL_COST, FREE_REVIVES } from '../src/config/squad';
import { ALIENS } from '../src/config/aliens';
import { damageShip } from '../src/sim/combat';
import { playersOwn } from '../src/sim/systems/drops';
import { idle, makeWorld, run, viewAround } from './helpers';

describe('squad command', () => {
  it('calling a companion costs meter, flies it in, and send back docks it', () => {
    const world = makeWorld({ squad: ['hammer'] });
    const hammer = world.ships.find((s) => s.def.id === 'hammer')!;
    const before = world.squad.meter;
    world.callIn(hammer.id);
    run(world, 0.1);
    expect(hammer.status).toBe('inbound');
    expect(world.squad.meter).toBe(before - COMMAND_CALL_COST);
    run(world, 3);
    expect(hammer.status).toBe('active');
    world.sendBack(hammer.id);
    run(world, 2.5);
    expect(hammer.status).toBe('docked');
  });

  it('a sent-back ship outruns the player and only docks once off-screen', () => {
    const world = makeWorld({ squad: ['hammer'] });
    const hammer = world.ships.find((s) => s.def.id === 'hammer')!;
    world.callIn(hammer.id);
    run(world, 3);
    world.sendBack(hammer.id);
    run(world, 1 / 60);
    expect(hammer.status).toBe('returning');
    const fastest = Math.max(...world.ships.map((s) => s.def.speed));
    let topSpeed = 0;
    for (let i = 0; i < 240 && hammer.status === 'returning'; i++) {
      const view = viewAround(world);
      world.step({ dt: 1 / 60, intent: idle, view });
      topSpeed = Math.max(topSpeed, Math.hypot(hammer.vx, hammer.vy));
      if (hammer.status === 'returning') continue;
      // Docked this step: it must have been outside the view when it vanished.
      const inside = hammer.x > view.x && hammer.x < view.x + view.width && hammer.y > view.y && hammer.y < view.y + view.height;
      expect(inside).toBe(false);
    }
    expect(hammer.status).toBe('docked');
    expect(topSpeed).toBeGreaterThan(fastest * 2);
  });

  it('refuses a call without enough meter', () => {
    const world = makeWorld({ squad: ['hammer'] });
    world.squad.meter = 5;
    const hammer = world.ships.find((s) => s.def.id === 'hammer')!;
    world.callIn(hammer.id);
    run(world, 0.1);
    expect(hammer.status).toBe('docked');
  });

  it('emergency calls one ship at 15% and all at 5%, and locks send back', () => {
    const world = makeWorld({ squad: ['hammer', 'viper', 'lancer'], mode: 'learner' });
    world.squad.meter = 0; // emergency calls are free
    world.player.hull = world.player.maxHull * 0.14;
    run(world, 0.1);
    const out = () => world.ships.filter((s) => s !== world.player && s.status !== 'docked').length;
    expect(out()).toBe(1);
    expect(world.squad.sendBackLocked).toBe(true);
    world.player.hull = world.player.maxHull * 0.04;
    run(world, 0.1);
    expect(out()).toBe(3);
    world.sendBackAllCompanions();
    run(world, 0.1);
    expect(world.ships.filter((s) => s.status === 'returning').length).toBe(0);
    world.player.hull = world.player.maxHull * 0.6;
    run(world, 0.1);
    expect(world.squad.sendBackLocked).toBe(false);
  });

  it('commander mode never auto-calls', () => {
    const world = makeWorld({ squad: ['hammer'], mode: 'commander' });
    world.player.hull = world.player.maxHull * 0.04;
    run(world, 0.2);
    expect(world.ships[1]!.status).toBe('docked');
  });

  it('lieutenant mode auto-calls once per level', () => {
    const world = makeWorld({ squad: ['hammer', 'viper'], mode: 'lieutenant' });
    world.player.hull = world.player.maxHull * 0.14;
    run(world, 0.1);
    expect(world.squad.emergenciesThisLevel).toBe(1);
    world.player.hull = world.player.maxHull * 0.9; // recover, re-arms
    run(world, 0.1);
    world.player.hull = world.player.maxHull * 0.14;
    run(world, 0.1);
    expect(world.squad.emergenciesThisLevel).toBe(1);
  });
});

describe('revives, takeover and scrapping', () => {
  const down = (world: ReturnType<typeof makeWorld>) => {
    world.player.shield = 0;
    damageShip(world, world.player, 9999);
  };

  it('asks on every death: free revives first, then 10, 20, 40 Alien Tech', () => {
    const world = makeWorld({ squad: ['hammer'], tech: 35 });
    const costs: number[] = [];
    for (let i = 0; i < FREE_REVIVES + 2; i++) {
      down(world);
      costs.push(world.revive.decision!.cost);
      expect(world.chooseRevive()).toBe(true);
      run(world, 1.5);
      expect(world.player.status).toBe('active');
    }
    expect(costs).toEqual([0, 0, 0, 10, 20]);
    expect(world.tech).toBe(5);
    expect(world.stats.techSpent).toBe(30);
    down(world);
    expect(world.revive.decision).toMatchObject({ cost: 40, canRevive: false, canTakeOver: true });
    expect(world.chooseRevive()).toBe(false);
  });

  it('fails at once when there is nothing left to choose', () => {
    const world = makeWorld();
    world.revive.freeLeft = 0;
    down(world);
    expect(world.outcome).toBe('lost');
  });

  it('a revive lands away from the enemies, in range, under control and protected', () => {
    for (const [x, y] of [[0, 0], [2300, 0], [-1500, 1700]] as const) {
      const world = makeWorld();
      Object.assign(world.player, { x, y });
      for (let i = 0; i < 12; i++) {
        world.spawnAlien(ALIENS.drone, x + Math.cos(i) * 350, y + Math.sin(i) * 350, { waveId: null, warping: false });
      }
      down(world);
      world.chooseRevive();
      for (let i = 0; i < 90 && world.player.status !== 'active'; i++) run(world, 1 / 60);
      const p = world.player;
      expect(p.status).toBe('active');
      expect(Math.hypot(p.x, p.y)).toBeLessThan(COMMS_RANGE);
      for (const a of world.aliens) expect(Math.hypot(a.x - p.x, a.y - p.y)).toBeGreaterThan(700);
      const hull = p.hull;
      damageShip(world, p, 50);
      expect(p.hull).toBe(hull);
      const before = p.x;
      run(world, 0.5, { moveX: 1, moveY: 0, fire: false });
      expect(p.x).toBeGreaterThan(before);
      run(world, 0.2, { ...idle, fire: true });
      expect(p.shield).toBe(0);
    }
  });

  it('lists wingmen by Mk level, then health, and leads with the chosen one at its current hull', () => {
    const world = makeWorld({ squad: ['lancer', 'viper', 'tempest', 'hornet'] });
    const [lancer, viper, tempest, hornet] = world.ships.slice(1) as [typeof world.player, typeof world.player, typeof world.player, typeof world.player];
    lancer.def = { ...lancer.def, tier: 2 };
    lancer.hull = lancer.maxHull * 0.3;
    viper.hull = viper.maxHull * 0.5;
    hornet.status = 'wrecked';
    down(world);
    expect(world.takeOverList().map((s) => s.def.id)).toEqual(['lancer', 'tempest', 'viper']);
    expect(world.chooseTakeOver(hornet.id)).toBe(false);
    expect(world.chooseTakeOver(lancer.id)).toBe(true);
    expect(world.player).toBe(lancer);
    expect(lancer.status).toBe('active');
    expect(lancer.hull / lancer.maxHull).toBeCloseTo(0.3, 1);
    expect(tempest.status).toBe('docked');
  });

  it('walking out of a level counts as a failure', () => {
    const world = makeWorld();
    run(world, 5);
    world.forfeit();
    expect(world.outcome).toBe('lost');
    expect(world.result!.report.outcome).toBe('forfeit');
    expect(world.director.record.failures).toBe(1);
    expect(world.director.record.rank.form).toHaveLength(1);
  });

  it('a ship lost out of comms range is scrapped and the strongest companion takes over', () => {
    const world = makeWorld({ squad: ['viper', 'tempest'] });
    const falcon = world.player;
    falcon.x = 5000;
    run(world, 11);
    expect(falcon.status).toBe('scrapped');
    expect(world.player.def.id).toBe('tempest');
    expect(world.revive.freeLeft).toBe(FREE_REVIVES); // revives untouched
  });

  it('losing the last ship out of range fails the mission', () => {
    const world = makeWorld();
    world.player.x = 5000;
    run(world, 11);
    expect(world.outcome).toBe('lost');
  });
});

describe('a wingman and what lies about', () => {
  function repairAt(away: number, hull: number): { taken: boolean; from: number } {
    const world = makeWorld({ squad: ['hammer'], seed: 5 });
    const hammer = world.ships.find((s) => s.def.id === 'hammer')!;
    world.callIn(hammer.id);
    run(world, 3);
    const p = world.player;
    const place = { x: p.x + away, y: p.y };
    Object.assign(hammer, { x: p.x + 500, y: p.y, vx: 0, vy: 0, hull: hammer.maxHull * hull });
    world.drops.push({ id: world.newId(), kind: 'repair', ...place, life: 99 });
    for (let t = 0; t < 4; t += 1 / 60) {
      // Nobody shoots: this is only about where she flies.
      world.aliens.length = world.projectiles.length = 0;
      hammer.hull = Math.min(hammer.hull, hammer.maxHull * hull);
      world.step({ dt: 1 / 60, intent: idle, view: viewAround(world) });
    }
    return { taken: !world.drops.some((d) => d.kind === 'repair'), from: Math.hypot(hammer.x - p.x, hammer.y - p.y) };
  }

  it('goes for a repair when it is hurt, and only then', () => {
    expect([repairAt(830, 0.5).taken, repairAt(830, 1).taken]).toEqual([true, false]);
  });

  it('does not wait in front of one that lies too far from the player', () => {
    const { taken, from } = repairAt(1050, 0.5);
    expect(taken).toBe(false);
    expect(from).toBeLessThan(450);
  });

  it('leaves alone what lies near the player', () => {
    const world = makeWorld();
    const p = world.player;
    expect(playersOwn(world, { x: p.x + 200, y: p.y })).toBe(true);
    expect(playersOwn(world, { x: p.x + 1500, y: p.y })).toBe(false);
  });
});
