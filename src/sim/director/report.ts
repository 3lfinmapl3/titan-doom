/**
 * Level report: turns everything measured during one level into eight skill
 * scores and one overall score (0..1). The rank ladder judges these reports.
 */
import { FAILED_SCORE_CAP, FORFEIT_SCORE, SCORE_WEIGHTS, type SkillPart } from '../../config/ranks';
import type { WeaponKind } from '../../config/ships';
import { clamp } from '../../core/math';
import type { Components, SegmentStats } from './performance';
import { teamworkScore, type TeamStats } from './teamwork';

export type LevelOutcome = 'cleared' | 'failed' | 'forfeit';

/** One judged wave segment. */
export interface SegmentRecord {
  stats: SegmentStats;
  parts: Components;
}

export interface LevelFacts {
  level: number;
  outcome: LevelOutcome;
  /** Counts toward rank (campaign, not Learner). */
  ranked: boolean;
  weapon: WeaponKind;
  shotsFired: number;
  shotsHit: number;
  hullLeft: number;
  revives: number;
  maydays: number;
  kills: number;
  bestMultiKill: number;
  supportKills: number;
  bossBeaten: boolean;
  team: TeamStats;
}

export interface LevelReport extends LevelFacts {
  score: number;
  parts: Record<SkillPart, number | null>;
  cleanWaves: number;
  dodges: number;
}

/**
 * Share of shots a steady pilot lands with each weapon. Spread and flame
 * weapons waste more by design, so gunnery is judged against this, not 100%.
 */
const WEAPON_PAR: Readonly<Record<WeaponKind, number>> = {
  pulse: 0.8, shotgun: 0.4, flame: 0.3, rail: 0.9, missile: 0.85, arc: 0.9,
};

const mean = (v: readonly number[], fallback: number): number => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : fallback);

export function buildReport(f: LevelFacts, segments: readonly SegmentRecord[]): LevelReport {
  const avg = (pick: (c: Components) => number) => mean(segments.map((s) => pick(s.parts)), 0.5);
  // Evasion over the whole level: single waves often have too few shots to judge.
  const dodges = segments.reduce((n, s) => n + s.stats.nearMisses, 0);
  const hits = segments.reduce((n, s) => n + s.stats.hitsTaken, 0);
  const parts: Record<SkillPart, number | null> = {
    survival: avg((c) => c.survival),
    accuracy: f.shotsFired > 0 ? clamp(f.shotsHit / f.shotsFired / WEAPON_PAR[f.weapon], 0, 1) : 0,
    evasion: dodges + hits > 0 ? dodges / (dodges + hits) : 0.6,
    tempo: avg((c) => c.efficiency),
    threat: avg((c) => (c.threat * 3 + c.priority * 2) / 5),
    composure: avg((c) => c.composure),
    discipline: clamp(1 - f.revives * 0.3 - f.maydays * 0.2, 0, 1),
    teamwork: teamworkScore(f.team, f.kills),
  };

  let sum = 0;
  let weight = 0;
  for (const key of Object.keys(SCORE_WEIGHTS) as SkillPart[]) {
    const v = parts[key];
    if (v === null) continue;
    sum += v * SCORE_WEIGHTS[key];
    weight += SCORE_WEIGHTS[key];
  }
  let score = sum / weight;
  if (f.outcome === 'failed') score = Math.min(FAILED_SCORE_CAP, score * 0.5);
  if (f.outcome === 'forfeit') score = FORFEIT_SCORE;
  return { ...f, score, parts, dodges, cleanWaves: segments.filter((s) => s.stats.hitsTaken === 0 && s.stats.deaths === 0).length };
}
