/**
 * How good a wingman is, by the Mk of the ship it flies. Upgrading a ship buys
 * a better pilot along with the better hull. Pure data; see docs/modules/SQUAD.md.
 */
export interface PilotSkill {
  /** Share of a hit that gets through while the wingman isn't the player's ship. */
  armour: number;
  /** How far ahead it sees a shot coming, seconds, and the share of shots it notices at all. */
  foresight: number;
  notice: number;
  /** Specials it knows how to use (the first ones of the ship's loadout), and how much longer they take to recharge. */
  specials: number;
  recharge: number;
  /** Seconds it keeps the hunters busy after it has come in. */
  decoy: number;
  /** Flies around a shield instead of shooting at it. */
  flanks: boolean;
}

export const PILOTS: readonly PilotSkill[] = [
  { armour: 0.95, decoy: 5, foresight: 0.5, notice: 0.7, specials: 1, recharge: 1.6, flanks: false },
  { armour: 0.78, decoy: 7, foresight: 0.62, notice: 0.82, specials: 2, recharge: 1.4, flanks: true },
  { armour: 0.62, decoy: 9, foresight: 0.75, notice: 0.92, specials: 3, recharge: 1.2, flanks: true },
  { armour: 0.5, decoy: 12, foresight: 0.9, notice: 1, specials: 4, recharge: 1, flanks: true },
];

export const pilotSkill = (tier = 0): PilotSkill => PILOTS[Math.min(PILOTS.length - 1, Math.max(0, tier))]!;

export const TACTICS = {
  /** Hull shares: below `careful` it keeps its distance, below `leave` it heads home to be repaired. */
  careful: 0.45,
  leave: 0.2,
  /** Unless the player is in more trouble than this: then it stays. */
  loyal: 0.35,
  /** Below this it goes for a repair lying within `reach`, and no drop the player is this near to or flying at. */
  thirsty: 0.65,
  reach: 700,
  yield: 520,
  /** Seconds of faster guns a wingman gets out of a power-up. */
  boost: 8,
  /** Room it keeps to anything that hurts by touch, and to other wingmen. */
  berth: 130,
  spacing: 110,
  /** Shots are given this much room beyond the hull. */
  margin: 26,
  /** Aliens this close to the player, or hunting them, come first. */
  guard: 520,
  /** Seconds between two decisions to use a special, and what makes one worth it. */
  thinkEvery: 0.6,
  crowd: 4,
  crowdRadius: 420,
} as const;
