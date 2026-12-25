import { describe, expect, it } from 'vitest';
import { SELL_REFUND, slotCost, upgradeCost } from '../src/config/economy';
import { SHIPS } from '../src/config/ships';
import {
  advise, buyPowerUp, buyShip, buySlot, canLaunch, launchLineup, packSupply, removeShip, rename, repair, sell, setLead,
  shipDefFor, toggleSquad, unpackSupply, upgrade,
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
    expect(buyShip(p, 'falcon').ok).toBe(false); // one free ship at a time
    expect(buyShip(p, 'hammer').ok).toBe(false); // can't afford
    expect(isProfile(p)).toBe(true);
  });

  it('bought ships fill the squad, then reserve; slots cap the fleet', () => {
    const p = rich();
    for (const id of ['falcon', 'hammer', 'viper', 'lancer', 'hornet'] as const) expect(buyShip(p, id).ok).toBe(true);
    expect(p.lineup.squad).toHaveLength(4);
    expect(buyShip(p, 'tempest').ok).toBe(false);
    const before = p.exp;
    expect(buySlot(p).ok).toBe(true);
    expect(before - p.exp).toBe(slotCost(6));
    expect(slotCost(6)).toBe(1000);
    expect(slotCost(7)).toBe(2000);
    expect(buyShip(p, 'tempest').ok).toBe(true);
    expect(p.lineup.squad).toHaveLength(4); // squad full: tempest waits in reserve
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

  it('wrecked ships must be repaired before they lead or join the squad', () => {
    const p = rich();
    buyShip(p, 'falcon');
    buyShip(p, 'hammer');
    const hammer = p.fleet[1]!;
    toggleSquad(p, hammer);
    hammer.wrecked = true;
    expect(setLead(p, hammer).ok).toBe(false);
    expect(toggleSquad(p, hammer).ok).toBe(false);
    expect(repair(p, hammer).ok).toBe(true);
    expect(setLead(p, hammer).ok).toBe(true);
    expect(p.lineup.squad).toContain(p.fleet[0]!.uid); // old lead joins the squad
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

  it('the advisor points a new pilot at the Store and flags wrecks', () => {
    const p = defaultProfile();
    expect(advise(p, 1)[0]).toContain('STORE');
    buyShip(p, 'falcon');
    p.fleet[0]!.wrecked = true;
    expect(advise(p, 1)[0]).toContain('BACK IN ACTION');
  });
});
