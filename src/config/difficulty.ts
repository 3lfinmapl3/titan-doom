/**
 * Difficulty modes and Threat Director tuning. See docs/THREAT_DIRECTOR.md.
 */

export type DifficultyMode = 'learner' | 'adaptive' | 'lieutenant' | 'commander';

export interface ModeDef {
  name: string;
  /** Lowest pressure (fraction below a level's base difficulty). */
  floor: number;
  /** Highest pressure above base. */
  ceiling: number;
  /** Emergency auto-call policy. */
  emergency: 'always' | 'director' | 'oncePerLevel' | 'never';
  /** Whether the player may switch emergency calls off. */
  emergencyToggle: boolean;
  /** One line for the Settings screen. */
  blurb: string;
}

export const MODES: Readonly<Record<DifficultyMode, ModeDef>> = {
  learner: { name: 'Learner', floor: -0.6, ceiling: 0.1, emergency: 'always', emergencyToggle: false,
    blurb: 'Gentler waves; your squad always answers a mayday.' },
  adaptive: { name: 'Adaptive', floor: -0.3, ceiling: 0.3, emergency: 'director', emergencyToggle: true,
    blurb: 'The Threat Director tunes every wave to how you play.' },
  lieutenant: { name: 'Lieutenant', floor: -0.1, ceiling: 0.3, emergency: 'oncePerLevel', emergencyToggle: true,
    blurb: 'Tougher floor; one emergency call per level.' },
  commander: { name: 'Commander', floor: 0, ceiling: 0.4, emergency: 'never', emergencyToggle: false,
    blurb: 'Never eases off. No emergency calls. For veterans.' },
};

export const MODE_ORDER: readonly DifficultyMode[] = ['learner', 'adaptive', 'lieutenant', 'commander'];

export const DIRECTOR = {
  /** Pressure loop period, seconds. */
  tick: 10,
  /** Max pressure change per tick. */
  maxStep: 0.03,
  /** Rating model (Elo/Glicko-style). */
  startRating: 1000,
  startUncertainty: 350,
  minUncertainty: 60,
  /** Uncertainty regained per day away (never rating). */
  uncertaintyPerDay: 25,
  /** Pressure per 1000 rating points above the start rating. */
  pressurePerRating: 0.35,
  /** Breaks this long (days) get a rust grace. */
  rustDays: 3,
  rustWaves: 2,
  rustPressure: -0.1,
  /** Rating spread over which wave outcomes swing from 0 to 1 expectation. */
  eloScale: 400,
  /** Base rating of a wave = this + budget x perBudget. */
  waveRatingBase: 820,
  waveRatingPerBudget: 14,
  /** Performance component weights (must sum to 1). */
  weights: {
    survival: 0.25,
    efficiency: 0.15,
    threat: 0.15,
    priority: 0.1,
    evasion: 0.1,
    selfReliance: 0.1,
    composure: 0.1,
    streak: 0.05,
  },
  /** Plateau: rating moved less than this over the window → stop raising the bar. */
  plateauWindow: 40,
  plateauDelta: 25,
  history: 30,
} as const;

/** Pilot Rank tiers; each has divisions III, II, I. */
export const RANK_TIERS = ['Cadet', 'Ensign', 'Flight Officer', 'Wing Leader', 'Squadron Leader', 'Commodore', 'Admiral', 'Titan Slayer'] as const;
export const RANK_BASE_RATING = 900;
export const RANK_STEP = 60;
export const RANK_DEMOTE_BUFFER = 40;
export const RANK_DEMOTE_WAVES = 5;
export const RANK_PROMO_PROTECT_LEVELS = 3;
export const RANK_PROMO_MAX_UNCERTAINTY = 180;
