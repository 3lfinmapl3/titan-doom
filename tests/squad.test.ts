import { describe, expect, it } from 'vitest';
import { COMMAND_CALL_COST, FREE_REVIVES } from '../src/config/squad';
import { damageShip } from '../src/sim/combat';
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
  it('uses free revives first, then asks the player', () => {
    const world = makeWorld({ squad: ['hammer'], tech: 2 });
    for (let i = 0; i < FREE_REVIVES; i++) {
      damageShip(world, world.player, 9999);
      run(world, 5);
      expect(world.player.status).toBe('active');
    }
    damageShip(world, world.player, 9999);
    expect(world.revive.decision).not.toBeNull();
    expect(world.revive.decision!.canPay).toBe(true);
    world.resolveDecision('pay');
    expect(world.tech).toBe(1);
    run(world, 5);
    expect(world.player.status).toBe('active');
  });

  it('take over hands control to the companion', () => {
    const world = makeWorld({ squad: ['lancer'] });
    world.revive.freeLeft = 0;
    damageShip(world, world.player, 9999);
    world.resolveDecision('takeover');
    expect(world.player.def.id).toBe('lancer');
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
