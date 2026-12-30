import { describe, expect, it } from 'vitest';
import { DIRECTOR, MODES } from '../src/config/difficulty';
import { emptySegment, expectedPerformance, performance, scoreComponents } from '../src/sim/director/performance';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import { ThreatDirector } from '../src/sim/director/ThreatDirector';

const DAY = 86_400_000;

function play(d: ThreatDirector, quality: 'great' | 'poor'): void {
  d.beginSegment(10, 12, 130);
  const s = d.current;
  s.seconds = quality === 'great' ? 14 : 60;
  s.damageTaken = quality === 'great' ? 5 : 120;
  s.deaths = quality === 'great' ? 0 : 1;
  s.nearMisses = quality === 'great' ? 8 : 1;
  s.hitsTaken = quality === 'great' ? 1 : 9;
  s.bigAliens = 2;
  s.bigKilledByHeroes = quality === 'great' ? 2 : 0;
  d.judgeSegment();
}

describe('performance scoring', () => {
  it('rewards a clean, fast wave over a messy, slow one', () => {
    const good = { ...emptySegment(), seconds: 15, alienCount: 10, playerMaxHull: 100, damageTaken: 5, nearMisses: 6, hitsTaken: 1 };
    const bad = { ...emptySegment(), seconds: 70, alienCount: 10, playerMaxHull: 100, damageTaken: 90, deaths: 1, nearMisses: 1, hitsTaken: 8 };
    expect(performance(scoreComponents(good, 3))).toBeGreaterThan(performance(scoreComponents(bad, 0)) + 0.3);
  });

  it('expects more from higher-rated players', () => {
    expect(expectedPerformance(1400, 1000)).toBeGreaterThan(expectedPerformance(1000, 1000));
  });
});

describe('threat director', () => {
  it('rates strong play up and weak play down', () => {
    const rec = newSkillRecord();
    const d = new ThreatDirector(rec, 'adaptive', 1);
    for (let i = 0; i < 40; i++) play(d, 'great');
    const high = rec.rating;
    expect(high).toBeGreaterThan(DIRECTOR.startRating + 100);
    for (let i = 0; i < 60; i++) play(d, 'poor');
    expect(rec.rating).toBeLessThan(high);
  });

  it('time away widens uncertainty but never lowers rating', () => {
    const rec = newSkillRecord();
    rec.rating = 1300;
    rec.uncertainty = 80;
    rec.lastPlayed = 1;
    new ThreatDirector(rec, 'adaptive', 1 + 30 * DAY);
    expect(rec.rating).toBe(1300);
    expect(rec.uncertainty).toBeGreaterThan(80);
    expect(rec.rustWavesLeft).toBe(DIRECTOR.rustWaves);
  });

  it('rust-grace waves do not move the rating', () => {
    const rec = newSkillRecord();
    rec.rustWavesLeft = 1;
    const d = new ThreatDirector(rec, 'adaptive', 1);
    const before = rec.rating;
    play(d, 'poor');
    expect(rec.rating).toBe(before);
  });

  it('keeps pressure inside each mode’s bounds', () => {
    for (const mode of ['learner', 'adaptive', 'lieutenant', 'commander'] as const) {
      const rec = newSkillRecord();
      rec.rating = 3000;
      const d = new ThreatDirector(rec, mode, 1);
      for (let i = 0; i < 100; i++) d.update(DIRECTOR.tick, () => ({ hullFraction: 1, damageTaken: 0, kills: 5 }));
      expect(d.pressure).toBeLessThanOrEqual(MODES[mode].ceiling + 1e-9);
      rec.rating = 200;
      rec.failStreak = 5;
      for (let i = 0; i < 100; i++) d.update(DIRECTOR.tick, () => ({ hullFraction: 0.1, damageTaken: 50, kills: 0 }));
      expect(d.pressure).toBeGreaterThanOrEqual(MODES[mode].floor - 1e-9);
    }
  });

  it('commander never drops below base difficulty', () => {
    const rec = newSkillRecord();
    rec.rating = 300;
    const d = new ThreatDirector(rec, 'commander', 1);
    for (let i = 0; i < 50; i++) d.update(DIRECTOR.tick, () => ({ hullFraction: 0.1, damageTaken: 80, kills: 0 }));
    expect(d.pressure).toBeGreaterThanOrEqual(0);
  });

  it('schedules a boss early for a strong player but not for a new one', () => {
    const strong = newSkillRecord();
    strong.rating = 1500;
    expect(new ThreatDirector(strong, 'adaptive', 1).pickBoss(3)).not.toBeNull();
    const fresh = newSkillRecord();
    expect(new ThreatDirector(fresh, 'adaptive', 1).pickBoss(3)).toBeNull();
    // ...but a boss is forced after a long gap.
    expect(new ThreatDirector(fresh, 'adaptive', 1).pickBoss(6)).not.toBeNull();
  });
});

describe('pressure range', () => {
  it('a strong pilot gets far more than base difficulty in Adaptive', () => {
    const skill = newSkillRecord();
    skill.rating = 1500;
    const d = new ThreatDirector(skill, 'adaptive', 0);
    expect(d.budgetMultiplier).toBeGreaterThan(1.6);
    expect(d.budgetMultiplier).toBeLessThanOrEqual(1 + MODES.adaptive.ceiling);
  });
});

describe('the strain loop', () => {
  /** `waves` waves that cost this share of the hull each. */
  const cost = (share: number, waves: number, d = new ThreatDirector(newSkillRecord(), 'adaptive', DAY)): number[] =>
    Array.from({ length: waves }, () => {
      d.beginSegment(10, 12, 100);
      Object.assign(d.current, { seconds: 20, damageTaken: share * 100, playerMaxHull: 100, hitsTaken: 4 });
      d.judgeSegment();
      return d.pressure;
    });

  it('pushes a pilot who is hardly touched, and eases off one who is torn apart', () => {
    const easy = cost(0.03, 10);
    const hard = cost(1.1, 10);
    expect(easy.at(-1)!).toBeGreaterThan(easy[0]! + 0.3);
    expect(hard.at(-1)!).toBeLessThan(easy[0]!);
  });

  it('never leaps: between two waves the threat moves by one step at most', () => {
    for (const share of [0, 0.36, 1.5]) {
      const p = cost(share, 12);
      for (let i = 1; i < p.length; i++) expect(Math.abs(p[i]! - p[i - 1]!)).toBeLessThanOrEqual(DIRECTOR.waveStep + 1e-9);
    }
  });

  it('gets cleverer from a low threat on, and is as clever as it gets before the threat is at its highest', () => {
    const d = new ThreatDirector(newSkillRecord(), 'adaptive', DAY);
    const before = d.cunning;
    cost(0.03, 14, d);
    expect(d.cunning).toBeGreaterThan(before);
    expect(DIRECTOR.cunning.from + DIRECTOR.cunning.span).toBeLessThan(MODES.adaptive.ceiling);
  });
});
