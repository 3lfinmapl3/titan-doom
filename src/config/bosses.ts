/**
 * Boss Forge: bosses built from existing alien types.
 *
 * Each boss is a bigger, tougher version of a regular alien with an extra
 * power. The Threat Director decides when the player is ready for which boss
 * (by `rating`), so a strong player can meet one as early as level 3. Tier
 * II/III versions return later with more hull and damage.
 */
import type { AlienBehaviour, AlienId } from './aliens';

export type BossId = 'stingerMothership' | 'motherMedic' | 'juggernautAlpha' | 'hiveQueen' | 'leviathan' | 'titan';

export interface BossDef {
  id: BossId;
  name: string;
  base: AlienId;
  behaviour: AlienBehaviour;
  /** Skill rating at which a player is considered ready (tier I). */
  rating: number;
  /** Draw/collision size multiplier vs the base alien. */
  scale: number;
  hullMul: number;
  damageMul: number;
  /** Escort roster brought in with the boss. */
  escorts: AlienId[];
  intro: string;
}

export const BOSSES: Readonly<Record<BossId, BossDef>> = {
  stingerMothership: {
    id: 'stingerMothership', name: 'Stinger Mothership', base: 'stinger', behaviour: 'mothership',
    rating: 1080, scale: 3.2, hullMul: 32, damageMul: 1.6,
    escorts: ['stinger', 'stinger', 'stinger', 'drone'],
    intro: 'MOTHERSHIP SIGNATURE DETECTED. IT LAUNCHES STINGERS. TAKE IT DOWN.',
  },
  motherMedic: {
    id: 'motherMedic', name: 'Mother Medic', base: 'medic', behaviour: 'mender',
    rating: 1220, scale: 2.3, hullMul: 9, damageMul: 0,
    escorts: ['juggernaut', 'splitter', 'splitter', 'drone', 'stinger', 'stinger'],
    intro: 'MOTHER MEDIC INBOUND. IT HEALS EVERYTHING NEAR IT. KILL IT FIRST.',
  },
  juggernautAlpha: {
    id: 'juggernautAlpha', name: 'Juggernaut Alpha', base: 'juggernaut', behaviour: 'warlord',
    rating: 1350, scale: 1.9, hullMul: 5, damageMul: 1.5,
    escorts: ['juggernaut', 'medic', 'stinger', 'stinger', 'stinger'],
    intro: 'ALPHA JUGGERNAUT. SHIELD AHEAD, SHOCKWAVE CLOSE IN. FLANK IT.',
  },
  hiveQueen: {
    id: 'hiveQueen', name: 'Hive Queen', base: 'splitter', behaviour: 'broodmother',
    rating: 1290, scale: 3.4, hullMul: 26, damageMul: 1.3,
    escorts: ['splitter', 'splitter', 'drone', 'drone'],
    intro: 'HIVE QUEEN DETECTED. SHE LAYS BROOD NESTS. BURN THE EGGS, THEN HER.',
  },
  leviathan: {
    id: 'leviathan', name: 'Leviathan', base: 'leviathanHead', behaviour: 'serpent',
    rating: 1410, scale: 1, hullMul: 1, damageMul: 1,
    escorts: ['stinger', 'stinger', 'drone', 'cloaker'],
    intro: 'LEVIATHAN IN THE FIELD. ITS HEAD IS ARMOURED. CUT THE BODY DOWN FIRST.',
  },
  titan: {
    id: 'titan', name: 'TITAN', base: 'titan', behaviour: 'boss',
    rating: 1480, scale: 1, hullMul: 1, damageMul: 1,
    escorts: ['splitter', 'drone', 'drone', 'stinger', 'stinger'],
    intro: 'TITAN-CLASS LIFEFORM. ALL WINGS, ENGAGE.',
  },
};

export const BOSS_ORDER: readonly BossId[] = ['stingerMothership', 'motherMedic', 'hiveQueen', 'juggernautAlpha', 'leviathan', 'titan'];

/** Tier multipliers for returning bosses (tier index 0..2). */
export const BOSS_TIER = [
  { hull: 1, damage: 1 },
  { hull: 1.4, damage: 1.2 },
  { hull: 1.9, damage: 1.4 },
] as const;

/** Rating added per tier when judging readiness. */
export const BOSS_TIER_RATING = 160;
/** Minimum levels between bosses, and the longest gap before one is forced. */
export const BOSS_MIN_GAP = 2;
export const BOSS_MAX_GAP = 5;
/** Earliest level a boss can appear. */
export const BOSS_FIRST_LEVEL = 3;

/** Leviathan: body segments at tier I (+2 per tier), and gap between parts as a share of their radii. */
export const SERPENT_SEGMENTS = 7;
export const SERPENT_SPACING = 1.25;
