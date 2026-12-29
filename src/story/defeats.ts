/**
 * How often a mission was lost in a row. Kept in memory only: a win, or closing
 * the game, sets it back to zero.
 */
const lost = new Map<number, number>();
/** Losing this often in a row brings no help yet. */
const PATIENCE = 2;

export const defeats = {
  add: (mission: number): void => void lost.set(mission, (lost.get(mission) ?? 0) + 1),
  clear: (mission: number): void => void lost.delete(mission),
  /** Steps of help: none before the third defeat in a row, then one more with each. */
  ease: (mission: number): number => Math.max(0, (lost.get(mission) ?? 0) - PATIENCE),
};
