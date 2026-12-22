/**
 * Campaign level structure and rewards.
 */
import type { AlienId } from './aliens';

/** Waves in a regular level. Boss levels add the boss wave on top. */
/** Waves in a regular level (about 40 s each, so a level runs 5+ minutes). */
export const wavesInLevel = (level: number): number => Math.min(11, 7 + Math.floor((level - 1) / 4));

/** Base threat budget of a wave (before the Threat Director's pressure). */
export const waveBudget = (level: number, wave: number): number => 6 + level * 2.4 + wave * 1.5;

/** Hard cap on aliens alive at once, so phones keep 60 fps and screens stay readable. */
export const MAX_ALIVE = 44;

/** Aliens get tougher every level: hull and damage multipliers. */
export const alienHullScale = (level: number): number => 1 + 0.05 * (level - 1);
export const alienDamageScale = (level: number): number => 1 + 0.035 * (level - 1);

/** Tutorial training range: two small waves, released by the Commander. */
export const TRAINING_WAVES: readonly (readonly AlienId[])[] = [
  ['stinger', 'stinger', 'stinger', 'stinger'],
  ['stinger', 'stinger', 'stinger', 'drone', 'drone'],
];

/** Rewards. */
export const EXP_PER_KILL_COST = 2;
export const EXP_LEVEL_CLEAR = (level: number): number => 40 + 15 * level;
export const TECH_LEVEL_CLEAR = (level: number): number => 1 + Math.floor(level / 3);

/** Seconds of slow motion after the last kill of a level before the results appear. */
export const VICTORY_SLOWMO = 1.6;
