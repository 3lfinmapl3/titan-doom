/**
 * The rank ladder. Judges one level report at a time:
 *
 * - Unranked until enough ranked levels show steady form.
 * - Promotion: one step at a time, and only when recent form, every minimum
 *   standard and all three tasks for the step are met.
 * - Demotion: never right after a rank change; poor form first opens a review,
 *   and only a run of poor levels during the review costs a step.
 * - Hardness: enemies scale with rank and stay hard after a demotion, so the
 *   pilot trains against what beat them.
 *
 * Pure functions over a plain record. See docs/modules/RANKS.md.
 */
import {
  DEMOTE_FORM_LEVELS, DEMOTE_MARGIN, FAILURE_COOLDOWN, FIRST_RANK_LEVELS, FIRST_RANK_SCORE, FORM_WINDOW, formBar, HARDNESS_KEEP,
  minLevelsInRank, PROTECT_LEVELS, RANK_COUNT, RANK_TIERS, REVIEW_LEVELS, standards, TASK_ACCURACY, TASK_CHAIN, TASK_WING_SECONDS,
  tasksFor, TEAM_LEVELS_NEEDED, tierOf, UNRANKED, type TaskKind,
} from '../../config/ranks';
import { clamp } from '../../core/math';
import type { LevelReport } from './report';

/** What one past level contributes to recent form. */
export interface FormEntry {
  score: number;
  cleared: boolean;
  accuracy: number;
  survival: number;
  evasion: number;
  /** Null when the pilot flew alone. */
  teamwork: number | null;
  revives: number;
  maydays: number;
}

export interface RankRecord {
  /** Tiers x divisions; -1 = Unranked. */
  index: number;
  /** Highest rank held. */
  peak: number;
  /** Recent ranked levels, newest last. */
  form: FormEntry[];
  /** Ranked levels since the last rank change. */
  levels: number;
  /** Levels left before a demotion is possible. */
  protect: number;
  /** Levels left to recover while under review; 0 = not under review. */
  review: number;
  /** Progress on the three tasks for the next step. */
  tasks: number[];
}

export const newRankRecord = (): RankRecord => ({ index: UNRANKED, peak: UNRANKED, form: [], levels: 0, protect: 0, review: 0, tasks: [0, 0, 0] });

export interface RankInfo {
  index: number;
  /** Tier number 0..7, or -1 when Unranked. */
  tier: number;
  division: '' | 'III' | 'II' | 'I';
  label: string;
}

export function rankInfo(index: number): RankInfo {
  if (index < 0) return { index: UNRANKED, tier: -1, division: '', label: 'Unranked' };
  const i = clamp(Math.round(index), 0, RANK_COUNT - 1);
  const division = (['III', 'II', 'I'] as const)[i % 3]!;
  return { index: i, tier: tierOf(i), division, label: `${RANK_TIERS[tierOf(i)]} ${division}` };
}

export interface RankChange {
  kind: 'first' | 'promoted' | 'demoted';
  from: number;
  to: number;
}

export interface RankVerdict {
  change: RankChange | null;
  review: 'opened' | 'cleared' | null;
}

const mean = (v: readonly number[]): number => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** Levels that count toward the next promotion: recent, and flown at this rank. */
export const currentForm = (r: RankRecord): FormEntry[] => (r.levels > 0 ? r.form.slice(-Math.min(FORM_WINDOW, r.levels)) : []);

/** One line of the promotion checklist (also shown in the Fleet). */
export interface Requirement {
  label: string;
  value: string;
  need: string;
  met: boolean;
}

const pct = (n: number): string => `${Math.round(n * 100)}%`;

/** Everything measured (not the tasks) that the pilot needs for the next step. */
export function requirements(r: RankRecord): Requirement[] {
  if (r.index >= RANK_COUNT - 1) return [];
  if (r.index === UNRANKED) {
    const cleared = r.form.filter((f) => f.cleared);
    const score = mean(r.form.map((f) => f.score));
    return [
      { label: 'RANKED LEVELS CLEARED', value: `${Math.min(cleared.length, FIRST_RANK_LEVELS)}`, need: `${FIRST_RANK_LEVELS}`, met: cleared.length >= FIRST_RANK_LEVELS },
      { label: 'PERFORMANCE', value: pct(score), need: pct(FIRST_RANK_SCORE), met: score >= FIRST_RANK_SCORE },
    ];
  }
  const f = currentForm(r);
  const std = standards(r.index);
  const levels = minLevelsInRank(r.index);
  const atLeast = (label: string, v: number, need: number): Requirement => ({ label, value: pct(v), need: pct(need), met: f.length > 0 && v >= need });
  const atMost = (label: string, v: number, need: number): Requirement => ({
    label, value: v.toFixed(1), need: `MAX ${need.toFixed(1)}`, met: f.length > 0 && v <= need,
  });
  const lastFailure = [...f].reverse().findIndex((e) => !e.cleared);
  const out = [
    { label: 'LEVELS AT THIS RANK', value: `${Math.min(r.levels, levels)}`, need: `${levels}`, met: r.levels >= levels },
    { label: 'LEVELS SINCE A FAILURE', value: `${lastFailure < 0 ? Math.min(f.length, FAILURE_COOLDOWN) : Math.min(lastFailure, FAILURE_COOLDOWN)}`, need: `${FAILURE_COOLDOWN}`, met: lastFailure < 0 ? f.length >= FAILURE_COOLDOWN : lastFailure >= FAILURE_COOLDOWN },
    atLeast('PERFORMANCE', mean(f.map((e) => e.score)), std.form),
    atLeast('GUNNERY', mean(f.map((e) => e.accuracy)), std.accuracy),
    atLeast('SURVIVAL', mean(f.map((e) => e.survival)), std.survival),
    atLeast('EVASION', mean(f.map((e) => e.evasion)), std.evasion),
    atMost('REVIVES PER LEVEL', mean(f.map((e) => e.revives)), std.revives),
    atMost('MAYDAYS PER LEVEL', mean(f.map((e) => e.maydays)), std.maydays),
  ];
  if (std.teamwork > 0) {
    const team = f.map((e) => e.teamwork).filter((t): t is number => t !== null);
    const enough = team.length >= TEAM_LEVELS_NEEDED;
    out.push({
      label: 'TEAMWORK', value: enough ? pct(mean(team)) : `${team.length}/${TEAM_LEVELS_NEEDED} SQUAD LEVELS`, need: pct(std.teamwork),
      met: enough && mean(team) >= std.teamwork,
    });
  }
  return out;
}

export interface TaskStatus {
  text: string;
  progress: number;
  target: number;
  done: boolean;
}

/** Tasks for the next step. Steps already climbed once stay done after a demotion. */
export function taskStatus(r: RankRecord): TaskStatus[] {
  return tasksFor(r.index).map((t, i) => {
    const progress = r.index < r.peak ? t.target : Math.min(t.target, r.tasks[i] ?? 0);
    return { text: t.text, progress, target: t.target, done: progress >= t.target };
  });
}

const TASK_GAIN: Readonly<Record<TaskKind, (r: LevelReport) => number>> = {
  cleanWaves: (r) => r.cleanWaves,
  dodge: (r) => r.dodges,
  sharp: (r) => (r.outcome === 'cleared' && (r.parts.accuracy ?? 0) >= TASK_ACCURACY ? 1 : 0),
  chain: (r) => (r.bestMultiKill >= TASK_CHAIN ? 1 : 0),
  medics: (r) => r.supportKills,
  noRevive: (r) => (r.outcome === 'cleared' && r.revives === 0 ? 1 : 0),
  bossHealthy: (r) => (r.bossBeaten && r.hullLeft > 0.5 ? 1 : 0),
  noMayday: (r) => (r.outcome === 'cleared' && r.maydays === 0 ? 1 : 0),
  calls: (r) => r.team.goodCalls,
  rescue: (r) => r.team.rescued,
  joint: (r) => r.team.jointKills,
  wingSafe: (r) => (r.outcome === 'cleared' && r.team.fieldedSeconds >= TASK_WING_SECONDS && r.team.lost === 0 ? 1 : 0),
  cover: (r) => r.team.coverKills,
};

/** Judges a finished level. Changes the record and says what happened. */
export function judgeLevel(r: RankRecord, report: LevelReport): RankVerdict {
  const nothing: RankVerdict = { change: null, review: null };
  if (!report.ranked) return nothing;
  const cleared = report.outcome === 'cleared';
  r.form.push({
    score: report.score, cleared, accuracy: report.parts.accuracy ?? 0, survival: report.parts.survival ?? 0,
    evasion: report.parts.evasion ?? 0, teamwork: report.parts.teamwork, revives: report.revives, maydays: report.maydays,
  });
  if (r.form.length > FORM_WINDOW) r.form.shift();
  r.levels++;
  if (r.protect > 0) r.protect--;
  if (report.outcome !== 'forfeit') {
    tasksFor(r.index).forEach((t, i) => (r.tasks[i] = Math.min(t.target, (r.tasks[i] ?? 0) + TASK_GAIN[t.kind](report))));
  }

  const ready = cleared && r.index < RANK_COUNT - 1 && requirements(r).every((q) => q.met) && taskStatus(r).every((t) => t.done);
  if (ready) return { change: move(r, r.index + 1, r.index === UNRANKED ? 'first' : 'promoted'), review: null };
  if (r.index <= 0) return nothing;

  const bar = formBar(r.index) - DEMOTE_MARGIN;
  const poor = !cleared || report.score < bar;
  if (r.review > 0) {
    if (!poor) {
      r.review = 0;
      return { change: null, review: 'cleared' };
    }
    r.review--;
    return r.review === 0 ? { change: move(r, r.index - 1, 'demoted'), review: null } : nothing;
  }
  const recent = mean(r.form.slice(-DEMOTE_FORM_LEVELS).map((f) => f.score));
  if (r.protect === 0 && poor && recent < bar) {
    r.review = REVIEW_LEVELS;
    return { change: null, review: 'opened' };
  }
  return nothing;
}

function move(r: RankRecord, to: number, kind: RankChange['kind']): RankChange {
  const change: RankChange = { kind, from: r.index, to };
  r.index = to;
  r.peak = Math.max(r.peak, to);
  r.levels = 0;
  r.protect = PROTECT_LEVELS;
  r.review = 0;
  r.tasks = [0, 0, 0];
  return change;
}

/** Rank steps the enemies are scaled by: 0 when Unranked; kept (nearly) level after a demotion. */
export const hardnessSteps = (r: RankRecord): number => (r.index < 0 ? 0 : Math.min(r.peak, r.index + HARDNESS_KEEP) + 1);

// ---------------------------------------------------------------- save validation

const isNum = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const isInt = (v: unknown, lo: number, hi: number): v is number => isNum(v, lo, hi) && Number.isInteger(v);

function isFormEntry(v: unknown): v is FormEntry {
  if (typeof v !== 'object' || v === null) return false;
  const f = v as Record<string, unknown>;
  return typeof f.cleared === 'boolean' && (['score', 'accuracy', 'survival', 'evasion'] as const).every((k) => isNum(f[k], 0, 1)) &&
    (f.teamwork === null || isNum(f.teamwork, 0, 1)) && isInt(f.revives, 0, 1000) && isInt(f.maydays, 0, 1000);
}

/** Keeps the rank itself and every readable part of the record around it. */
export function repairRankRecord(v: unknown): RankRecord {
  const r = newRankRecord();
  if (typeof v !== 'object' || v === null) return r;
  const old = v as Record<string, unknown>;
  const int = (n: unknown, lo: number, hi: number, otherwise: number): number => (isNum(n, -1e9, 1e9) ? clamp(Math.round(n), lo, hi) : otherwise);
  r.index = int(old.index, UNRANKED, RANK_COUNT - 1, UNRANKED);
  r.peak = int(old.peak, r.index, RANK_COUNT - 1, r.index);
  r.form = Array.isArray(old.form) ? old.form.filter(isFormEntry).slice(-FORM_WINDOW) : [];
  r.levels = int(old.levels, 0, 1e6, 0);
  r.protect = int(old.protect, 0, PROTECT_LEVELS, 0);
  r.review = int(old.review, 0, REVIEW_LEVELS, 0);
  const tasks = Array.isArray(old.tasks) ? old.tasks : [];
  r.tasks = [0, 1, 2].map((i) => int(tasks[i], 0, 1e6, 0));
  return r;
}

export function isRankRecord(v: unknown): v is RankRecord {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return isInt(r.index, UNRANKED, RANK_COUNT - 1) && isInt(r.peak, r.index as number, RANK_COUNT - 1) &&
    Array.isArray(r.form) && r.form.length <= FORM_WINDOW && r.form.every(isFormEntry) &&
    isInt(r.levels, 0, 1e6) && isInt(r.protect, 0, PROTECT_LEVELS) && isInt(r.review, 0, REVIEW_LEVELS) &&
    Array.isArray(r.tasks) && r.tasks.length === 3 && r.tasks.every((t) => isInt(t, 0, 1e6));
}
