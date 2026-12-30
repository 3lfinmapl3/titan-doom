/**
 * Threat Director: watches how the player is doing and tunes the fight.
 *
 * Two loops (docs/THREAT_DIRECTOR.md):
 * - Pressure loop every DIRECTOR.tick seconds: short-term mercy and tension.
 * - Strain loop per wave segment: what it cost the player decides how hard the next one is.
 * - Skill loop per wave segment: rating update and boss readiness.
 * - Per level: the segments become a level report, which the rank ladder judges (rank.ts).
 *
 * Pure TypeScript. It reads facts the World feeds it and exposes a few numbers
 * the spawners and AI use. It never touches world state directly.
 */
import { BOSS_FIRST_LEVEL, BOSS_MAX_GAP, BOSS_MIN_GAP, BOSS_ORDER, BOSS_TIER_RATING, BOSSES, type BossId } from '../../config/bosses';
import { DIRECTOR, MODES, type DifficultyMode } from '../../config/difficulty';
import { clamp } from '../../core/math';
import { emptySegment, expectedPerformance, median, performance, scoreComponents, waveRating, type SegmentStats } from './performance';
import { hardnessSteps, judgeLevel, rankInfo, type RankInfo, type RankVerdict } from './rank';
import { buildReport, type LevelFacts, type LevelReport, type SegmentRecord } from './report';
import type { SkillRecord } from './SkillRecord';

const DAY_MS = 86_400_000;

export interface JudgeResult {
  performance: number;
  expected: number;
  ratingDelta: number;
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
  /** Hard waves in a row, and the relief for the one after them. */
  private hard = 0;
  private rest = 0;
  private tickTimer = 0;
  private shortTerm = 0;
  private modeChanged = false;
  private interrupted = false;
  private newShip = false;
  /** Judged segments of the level being flown. */
  private segments: SegmentRecord[] = [];
  /** Learner was on when the level began / at any point during it. */
  private beganInLearner: boolean;
  private usedLearner: boolean;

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
    this.beganInLearner = this.usedLearner = mode === 'learner';
    this.pressure = clamp(this.targetPressure(), MODES[mode].floor, MODES[mode].ceiling);
  }

  // ---------------------------------------------------------------- inputs

  setMode(mode: DifficultyMode): void {
    if (mode !== this.mode) this.modeChanged = true;
    this.mode = mode;
    if (mode === 'learner') this.usedLearner = true;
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

  /** 0..1: how well the enemies aim ahead, spread out around the player and gang up. */
  get cunning(): number {
    return clamp((this.pressure - DIRECTOR.cunning.from) / DIRECTOR.cunning.span, 0, 1);
  }

  /** Multiplier on hulls: only when more and cleverer enemies aren't enough. */
  get hullMultiplier(): number {
    return 1 + Math.max(0, this.pressure - DIRECTOR.hull.from) * DIRECTOR.hull.per;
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
    return rankInfo(this.record.rank.index);
  }

  /** Rank steps enemies are scaled by. Learner keeps them at base strength. */
  get hardness(): number {
    return this.mode === 'learner' ? 0 : hardnessSteps(this.record.rank);
  }

  /**
   * Whether this level counts toward rank. Clearing a level with Learner on at
   * any point never does; switching to Learner mid-level doesn't undo a loss.
   */
  countsForRank(cleared: boolean): boolean {
    return cleared ? !this.usedLearner : !this.beganInLearner;
  }

  /** Closes the level: scores it and lets the rank ladder judge it. */
  finishLevel(facts: LevelFacts): { report: LevelReport; verdict: RankVerdict } {
    const s = this.segment;
    // A level that ended mid-wave: that wave counts for the report too.
    if (facts.outcome !== 'cleared' && s.alienCount > 0) this.segments.push({ stats: s, parts: scoreComponents(s, 0) });
    const report = buildReport(facts, this.segments);
    this.segments = [];
    this.segment = emptySegment();
    this.beganInLearner = this.usedLearner = this.mode === 'learner';
    return { report, verdict: judgeLevel(this.record.rank, report) };
  }

  /**
   * Picks a boss for `level`, or null. Ready means the player's rating reaches
   * the boss's rating for its next tier. A boss is forced after BOSS_MAX_GAP
   * levels without one.
   */
  pickBoss(level: number): { id: BossId; tier: number } | null {
    return bossFor(this.record, level);
  }

  // ---------------------------------------------------------------- skill loop

  /** Judge the segment that just ended. Returns what changed. */
  judgeSegment(): JudgeResult | null {
    const s = this.segment;
    const r = this.record;
    if (s.alienCount === 0 || s.seconds < 3) return null;

    this.weigh(s);
    const comps = scoreComponents(s, r.streak);
    this.segments.push({ stats: s, parts: comps });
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

    return { performance: perf, expected, ratingDelta: delta };
  }

  onLevelComplete(level: number, bossId: string | null): void {
    const r = this.record;
    r.failStreak = 0;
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

  /** The strain loop: compares what the wave cost with what a good fight should. */
  private weigh(s: SegmentStats): void {
    const r = this.record;
    if (r.rustWavesLeft > 0) return;
    const { target, wreck, most, gain, up, down, least, highest } = DIRECTOR.strain;
    const cost = Math.min(most, s.damageTaken / s.playerMaxHull + s.deaths * wreck);
    r.drive = clamp((r.drive ?? 0) + clamp(gain * (target - cost), -down, up), least, highest);
    this.hard = cost > DIRECTOR.rest.hard ? this.hard + 1 : 0;
    this.rest = this.hard >= DIRECTOR.rest.after ? DIRECTOR.rest.ease : 0;
    if (this.rest > 0) this.hard = 0;
    const m = MODES[this.mode];
    const goal = clamp(this.targetPressure() + this.shortTerm, m.floor, m.ceiling);
    this.pressure = clamp(this.pressure + clamp(goal - this.pressure, -DIRECTOR.waveStep, DIRECTOR.waveStep), m.floor, m.ceiling);
  }

  private targetPressure(): number {
    const r = this.record;
    let t = ((r.rating - DIRECTOR.startRating) / 1000) * DIRECTOR.pressurePerRating + (r.drive ?? 0) - this.rest;
    t -= Math.min(DIRECTOR.failReliefMax, r.failStreak * DIRECTOR.failRelief);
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
    const wanted = this.targetPressure() + this.shortTerm;
    const target = clamp(wanted, m.floor, m.ceiling);
    const step = clamp(target - this.pressure, -DIRECTOR.maxStep, DIRECTOR.maxStep);
    this.pressure = clamp(this.pressure + step, m.floor, m.ceiling);
  }
}

/** The boss a pilot with this record meets on `level`, or null. */
export function bossFor(r: SkillRecord, level: number): { id: BossId; tier: number } | null {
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
