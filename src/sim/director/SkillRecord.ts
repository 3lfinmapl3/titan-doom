/**
 * What the Threat Director remembers about the player between sessions.
 * Stored inside the checksummed profile save.
 */
import { DIRECTOR } from '../../config/difficulty';
import { isRankRecord, newRankRecord, repairRankRecord, type RankRecord } from './rank';

export interface SkillRecord {
  rating: number;
  uncertainty: number;
  /** Recent performance scores (0..1), newest last. */
  history: number[];
  /** Rating after each judged wave, for plateau detection. */
  ratingHistory: number[];
  /** What the strain loop has added to the threat so far. Missing in saves from before v0.22. */
  drive?: number;
  /** Consecutive waves cleared without a death or revive. */
  streak: number;
  judgedWaves: number;
  /** Pilot Rank, recent form and task progress (see rank.ts). */
  rank: RankRecord;
  failures: number;
  failStreak: number;
  rageQuits: number;
  /** Epoch ms of the last session and the last failure. */
  lastPlayed: number;
  lastFailureAt: number;
  rustWavesLeft: number;
  /** Levels flown per ship, to soften judging while a ship is new. */
  shipLevels: Record<string, number>;
  /** Boss id -> times beaten. */
  bossBeats: Record<string, number>;
  lastBossLevel: number;
}

export const newSkillRecord = (): SkillRecord => ({
  rating: DIRECTOR.startRating,
  uncertainty: DIRECTOR.startUncertainty,
  history: [],
  ratingHistory: [],
  drive: 0,
  streak: 0,
  judgedWaves: 0,
  rank: newRankRecord(),
  failures: 0,
  failStreak: 0,
  rageQuits: 0,
  lastPlayed: 0,
  lastFailureAt: 0,
  rustWavesLeft: 0,
  shipLevels: {},
  bossBeats: {},
  lastBossLevel: 0,
});

const isNum = (v: unknown, lo = -1e9, hi = 1e13): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const isNumArray = (v: unknown, max: number): v is number[] => Array.isArray(v) && v.length <= max && v.every((n) => isNum(n));
const isCountMap = (v: unknown): v is Record<string, number> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length <= 32 && Object.values(v).every((n) => isNum(n, 0, 1e6));

/** Schema check for loaded saves. */
export function isSkillRecord(v: unknown): v is SkillRecord {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    isNum(r.rating, 0, 5000) && isNum(r.uncertainty, 0, 1000) &&
    isNumArray(r.history, 200) && isNumArray(r.ratingHistory, 200) &&
    (r.drive === undefined || isNum(r.drive, -1, 3)) && isNum(r.streak, 0) && isNum(r.judgedWaves, 0) && isRankRecord(r.rank) &&
    isNum(r.failures, 0) && isNum(r.failStreak, 0) && isNum(r.rageQuits, 0) &&
    isNum(r.lastPlayed, 0) && isNum(r.lastFailureAt, 0) && isNum(r.rustWavesLeft, 0) &&
    isCountMap(r.shipLevels) && isCountMap(r.bossBeats) && isNum(r.lastBossLevel, 0)
  );
}

/** Keeps every field that is still valid (the rank above all); defaults for the rest. */
export function repairSkillRecord(v: unknown): SkillRecord {
  let r = newSkillRecord();
  if (typeof v !== 'object' || v === null) return r;
  const old = v as Record<string, unknown>;
  for (const k of Object.keys(r)) {
    const candidate: unknown = { ...r, [k]: k === 'rank' ? repairRankRecord(old.rank) : old[k] };
    if (isSkillRecord(candidate)) r = candidate;
  }
  return r;
}

/**
 * v0.8 and older records: the old scoring let everyone climb, so ranks start
 * over as Unranked and the rating it inflated is pulled halfway back to the
 * start. Everything else carries over. Returns null if the record is broken.
 */
export function upgradeSkillRecord(old: unknown): SkillRecord | null {
  if (typeof old !== 'object' || old === null) return null;
  const { rankIndex: _i, demoteCount: _d, promoProtectLevels: _p, ...rest } = old as Record<string, unknown>;
  const r: unknown = { ...rest, rank: newRankRecord() };
  if (!isSkillRecord(r)) return null;
  r.rating = DIRECTOR.startRating + (r.rating - DIRECTOR.startRating) / 2;
  r.uncertainty = Math.max(r.uncertainty, 150);
  r.ratingHistory = [];
  return r;
}
