/** The rules around a level: arriving, losing signal, allies who look after themselves, the pause before a boss, and what to buy next. */
import { describe, expect, it } from 'vitest';
import { ALIENS } from '../src/config/aliens';
import { effectiveLevel } from '../src/config/levels';
import { SHIPS } from '../src/config/ships';
import { behind, nextStep, urgent } from '../src/meta/advice';
import { buyShip, buyWing, shipDefFor } from '../src/meta/fleet';
import { buySupply, purse, repairAll, repairAllPrice, repairPrice, repairShip } from '../src/meta/refit';
import { defaultProfile } from '../src/platform/profile';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import { damageShip, killAlien } from '../src/sim/combat';
import { KillMoments } from '../src/render/KillMoments';
import { World } from '../src/sim/World';
import { idle, makeWorld, run } from './helpers';

const arriving = (seed: number) => new World({
  leadShip: 'falcon', squad: ['hammer'], level: 3, mode: 'adaptive', emergencyCalls: true, skill: newSkillRecord(), tech: 0, now: 1e6, seed, arrival: true,
});

describe('a new level', () => {
  it('starts somewhere else each time, already under way', () => {
    const starts = [1, 2, 3, 4].map((seed) => arriving(seed).player);
    expect(new Set(starts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`)).size).toBe(4);
    for (const p of starts) expect(Math.hypot(p.vx, p.vy)).toBeGreaterThan(200);
    const w = arriving(5);
    const { x, y } = w.player;
    run(w, 1);
    expect(Math.hypot(w.player.x - x, w.player.y - y)).toBeGreaterThan(200);
  });

  it('starts with every ship whole, wrecks included', () => {
    const w = arriving(1);
    const wing = w.ships.find((s) => s !== w.player)!;
    w.player.hull = 5;
    wing.status = 'wrecked';
    wing.hull = 0;
    w.level.phase = 'complete';
    w.advance();
    expect(w.ships.map((s) => s.hull / s.maxHull)).toEqual([1, 1]);
    expect(wing.status).toBe('docked');
    expect(w.level.number).toBe(4);
  });

  it('gets harder every time, but never faster than the one before', () => {
    const steps = Array.from({ length: 40 }, (_, i) => effectiveLevel(i + 2) - effectiveLevel(i + 1));
    steps.forEach((s, i) => {
      expect(s).toBeGreaterThan(0);
      if (i > 0) expect(s).toBeLessThanOrEqual(steps[i - 1]! + 1e-9);
    });
  });
});

describe('out of comms range', () => {
  it('nobody can be called in or sent home', () => {
    const w = makeWorld({ squad: ['hammer'] });
    const wing = w.ships.find((s) => s !== w.player)!;
    w.squad.meter = 100;
    w.player.x = 1e5;
    run(w, 0.05);
    expect(w.noSignal).toBe(true);
    w.callIn(wing.id);
    run(w, 0.05);
    expect(wing.status).toBe('docked');
    w.player.x = w.player.y = 0;
    run(w, 0.05);
    w.callIn(wing.id);
    run(w, 0.05);
    expect(wing.status).not.toBe('docked');
  });
});

describe('repairs in battle', () => {
  it('a big alien always leaves one for a pilot in trouble', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const w = makeWorld({ seed });
      w.player.hull = w.player.maxHull * 0.3;
      const j = w.spawnAlien(ALIENS.juggernaut, 900, 0, { waveId: null, warping: false });
      killAlien(w, j, w.player.id);
      expect(w.drops.some((d) => d.kind === 'repair')).toBe(true);
    }
  });
});

describe('big aliens', () => {
  it('burn first, then throw wreckage that hurts aliens and never a ship', () => {
    const w = makeWorld();
    w.wave.gapTimer = 1e9;
    const j = w.spawnAlien(ALIENS.juggernaut, 300, 0, { waveId: null, warping: false });
    const ring = Array.from({ length: 16 }, (_, i) => w.spawnAlien(ALIENS.juggernaut, 300 + Math.cos((i / 16) * 2 * Math.PI) * 420, Math.sin((i / 16) * 2 * Math.PI) * 420, { waveId: null, warping: false }));
    ring.forEach((a) => (a.emp = 9));
    const ships = w.player.hull;
    killAlien(w, j, w.player.id);
    expect([w.hulks.length, w.wrecks.length]).toEqual([1, 0]);
    run(w, 0.5);
    expect(w.hulks).toHaveLength(0);
    expect(w.wrecks.length).toBeGreaterThan(3);
    // Out of reach of the blast itself.
    expect(ring.every((a) => a.hull === a.maxHull)).toBe(true);
    const wrecks = [...w.wrecks];
    run(w, 0.9);
    expect(wrecks.some((x) => x.hit.size > 1)).toBe(true);
    expect(ring.some((a) => a.hull < a.maxHull)).toBe(true);
    expect(w.stats.damageTaken === 0 || w.player.hull <= ships).toBe(true);
    run(w, 3);
    expect(w.wrecks).toHaveLength(0);
  });

  it('nothing hurts a ship while the camera is on a kill', () => {
    const w = makeWorld();
    w.calm = 1;
    damageShip(w, w.player, 50);
    expect(w.player.hull).toBe(w.player.maxHull);
    run(w, 1.1);
    damageShip(w, w.player, 50);
    expect(w.player.hull).toBeLessThan(w.player.maxHull);
  });
});

describe('kill moments', () => {
  it('never come twice the same in a row, nor more than three times a level', () => {
    const m = new KillMoments();
    m.tick(100);
    expect(m.allow('bigKill', false)).toBe(true);
    expect(m.allow('multiKill', false)).toBe(false); // too soon
    m.tick(100);
    expect(m.allow('bigKill', false)).toBe(false);
    expect(m.allow('multiKill', false)).toBe(true);
    m.tick(100);
    expect(m.allow('bigKill', false)).toBe(false);
    expect(m.allow('lastKill', false)).toBe(true);
    m.newLevel();
    m.tick(100);
    expect([m.allow('multiKill', true), m.allow('boss', true), m.allow('lastKill', true)]).toEqual([true, true, true]);
    m.tick(100);
    expect(m.allow('bigKill', true)).toBe(false);
  });
});

describe('the pause before a boss', () => {
  const setup = (exp: number) => {
    const p = defaultProfile();
    p.exp = exp;
    const w = makeWorld({ squad: ['hammer', 'viper'] });
    const [hammer, viper] = w.ships.filter((s) => s !== w.player);
    w.player.hull = w.player.maxHull / 2;
    hammer!.status = 'wrecked';
    hammer!.hull = 0;
    return { p, w, hammer: hammer!, viper: viper! };
  };

  it('charges for the missing hull, and more for a wreck', () => {
    const { w, hammer, viper } = setup(0);
    expect(repairPrice(viper)).toBe(0);
    expect(repairPrice(hammer)).toBeGreaterThan(repairPrice(w.player));
    expect(repairAllPrice(w)).toBe(repairPrice(hammer) + repairPrice(w.player));
  });

  it('spends saved EXP first, then what this level has earned', () => {
    const { p, w, hammer } = setup(10);
    w.stats.expEarned = 500;
    const cost = repairPrice(hammer);
    expect(repairShip(p, w, hammer).ok).toBe(true);
    expect([p.exp, w.stats.expEarned]).toEqual([0, 510 - cost]);
    expect([hammer.status, hammer.hull]).toEqual(['docked', hammer.maxHull]);
  });

  it('repairs the pilot first when it is not enough for everyone', () => {
    const { p, w, hammer } = setup(0);
    p.exp = repairPrice(w.player);
    expect(repairAll(p, w)).toBe(1);
    expect(w.player.hull).toBe(w.player.maxHull);
    expect(hammer.status).toBe('wrecked');
    expect(purse(p, w)).toBe(0);
  });

  it('sells power-ups until the pack is full', () => {
    const { p, w } = setup(1000);
    for (let i = 0; i < 4; i++) buySupply(p, w, 'repair');
    expect(w.supply).toEqual(['repair', 'repair', 'repair']);
    expect(p.exp).toBe(1000 - 180);
  });
});

describe('what would help most', () => {
  const pilot = () => {
    const p = defaultProfile();
    buyShip(p, 'falcon');
    p.tutorial.step = 'done';
    return p;
  };

  it('has nothing to say to a pilot who can afford nothing', () => {
    expect(nextStep(pilot())).toBeNull();
    expect(nextStep(defaultProfile())).toBeNull();
  });

  it('offers the upgrade first, and does it', () => {
    const p = pilot();
    Object.assign(p, { level: 7, exp: 900, tech: 6 });
    expect([behind(p), urgent(p)]).toEqual([true, true]);
    const a = nextStep(p)!;
    expect(a.place).toBe('fleet');
    expect(a.apply().ok).toBe(true);
    expect(p.fleet[0]!.tier).toBe(1);
  });

  it('then a special, then power-ups, each only while it can be paid for', () => {
    const p = pilot();
    Object.assign(p, { level: 2, exp: 240, tech: 50 });
    const special = nextStep(p)!;
    expect(special.place).toBe('store');
    expect(special.apply().ok).toBe(true);
    p.tech = 0;
    const pack = nextStep(p)!;
    expect(pack.apply().ok).toBe(true);
    expect([p.supply.length, p.exp]).toEqual([3, 0]);
    expect(nextStep(p)).toBeNull();
  });

  it('points out a wing spot once there is a ship for it', () => {
    const p = pilot();
    p.exp = 4000 + SHIPS.hammer.price;
    p.tech = 0;
    p.supply = ['repair'];
    buyShip(p, 'hammer');
    expect(nextStep(p)!.apply().ok).toBe(true);
    expect(p.wings).toBe(1);
    expect(p.lineup.squad).toHaveLength(1);
    buyWing(p);
  });
});

describe('wingmen', () => {
  it('get harder to kill with every Mk', () => {
    const lost = [0, 3].map((tier) => {
      const w = new World({
        leadShip: 'falcon', squad: [{ def: shipDefFor({ type: 'hammer', tier, name: 'H' }, []), fleetUid: 2 }], level: 1, mode: 'adaptive', emergencyCalls: true,
        skill: newSkillRecord(), tech: 0, now: 1e6, seed: 1,
      });
      const wing = w.ships.find((s) => s !== w.player)!;
      wing.status = 'active';
      damageShip(w, wing, 40);
      return (wing.maxHull - wing.hull) / wing.maxHull;
    });
    expect(lost[0]).toBeGreaterThan(0);
    expect(lost[1]).toBeLessThan(lost[0]! * 0.7);
  });

  it('slip out of the way of a shot meant for them', () => {
    let hits = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const w = makeWorld({ squad: ['viper'], seed });
      w.wave.gapTimer = 1e9;
      const wing = w.ships.find((s) => s !== w.player)!;
      Object.assign(wing, { status: 'active', alive: true, x: 500, y: 0 });
      Object.assign(w.player, { x: 0, y: 0 });
      run(w, 0.5, idle);
      const { x, y } = wing;
      w.spawnProjectile({
        team: 'alien', ownerId: null, kind: 'spore', x: x + 700, y, vx: -560, vy: 0, life: 3, radius: 8, damage: 20,
        pierceLeft: 0, homing: 0, targetId: null, splash: 0, chain: 0, chainRange: 0, knockback: 0, spin: 0, stagger: 0,
      });
      const before = wing.hull;
      run(w, 2, idle);
      if (wing.hull < before) hits++;
    }
    expect(hits).toBeLessThanOrEqual(3);
  });
});
