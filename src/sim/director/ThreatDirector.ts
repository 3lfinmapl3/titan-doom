/**
 * Threat Director: watches how the player is doing and tunes the fight.
 *
 * Two loops (docs/THREAT_DIRECTOR.md):
 * - Pressure loop every DIRECTOR.tick seconds: short-term mercy and tension.
 * - Skill loop per wave segment: rating update, Pilot Rank, boss readiness.
 *
 * Pure TypeScript. It reads facts the World feeds it and exposes a few numbers
 * the spawners and AI use. It never touches world state directly.
 */
import { BOSS_FIRST_LEVEL, BOSS_MAX_GAP, BOSS_MIN_GAP, BOSS_ORDER, BOSS_TIER_RATING, BOSSES, type BossId } from '../../config/bosses';
import {
  DIRECTOR, MODES, RANK_BASE_RATING, RANK_DEMOTE_BUFFER, RANK_DEMOTE_WAVES, RANK_PROMO_MAX_UNCERTAINTY,
  RANK_PROMO_PROTECT_LEVELS, RANK_STEP, RANK_TIERS, type DifficultyMode,
} from '../../config/difficulty';
import { clamp } from '../../core/math';
import { emptySegment, expectedPerformance, median, performance, scoreComponents, waveRating, type SegmentStats } from './performance';
import type { SkillRecord } from './SkillRecord';

const DAY_MS = 86_400_000;
const RANK_COUNT = RANK_TIERS.length * 3;

export interface RankInfo {
  index: number;
  tier: string;
  division: 'III' | 'II' | 'I';
  label: string;
}

export function rankInfo(index: number): RankInfo {
  const i = clamp(Math.round(index), 0, RANK_COUNT - 1);
  const tier = RANK_TIERS[Math.floor(i / 3)]!;
  const division = (['III', 'II', 'I'] as const)[i % 3]!;
  return { index: i, tier, division, label: `${tier} ${division}` };
}

/** Rating needed for a rank index. */
export const rankThreshold = (index: number): number => RANK_BASE_RATING + index * RANK_STEP;

export interface JudgeResult {
  performance: number;
  expected: number;
  ratingDelta: number;
  rankChange: 'promoted' | 'demoted' | null;
}

/** Live 10-second sample fed by the World. */
export interface PressureSample {
  hullFraction: number;
  damageTaken: number;
  kills: number;
}

export class ThreatDirector {
  /** Current pressure: fraction above (+) or below (-) the level's base difficulty. */
  pressure = 0;
  /** Set when the player is in trouble; the World turns it into a repair drop. */
  mercyRequested = false;

  private segment: SegmentStats = emptySegment();
  private tickTimer = 0;
  private shortTerm = 0;
  private modeChanged = false;
  private interrupted = false;
  private newShip = false;

  constructor(
    readonly record: SkillRecord,
    private mode: DifficultyMode,
    now: number,
  ) {
    // Time away widens uncertainty (the rating moves faster for a while); it never lowers the rating.
    if (record.lastPlayed > 0) {
      const days = Math.max(0, (now - record.lastPlayed) / DAY_MS);
      record.uncertainty = Math.min(DIRECTOR.startUncertainty, Math.sqrt(record.uncertainty ** 2 + (DIRECTOR.uncertaintyPerDay * days) ** 2));
      if (days >= DIRECTOR.rustDays) record.rustWavesLeft = DIRECTOR.rustWaves;
    }
    record.lastPlayed = now;
    this.pressure = clamp(this.targetPressure(), MODES[mode].floor, MODES[mode].ceiling);
  }

  // ---------------------------------------------------------------- inputs

  setMode(mode: DifficultyMode): void {
    if (mode !== this.mode) this.modeChanged = true;
    this.mode = mode;
  }

  get currentMode(): DifficultyMode {
    return this.mode;
  }

  /** The app was backgrounded mid-wave (call, notification): judge this segment at half weight. */
  markInterrupted(): void {
    this.interrupted = true;
  }

  /** The player is flying a ship they've used for fewer than 3 levels. */
  markNewShip(isNew: boolean): void {
    this.newShip = isNew;
  }

  /** Mutable stats of the segment being fought. The World adds to these. */
  get current(): SegmentStats {
    return this.segment;
  }

  beginSegment(alienCount: number, budget: number, playerMaxHull: number): void {
    this.segment = { ...emptySegment(), alienCount, budget, playerMaxHull };
  }

  /** Called every simulation step. */
  update(dt: number, sample: () => PressureSample): void {
    this.segment.seconds += dt;
    this.tickTimer += dt;
    if (this.tickTimer < DIRECTOR.tick) return;
    this.tickTimer = 0;
    this.pressureTick(sample());
  }

  // ---------------------------------------------------------------- outputs

  /** Multiplier on a wave's threat budget. */
  get budgetMultiplier(): number {
    return 1 + this.pressure;
  }

  /** Multiplier on alien attack cooldowns (lower = more aggressive). */
  get cooldownMultiplier(): number {
    return clamp(1 - this.pressure * 0.4, 0.45, 1.5);
  }

  /** Whether an emergency auto-call is allowed under the director policy (Adaptive mode). */
  allowEmergency(usedThisLevel: number): boolean {
    const struggling = this.pressure < 0 || this.record.failStreak > 0 || this.record.rating < DIRECTOR.startRating;
    return usedThisLevel < (struggling ? 3 : 1);
  }

  get rank(): RankInfo {
    return rankInfo(this.record.rankIndex);
  }

  /**
   * Picks a boss for `level`, or null. Ready means the player's rating reaches
   * the boss's rating for its next tier. A boss is forced after BOSS_MAX_GAP
   * levels without one.
   */
  pickBoss(level: number): { id: BossId; tier: number } | null {
    const r = this.record;
    if (level < BOSS_FIRST_LEVEL || level - r.lastBossLevel < BOSS_MIN_GAP) return null;
    const tierOf = (id: BossId) => Math.min(2, r.bossBeats[id] ?? 0);
    const need = (id: BossId) => BOSSES[id].rating + tierOf(id) * BOSS_TIER_RATING;
    const ready = BOSS_ORDER.filter((id) => r.rating >= need(id) - 40);
    if (ready.length > 0) {
      // Prefer the boss beaten least often, then the toughest of those.
      ready.sort((a, b) => (r.bossBeats[a] ?? 0) - (r.bossBeats[b] ?? 0) || need(b) - need(a));
      const id = ready[0]!;
      return { id, tier: tierOf(id) };
    }
    if (level - r.lastBossLevel >= BOSS_MAX_GAP) {
      const easiest = [...BOSS_ORDER].sort((a, b) => need(a) - need(b))[0]!;
      return { id: easiest, tier: tierOf(easiest) };
    }
    return null;
  }

  // ---------------------------------------------------------------- skill loop

  /** Judge the segment that just ended. Returns what changed. */
  judgeSegment(): JudgeResult | null {
    const s = this.segment;
    const r = this.record;
    if (s.alienCount === 0 || s.seconds < 3) return null;

    const comps = scoreComponents(s, r.streak);
    const perf = performance(comps);
    const expected = expectedPerformance(r.rating, waveRating(s.budget));

    if (s.deaths === 0 && s.revives === 0) r.streak++;
    else r.streak = 0;

    // False-positive filters: down-weight segments that don't reflect skill.
    let weight = 1;
    if (r.rustWavesLeft > 0) {
      r.rustWavesLeft--;
      weight = 0;
    }
    if (this.interrupted) weight *= 0.5;
    if (this.newShip) weight *= 0.5;
    if (this.modeChanged) weight *= 0.5;
    if (r.history.length >= 5 && Math.abs(perf - median(r.history)) > 0.35) weight *= 0.5; // one-off disaster or fluke
    this.interrupted = false;
    this.modeChanged = false;

    const k = 24 + 0.12 * r.uncertainty;
    const delta = k * (perf - expected) * weight;
    r.rating = clamp(r.rating + delta, 200, 4000);
    if (weight > 0) r.uncertainty = Math.max(DIRECTOR.minUncertainty, r.uncertainty * 0.96);
    r.history.push(perf);
    if (r.history.length > DIRECTOR.history) r.history.shift();
    r.ratingHistory.push(r.rating);
    if (r.ratingHistory.length > DIRECTOR.plateauWindow) r.ratingHistory.shift();
    r.judgedWaves++;

    return { performance: perf, expected, ratingDelta: delta, rankChange: this.updateRank() };
  }

  onLevelComplete(level: number, bossId: string | null): void {
    const r = this.record;
    r.failStreak = 0;
    if (r.promoProtectLevels > 0) r.promoProtectLevels--;
    if (bossId) {
      r.bossBeats[bossId] = (r.bossBeats[bossId] ?? 0) + 1;
      r.lastBossLevel = level;
    }
  }

  onFailure(now: number): void {
    const r = this.record;
    r.failures++;
    r.failStreak++;
    r.streak = 0;
    r.lastFailureAt = now;
  }

  /** Platform reports the app closed or sent home shortly after a failure. */
  onRageQuit(): void {
    this.record.rageQuits++;
  }

  /** True when the rating has barely moved over the plateau window. */
  get plateaued(): boolean {
    const h = this.record.ratingHistory;
    if (h.length < DIRECTOR.plateauWindow) return false;
    return Math.max(...h) - Math.min(...h) < DIRECTOR.plateauDelta;
  }

  // ---------------------------------------------------------------- internals

  private targetPressure(): number {
    const r = this.record;
    let t = ((r.rating - DIRECTOR.startRating) / 1000) * DIRECTOR.pressurePerRating;
    t -= Math.min(0.15, r.failStreak * 0.05);
    t -= Math.min(0.1, r.rageQuits * 0.02);
    if (r.rustWavesLeft > 0) t += DIRECTOR.rustPressure;
    return t;
  }

  private pressureTick(s: PressureSample): void {
    // Short-term reaction to this fight.
    if (s.hullFraction < 0.25 && s.damageTaken > 0) {
      this.shortTerm = Math.max(-0.12, this.shortTerm - 0.05);
      this.mercyRequested = true;
    } else if (s.damageTaken === 0 && s.kills >= 3) {
      // Cruising: lean on the player until they feel it.
      this.shortTerm = Math.min(0.3, this.shortTerm + 0.06);
    } else if (s.hullFraction > 0.7 && s.kills >= 3) {
      this.shortTerm = Math.min(0.2, this.shortTerm + 0.03);
    } else {
      this.shortTerm *= 0.7;
    }

    const m = MODES[this.mode];
    let target = this.targetPressure() + this.shortTerm;
    // At a plateau, stop raising the bar: hold the player in a winnable band.
    if (this.plateaued) target = Math.min(target, this.pressure);
    target = clamp(target, m.floor, m.ceiling);
    const step = clamp(target - this.pressure, -DIRECTOR.maxStep, DIRECTOR.maxStep);
    this.pressure = clamp(this.pressure + step, m.floor, m.ceiling);
  }

  private updateRank(): 'promoted' | 'demoted' | null {
    const r = this.record;
    const earned = clamp(Math.floor((r.rating - RANK_BASE_RATING) / RANK_STEP), 0, RANK_COUNT - 1);
    if (earned > r.rankIndex && r.uncertainty <= RANK_PROMO_MAX_UNCERTAINTY) {
      r.rankIndex = earned;
      r.demoteCount = 0;
      r.promoProtectLevels = RANK_PROMO_PROTECT_LEVELS;
      return 'promoted';
    }
    if (r.rankIndex > 0 && r.rating < rankThreshold(r.rankIndex) - RANK_DEMOTE_BUFFER) {
      r.demoteCount++;
      if (r.demoteCount >= RANK_DEMOTE_WAVES && r.promoProtectLevels === 0) {
        r.rankIndex--;
        r.demoteCount = 0;
        return 'demoted';
      }
    } else {
      r.demoteCount = 0;
    }
    return null;
  }
}
