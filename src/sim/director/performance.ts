/**
 * Turns what happened in one wave segment into a 0..1 performance score.
 * Pure functions, unit tested. See docs/THREAT_DIRECTOR.md §4.
 */
import { DIRECTOR } from '../../config/difficulty';
import { clamp } from '../../core/math';

/** Raw facts gathered while a wave segment was being fought. */
export interface SegmentStats {
  seconds: number;
  alienCount: number;
  budget: number;
  playerMaxHull: number;
  damageTaken: number;
  deaths: number;
  hitsTaken: number;
  nearMisses: number;
  bigAliens: number;
  bigKilledByHeroes: number;
  medicsPresent: number;
  medicsKilled: number;
  emergencies: number;
  revives: number;
  fleeSeconds: number;
  kiteSeconds: number;
  heavyHits: number;
  heavyShots: number;
}

export const emptySegment = (): SegmentStats => ({
  seconds: 0, alienCount: 0, budget: 0, playerMaxHull: 1, damageTaken: 0, deaths: 0, hitsTaken: 0, nearMisses: 0,
  bigAliens: 0, bigKilledByHeroes: 0, medicsPresent: 0, medicsKilled: 0, emergencies: 0,
  revives: 0, fleeSeconds: 0, kiteSeconds: 0, heavyHits: 0, heavyShots: 0,
});

export interface Components {
  survival: number;
  efficiency: number;
  threat: number;
  priority: number;
  evasion: number;
  selfReliance: number;
  composure: number;
  streak: number;
}

/** Neutral score used when a component has nothing to judge (e.g. no Medics this wave). */
const NEUTRAL = 0.6;

export function scoreComponents(s: SegmentStats, streak: number): Components {
  const expectedSeconds = 8 + s.alienCount * 1.6;
  const secs = Math.max(1, s.seconds);
  return {
    survival: clamp(1 - (s.damageTaken / s.playerMaxHull) * 0.9 - s.deaths * 0.5, 0, 1),
    efficiency: clamp(0.5 + ((expectedSeconds - secs) / expectedSeconds) * 0.6, 0, 1),
    threat: s.bigAliens > 0 ? clamp(s.bigKilledByHeroes / s.bigAliens, 0, 1) : NEUTRAL,
    priority: s.medicsPresent > 0 ? clamp(s.medicsKilled / s.medicsPresent, 0, 1) : NEUTRAL,
    evasion: s.hitsTaken + s.nearMisses >= 3 ? clamp(s.nearMisses / (s.nearMisses + s.hitsTaken), 0, 1) : NEUTRAL,
    // Flying with wingmen is teamwork, not weakness; only maydays and revives count against the pilot.
    selfReliance: clamp(1 - s.emergencies * 0.3 - s.revives * 0.35, 0, 1),
    // Kiting (moving away while dealing damage) is skill; running without fighting isn't.
    composure: clamp(0.7 - (s.fleeSeconds / secs) * 1.2 + (s.kiteSeconds / secs) * 0.6 + (s.heavyShots > 0 ? (s.heavyHits / s.heavyShots) * 0.2 : 0), 0, 1),
    streak: clamp(streak / 5, 0, 1),
  };
}

export function performance(c: Components): number {
  const w = DIRECTOR.weights;
  return (
    c.survival * w.survival + c.efficiency * w.efficiency + c.threat * w.threat + c.priority * w.priority +
    c.evasion * w.evasion + c.selfReliance * w.selfReliance + c.composure * w.composure + c.streak * w.streak
  );
}

/** Rating of a wave from its threat budget. */
export const waveRating = (budget: number): number => DIRECTOR.waveRatingBase + budget * DIRECTOR.waveRatingPerBudget;

/** Expected performance of a player at `rating` against a wave at `wave` rating (logistic, 0..1). */
export const expectedPerformance = (rating: number, wave: number): number =>
  1 / (1 + 10 ** ((wave - rating) / DIRECTOR.eloScale));

export function median(values: readonly number[]): number {
  if (values.length === 0) return NEUTRAL;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
