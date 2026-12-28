import { describe, expect, it } from 'vitest';
import { SELL_REFUND, upgradeCost, WING_PRICES } from '../src/config/economy';
import { SHIPS } from '../src/config/ships';
import {
  buyPowerUp, buyShip, buyWing, canLaunch, launchLineup, packSupply, removeShip, rename, sell, setLead, shipDefFor, toggleSquad,
  unpackSupply, upgrade, wingPrice,
} from '../src/meta/fleet';
import { defaultProfile, isProfile } from '../src/platform/profile';
import { World } from '../src/sim/World';

const rich = () => {
  const p = defaultProfile();
  p.exp = 100_000;
  p.tech = 100;
  return p;
};

describe('store', () => {
  it('a new pilot can claim the free Falcon, which becomes lead', () => {
    const p = defaultProfile();
    expect(canLaunch(p).ok).toBe(false);
    expect(buyShip(p, 'falcon').ok).toBe(true);
    expect(p.lineup.lead).toBe(p.fleet[0]!.uid);
    expect(canLaunch(p).ok).toBe(true);
    expect(buyShip(p, 'falcon').ok).toBe(false); // one of each
    expect(buyShip(p, 'hammer').ok).toBe(false); // can't afford
    expect(isProfile(p)).toBe(true);
  });

  it('owns every type once, and flies with as many as it has bought places for', () => {
    const p = rich();
    for (const id of ['falcon', 'hammer', 'viper', 'lancer', 'hornet', 'tempest'] as const) expect(buyShip(p, id).ok).toBe(true);
    expect(buyShip(p, 'viper').ok).toBe(false);
    expect(p.lineup.squad).toHaveLength(0);
    expect(toggleSquad(p, p.fleet[1]!).ok).toBe(false);
    for (const [i, cost] of WING_PRICES.entries()) {
      const before = p.exp;
      expect(wingPrice(p)).toBe(cost);
      expect(buyWing(p).ok).toBe(true);
      expect(before - p.exp).toBe(cost);
      expect(p.lineup.squad).toHaveLength(i + 1); // someone in reserve takes it at once
    }
    expect(buyWing(p).ok).toBe(false);
    expect(isProfile(p)).toBe(true);
  });

  it('power-ups go to stock and pack up to three', () => {
    const p = rich();
    for (let i = 0; i < 4; i++) buyPowerUp(p, 'rapidFire');
    expect(p.stock.rapidFire).toBe(4);
    for (let i = 0; i < 4; i++) packSupply(p, 'rapidFire');
    expect(p.supply).toHaveLength(3);
    expect(p.stock.rapidFire).toBe(1);
    unpackSupply(p, 0);
    expect(p.supply).toHaveLength(2);
    expect(p.stock.rapidFire).toBe(2);
  });
});

describe('fleet', () => {
  it('upgrades cost EXP and Alien Tech and raise hull and damage', () => {
    const p = rich();
    buyShip(p, 'hammer');
    const s = p.fleet[0]!;
    const c = upgradeCost('hammer', 0);
    const exp = p.exp;
    expect(upgrade(p, s).ok).toBe(true);
    expect(exp - p.exp).toBe(c.exp);
    const def = shipDefFor(s);
    expect(def.hull).toBeGreaterThan(SHIPS.hammer.hull);
    expect(def.weapon.damage).toBeGreaterThan(SHIPS.hammer.weapon.damage);
    expect(def.tier).toBe(1);
    upgrade(p, s);
    upgrade(p, s);
    expect(upgrade(p, s).ok).toBe(false); // max tier
  });

  it('a new lead ship sends the old one to the squad, if there is a place', () => {
    const p = rich();
    buyShip(p, 'falcon');
    buyShip(p, 'hammer');
    const [falcon, hammer] = p.fleet;
    expect(setLead(p, hammer!).ok).toBe(true);
    expect(p.lineup.squad).toHaveLength(0);
    buyWing(p);
    expect(p.lineup.squad).toEqual([falcon!.uid]);
    expect(setLead(p, falcon!).ok).toBe(true);
    expect(p.lineup.squad).toEqual([hammer!.uid]);
  });

  it('sells for 75%, refuses to sell the last ship, and lost ships leave the lineup', () => {
    const p = rich();
    buyShip(p, 'falcon');
    buyShip(p, 'lancer');
    const lancer = p.fleet[1]!;
    const exp = p.exp;
    expect(sell(p, lancer).ok).toBe(true);
    expect(p.exp - exp).toBe(Math.floor(SHIPS.lancer.price * SELL_REFUND));
    expect(sell(p, p.fleet[0]!).ok).toBe(false);
    buyShip(p, 'viper');
    const lead = p.lineup.lead!;
    removeShip(p, lead);
    expect(p.lineup.lead).toBe(p.fleet[0]!.uid);
  });

  it('renames safely', () => {
    const p = rich();
    buyShip(p, 'falcon');
    const s = p.fleet[0]!;
    expect(rename(s, '  red   five ').ok).toBe(true);
    expect(s.name).toBe('RED FIVE');
    expect(rename(s, '<script>').ok).toBe(false);
    expect(s.name).toBe('RED FIVE');
  });

  it('the lineup becomes the battle squad with tiers and names', () => {
    const p = rich();
    buyShip(p, 'falcon');
    buyWing(p);
    buyShip(p, 'tempest');
    upgrade(p, p.fleet[1]!);
    rename(p.fleet[1]!, 'STORMY');
    const lineup = launchLineup(p)!;
    const entry = (s: typeof lineup.lead) => ({ def: shipDefFor(s), fleetUid: s.uid });
    const w2 = new World({
      leadShip: entry(lineup.lead), squad: lineup.squad.map(entry), level: 1, mode: 'adaptive', emergencyCalls: true,
      skill: p.skill, tech: 0, now: 0, seed: 1,
    });
    const tempest = w2.ships.find((s) => s.def.id === 'tempest')!;
    expect(tempest.def.name).toBe('STORMY');
    expect(tempest.def.tier).toBe(1);
    expect(tempest.fleetUid).toBe(p.fleet[1]!.uid);
  });
});
