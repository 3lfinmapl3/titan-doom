/**
 * Campaign level structure and rewards.
 */

/** Waves in a regular level. Boss levels add the boss wave on top. */
export const wavesInLevel = (level: number): number => 3 + (level >= 3 ? 1 : 0) + (level >= 6 ? 1 : 0);

/** Base threat budget of a wave (before the Threat Director's pressure). */
export const waveBudget = (level: number, wave: number): number => 3 + level * 1.6 + wave * 1.1;

/** Hard cap on aliens alive at once, so phones keep 60 fps and screens stay readable. */
export const MAX_ALIVE = 34;

/** Rewards. */
export const EXP_PER_KILL_COST = 3;
export const EXP_LEVEL_CLEAR = (level: number): number => 40 + 15 * level;
export const TECH_LEVEL_CLEAR = (level: number): number => 1 + Math.floor(level / 3);

/** Seconds of slow motion after the last kill of a level before the results appear. */
export const VICTORY_SLOWMO = 1.6;
