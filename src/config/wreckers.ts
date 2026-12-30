/**
 * The Wreckers: raiders in ships welded together from stolen wreckage. They
 * fight with what they find: rocks, pods, turrets, your own power-ups. Their
 * hull, speed and cost are in aliens.ts; this is how their tools work.
 *
 * They fill every ordinary battle. The older aliens belong to the Titans and
 * only come with one of their bosses (sim/waves.ts).
 */

/** Ripper: a saw blade that comes back. */
export const SAW = { radius: 17, speed: 620, back: 780, out: 0.7, life: 2.6 } as const;

/** Hookjaw: a hook on a cable. `hull`: how much gunfire the cable takes. */
export const HOOK = {
  radius: 20, speed: 860, reach: 640, hull: 55, width: 15, hold: 5,
  /** The cable is wound in to this length, at this speed; the ship is dragged along at up to `drag`. */
  short: 150, wind: 130, drag: 210,
} as const;

/** Snatcher: what it can see to steal, and how much it carries. */
export const LOOT = { sight: 1300, hold: 3, grab: 34 } as const;

/** Slinger: its magnet picks up loose pieces up to this size. */
export const MAGNET = { reach: 430, biggest: 80, aim: 0.95, speed: 690, thrown: 1.5, scrap: 42 } as const;

/** Welder: a beam to a friend. It keeps off most of the damage, and burns whoever flies through it. */
export const BEAM = { reach: 480, leak: 0.25, width: 10, every: 0.4 } as const;

/** Crusher: jaws that stand open for a while and pull in whatever is in front of them. */
export const JAWS = {
  open: 3.2, halfAngle: 0.7, reach: 640, pull: 190,
  /** Damage it takes: through the armour, from blasts, and into the open jaws. */
  leak: 0.28, blast: 0.5, inside: 1.5,
  /** Share of its hull a swallowed fuel pod takes. */
  pod: 0.15,
} as const;
