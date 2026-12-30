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
  learner: { name: 'Learner', floor: -0.6, ceiling: 0.3, emergency: 'always', emergencyToggle: false,
    blurb: 'Gentler waves; your squad always answers a mayday.' },
  adaptive: { name: 'Adaptive', floor: -0.3, ceiling: 1.8, emergency: 'director', emergencyToggle: true,
    blurb: 'The Threat Director tunes every wave to how you play.' },
  lieutenant: { name: 'Lieutenant', floor: 0, ceiling: 1.9, emergency: 'oncePerLevel', emergencyToggle: true,
    blurb: 'Tougher floor; one emergency call per level.' },
  commander: { name: 'Commander', floor: 0.25, ceiling: 2.1, emergency: 'never', emergencyToggle: false,
    blurb: 'Never eases off. No emergency calls. For veterans.' },
};

export const MODE_ORDER: readonly DifficultyMode[] = ['learner', 'adaptive', 'lieutenant', 'commander'];

export const DIRECTOR = {
  /** Pressure loop period, seconds. */
  tick: 10,
  /** Max pressure change per tick. */
  maxStep: 0.06,
  /**
   * The strain loop: how much of the hull a wave costs, healed or not, is
   * compared with what a good fight should cost, and the next one is that much
   * harder or easier. A wreck counts as `wreck` more hull.
   */
  strain: { target: 0.36, wreck: 0.8, most: 1.6, gain: 0.3, up: 0.07, down: 0.26, least: -0.5, highest: 1.6 },
  /** After this many waves in a row above `hard`, one that lets the player breathe. */
  rest: { hard: 0.62, after: 2, ease: 0.25 },
  /** How far the pressure may move at once between two waves. */
  waveStep: 0.22,
  /** Aliens get cleverer first, then more, and tougher last: pressure where each begins, and the span of the first. */
  cunning: { from: -0.15, span: 0.75 },
  hull: { from: 0.9, per: 0.5 },
  /** Rating model (Elo/Glicko-style). */
  startRating: 1000,
  startUncertainty: 350,
  minUncertainty: 60,
  /** Uncertainty regained per day away (never rating). */
  uncertaintyPerDay: 25,
  /** Pressure per 1000 rating points above the start rating. */
  pressurePerRating: 1.3,
  /** Pressure taken off for every level lost in a row, and the most it can be. */
  failRelief: 0.08,
  failReliefMax: 0.28,
  /** Breaks this long (days) get a rust grace. */
  rustDays: 3,
  rustWaves: 2,
  rustPressure: -0.1,
  /** Rating spread over which wave outcomes swing from 0 to 1 expectation. */
  eloScale: 400,
  /**
   * Rating of a wave = this + budget x perBudget. Tuned so an average pilot at
   * the start rating roughly breaks even on level 1-3 waves; re-tune it
   * whenever wave budgets change, or every pilot's rating drifts.
   */
  waveRatingBase: 780,
  waveRatingPerBudget: 6,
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
