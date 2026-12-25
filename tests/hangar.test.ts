/** What the menu and the results promise: LAUNCH always flies, goals are true, orders only ever add. */
import { describe, expect, it } from 'vitest';
import { ORDERS } from '../src/config/orders';
import { Rng } from '../src/core/rng';
import { canLaunch, readyToFly } from '../src/meta/fleet';
import { ahead, bestMoment, closestGoal } from '../src/meta/goals';
import { dealOrders, orderState, pickOrder, settleOrder, type RunFacts } from '../src/meta/orders';
import { ACT_ONE_EXP, finishActOne } from '../src/meta/story';
import { addShip, defaultProfile, isNewcomer, isProfile, repairProfile } from '../src/platform/profile';

const facts = (over: Partial<RunFacts> = {}): RunFacts => ({ kills: 0, trapKills: 0, chain: 0, dodges: 0, hull: 1, accuracy: 0, seconds: 0, ...over });

describe('LAUNCH', () => {
  it('always finds a ship to fly', () => {
    const p = defaultProfile();
    expect(readyToFly(p)).toContain('FALCON');
    expect(canLaunch(p).ok).toBe(true);
    expect(readyToFly(p)).toBeNull();

    p.fleet[0]!.wrecked = true;
    const hammer = addShip(p, 'hammer');
    readyToFly(p);
    expect(p.lineup.lead).toBe(hammer.uid);

    hammer.wrecked = true;
    p.exp = 5;
    readyToFly(p);
    expect(canLaunch(p).ok).toBe(true);
    expect(p.exp).toBe(0);
    expect(isProfile(p)).toBe(true);
  });
});

describe('goals', () => {
  it('names the closest ship, and says when it can be had', () => {
    const p = defaultProfile();
    addShip(p, 'falcon');
    p.exp = 300;
    expect(closestGoal(p)).toBe('150 EXP TO THE HAMMER');
    p.exp = 450;
    expect(closestGoal(p)).toBe('YOU CAN FLY THE HAMMER NOW');
  });

  it('announces what is ahead', () => {
    const p = defaultProfile();
    expect(ahead(p)).toBe('LEVEL 1');
    p.level = 9;
    expect(ahead(p)).toMatch(/ AHEAD$/);
  });

  it('finds something good in any run with a kill in it', () => {
    expect(bestMoment({ bestMultiKill: 5, trapKills: 0, dodges: 0, kills: 9 })).toContain('5 KILLS');
    expect(bestMoment({ bestMultiKill: 1, trapKills: 0, dodges: 0, kills: 1 })).toBe('1 SHOT DOWN');
    expect(bestMoment({ bestMultiKill: 0, trapKills: 0, dodges: 0, kills: 0 })).toBeNull();
  });
});

describe('orders', () => {
  it('deals three different ones', () => {
    for (let seed = 1; seed < 40; seed++) {
      const ids = dealOrders(new Rng(seed), 'kills');
      expect(new Set(ids.map((id) => ORDERS.find((o) => o.id === id)!.metric)).size).toBe(3);
      expect(ids).not.toContain('kills');
    }
  });

  it('pays a finished one once and deals again; an unfinished one stays', () => {
    const p = defaultProfile();
    pickOrder(p, 'rocks');
    expect(settleOrder(p, facts({ trapKills: 2 }), true, new Rng(1))?.done).toBe(false);
    expect([p.exp, p.orders.pick]).toEqual([0, 'rocks']);
    expect(settleOrder(p, facts({ trapKills: 3 }), false, new Rng(1))?.done).toBe(true);
    expect(p.exp).toBe(140);
    expect(p.orders.offer).not.toContain('rocks');
    expect(isProfile(p)).toBe(true);
  });

  it('judges clear orders only at the clear', () => {
    const p = { ...defaultProfile(), orders: { offer: ['swift', 'steady', 'kills'], pick: 'swift' } };
    expect(orderState(p, facts({ seconds: 20 }), false)?.done).toBe(false);
    expect(orderState(p, facts({ seconds: 170 }), true)?.done).toBe(true);
    expect(orderState(p, facts({ seconds: 200 }), true)?.done).toBe(false);
  });

  it('gives saves from before them a first set, and drops broken ones', () => {
    const old = { ...defaultProfile(), exp: 70 } as Record<string, unknown>;
    delete old.orders;
    old.tutorial = { step: 's3', squadLesson: false };
    expect(isProfile(old)).toBe(false);
    const p = repairProfile(old);
    expect(p.exp).toBe(70);
    expect(isProfile(p)).toBe(true);
    expect(isProfile({ ...p, orders: { offer: ['x', 'y', 'z'], pick: 'x' } })).toBe(false);
  });
});

describe('Act I', () => {
  it('pays the Falcon and EXP once', () => {
    const p = defaultProfile();
    expect(finishActOne(p)).toEqual({ exp: ACT_ONE_EXP });
    expect(p.fleet.map((s) => s.type)).toEqual(['falcon']);
    expect(canLaunch(p).ok).toBe(true);
    expect(isNewcomer(p)).toBe(false);
    expect(finishActOne(p)).toBeNull();
    expect(p.exp).toBe(ACT_ONE_EXP);
  });
});
