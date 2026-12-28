/** How big aliens come apart, and what their wreckage does to the ones around them. */
export const WRECK = {
  /** Seconds a dying ship burns and tumbles before it goes up. */
  burn: { boss: 1, big: 0.42, other: [0.12, 0.8] },
  /** Seconds between the small bursts along its hull. */
  pop: 0.11,
  /** Pieces thrown out. */
  pieces: { boss: 11, big: 6, other: 2 },
  speed: [260, 640],
  life: [1.5, 2.6],
  drag: 0.5,
  /** What a piece does to an alien in its way: a base, plus a share of the hull it was torn from. */
  damage: 14,
  hullShare: 0.09,
  maxDamage: 110,
  /** What bosses take of it. */
  boss: 0.35,
  /** Left of a piece's speed and damage after each hit. */
  dull: 0.55,
  /** Slower than this it only drifts. */
  harmless: 140,
  /** Most pieces in flight. */
  max: 36,
} as const;
