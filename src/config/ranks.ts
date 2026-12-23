/**
 * Pilot Rank ladder: tiers, promotion standards, tasks and demotion rules.
 * Pure data and formulas; the judging itself is in sim/director/rank.ts.
 * See docs/modules/RANKS.md.
 */

/** Each tier has divisions III, II, I. A pilot starts Unranked (index -1). */
export const RANK_TIERS = ['Cadet', 'Ensign', 'Flight Officer', 'Wing Leader', 'Squadron Leader', 'Commodore', 'Admiral', 'Titan Slayer'] as const;
export const RANK_COUNT = RANK_TIERS.length * 3;
export const UNRANKED = -1;
export const tierOf = (index: number): number => Math.floor(Math.max(0, index) / 3);

/** Only this many recent levels count, so hours played never add up to a rank. */
export const FORM_WINDOW = 10;
/** Ranked levels to clear, and the average score to show, before the first rank. */
export const FIRST_RANK_LEVELS = 5;
export const FIRST_RANK_SCORE = 0.55;

/** Ranked levels to fly in a rank before the next promotion. */
export const minLevelsInRank = (index: number): number => 5 + Math.floor(tierOf(index) / 2);
/** No promotion within this many levels of a failure. */
export const FAILURE_COOLDOWN = 3;

/** Levels after any rank change during which the pilot can't be demoted. */
export const PROTECT_LEVELS = 5;
/** Levels to recover once a pilot is under review. */
export const REVIEW_LEVELS = 3;
/** Form this far below the standard for the current rank counts as poor. */
export const DEMOTE_MARGIN = 0.17;
/** Recent levels averaged when deciding whether form is poor. */
export const DEMOTE_FORM_LEVELS = 5;

/** Ceiling on a level's score when it was lost or abandoned. */
export const FAILED_SCORE_CAP = 0.35;
export const FORFEIT_SCORE = 0.15;

/** How much each skill counts in a level's score (teamwork is left out when flying alone). */
export const SCORE_WEIGHTS = {
  survival: 0.2,
  accuracy: 0.1,
  evasion: 0.13,
  tempo: 0.1,
  threat: 0.1,
  composure: 0.07,
  discipline: 0.12,
  teamwork: 0.18,
} as const;
export type SkillPart = keyof typeof SCORE_WEIGHTS;

/** Average recent score needed to leave rank `index`. */
export const formBar = (index: number): number => 0.7 + 0.0055 * Math.max(0, index);

/** Minimum averages needed on top of the overall score. */
export interface Standards {
  form: number;
  accuracy: number;
  survival: number;
  evasion: number;
  teamwork: number;
  /** Most revives / maydays per level. */
  revives: number;
  maydays: number;
}
export function standards(index: number): Standards {
  const t = tierOf(index);
  return {
    form: formBar(index),
    accuracy: 0.68 + 0.02 * t,
    survival: 0.64 + 0.015 * t,
    evasion: 0.58 + 0.03 * t,
    // Cadets may still be flying alone; everyone above has to work with a squad.
    teamwork: t === 0 ? 0 : 0.5 + 0.04 * t,
    revives: Math.max(0.2, 1.5 - 0.13 * t),
    maydays: Math.max(0.1, 1 - 0.09 * t),
  };
}
/** Squad levels needed in the form window before teamwork can be judged. */
export const TEAM_LEVELS_NEEDED = 3;

// ---------------------------------------------------------------- tasks

export type TaskKind =
  | 'cleanWaves' | 'dodge' | 'sharp' | 'chain' | 'medics' // skill
  | 'noRevive' | 'bossHealthy' | 'noMayday' // discipline
  | 'calls' | 'rescue' | 'joint' | 'wingSafe' | 'cover'; // teamwork

export interface RankTask {
  kind: TaskKind;
  target: number;
  text: string;
}

const SKILL: readonly TaskKind[] = ['cleanWaves', 'dodge', 'sharp', 'chain', 'medics'];
const DISCIPLINE: readonly TaskKind[] = ['noRevive', 'bossHealthy', 'noMayday'];
const TEAM: readonly TaskKind[] = ['calls', 'joint', 'wingSafe', 'rescue', 'cover'];
/** Cadets get a third solo task instead of a squad one. */
const CADET_THIRD: readonly TaskKind[] = ['chain', 'sharp', 'medics'];

/** Kills in one chain, and accuracy, that the matching tasks ask for. */
export const TASK_CHAIN = 14;
export const TASK_ACCURACY = 0.85;
/** Seconds a wingman must have been out for a level to count as flown together. */
export const TASK_WING_SECONDS = 45;

const s = (n: number): string => (n === 1 ? '' : 'S');
const TASKS: Readonly<Record<TaskKind, { target: (tier: number) => number; text: (n: number) => string }>> = {
  cleanWaves: { target: (t) => 12 + t * 4, text: (n) => `CLEAR ${n} WAVES WITHOUT TAKING A HIT` },
  dodge: { target: (t) => 250 + t * 150, text: (n) => `DODGE ${n} ENEMY SHOTS AT CLOSE RANGE` },
  sharp: { target: (t) => 3 + Math.floor(t / 2), text: (n) => `CLEAR ${n} LEVEL${s(n)} WITH A GUNNERY SCORE OF 85%` },
  chain: { target: (t) => 2 + t, text: (n) => `CHAIN ${TASK_CHAIN} KILLS IN ${n} DIFFERENT LEVELS` },
  medics: { target: (t) => 2 + Math.floor(t / 2), text: (n) => `KILL ${n} MEDICS BEFORE THEY HEAL ANYTHING` },
  noRevive: { target: (t) => 3 + Math.floor(t / 2), text: (n) => `CLEAR ${n} LEVEL${s(n)} WITHOUT A REVIVE` },
  bossHealthy: { target: (t) => 1 + Math.floor(t / 3), text: (n) => `BEAT ${n} BOSS${n === 1 ? '' : 'ES'} WITH OVER HALF YOUR HULL` },
  noMayday: { target: (t) => 4 + Math.floor(t / 2), text: (n) => `CLEAR ${n} LEVELS WITHOUT A MAYDAY` },
  calls: { target: (t) => 8 + t * 4, text: (n) => `MAKE ${n} WELL-TIMED WINGMAN CALLS` },
  rescue: { target: (t) => 3 + t * 2, text: (n) => `BRING ${n} BADLY HURT WINGMEN HOME ALIVE` },
  joint: { target: (t) => 120 + t * 60, text: (n) => `SCORE ${n} JOINT KILLS WITH YOUR WINGMEN` },
  wingSafe: { target: (t) => 2 + Math.floor(t / 2), text: (n) => `CLEAR ${n} LEVELS TOGETHER WITH NO WINGMAN LOST` },
  cover: { target: (t) => 80 + t * 40, text: (n) => `SHOOT ${n} ENEMIES OFF A WINGMAN'S TAIL` },
};

/** The three tasks a pilot must finish to leave rank `index`. */
export function tasksFor(index: number): RankTask[] {
  if (index < 0 || index >= RANK_COUNT - 1) return [];
  const t = tierOf(index);
  const pick = (list: readonly TaskKind[]): TaskKind => list[index % list.length]!;
  return [pick(SKILL), pick(DISCIPLINE), t === 0 ? pick(CADET_THIRD) : pick(TEAM)].map((kind) => {
    const target = TASKS[kind].target(t);
    return { kind, target, text: TASKS[kind].text(target) };
  });
}

// ---------------------------------------------------------------- hardness

/** After demotions the fight stays at most this many steps above the pilot's rank. */
export const HARDNESS_KEEP = 3;
/** Per rank step: alien hull, alien damage, alien shot speed and wave size. */
export const HARDNESS = { hull: 0.012, damage: 0.01, shotSpeed: 0.014, budget: 0.01 } as const;
