/**
 * Power-ups dropped in battle (and later sold in the Store).
 * Timed effects last `seconds`; at most MAX_ACTIVE run at once.
 */

export type PowerUpKind = 'armourPiercing' | 'explosive' | 'overcharge' | 'ricochet' | 'rapidFire' | 'repair';
export type DropKind = PowerUpKind | 'tech';

export interface PowerUpDef {
  kind: PowerUpKind;
  name: string;
  color: number;
  glyph: string;
  seconds: number;
  /** Relative drop weight. */
  weight: number;
}

export const POWERUPS: Readonly<Record<PowerUpKind, PowerUpDef>> = {
  armourPiercing: { kind: 'armourPiercing', name: 'Armour-Piercing', color: 0x9db4ff, glyph: 'AP', seconds: 9, weight: 12 },
  explosive: { kind: 'explosive', name: 'Explosive Rounds', color: 0xff7a3c, glyph: 'EX', seconds: 8, weight: 12 },
  overcharge: { kind: 'overcharge', name: 'Overcharge', color: 0xff4d6d, glyph: 'OC', seconds: 7, weight: 10 },
  ricochet: { kind: 'ricochet', name: 'Ricochet', color: 0xffd23c, glyph: 'RC', seconds: 9, weight: 10 },
  rapidFire: { kind: 'rapidFire', name: 'Rapid Fire', color: 0x38e8ff, glyph: 'RF', seconds: 8, weight: 12 },
  repair: { kind: 'repair', name: 'Hull Repair', color: 0x5cff8a, glyph: '+', seconds: 0, weight: 0 },
};

export const MAX_ACTIVE_POWERUPS = 2;
export const DROP_CHANCE = 0.047;
/**
 * Repairs are rolled apart from the other power-ups, by need. A big alien
 * always leaves one for a ship below `hurt`; at most `max` lie around at once, and `perLevel`
 * is all a level gives. Only a player who is nearly down gets one beyond that.
 */
export const REPAIR_DROP = { small: 0.045, big: 0.35, hurt: 0.5, hurtMul: 2, max: 2, perLevel: 5 } as const;
export const DROP_LIFETIME = 14;
export const PICKUP_RADIUS = 70;
/** Drops drift toward the player inside this radius. */
export const MAGNET_RADIUS = 180;

/** Effect strengths. */
export const OVERCHARGE_DAMAGE = 1.6;
export const OVERCHARGE_SIZE = 1.5;
export const RAPID_FIRE_COOLDOWN = 0.55;
export const EXPLOSIVE_SPLASH = 70;
export const REPAIR_AMOUNT = 0.35;
/** Wingmen in the fight get this much from the player's repair. */
export const WING_REPAIR = 0.25;
