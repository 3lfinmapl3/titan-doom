/**
 * What drifts in space besides ships: rocks and wreckage, and the devices
 * hidden among them. Everything here works on everyone: it hurts, blocks and
 * helps the player and the aliens alike.
 */
import type { AlienBehaviour } from './aliens';

/** What the drifting pieces of a territory are made of. */
export type RockLook = 'titan' | 'asteroid' | 'ice' | 'yard';
export type DeviceKind = 'mine' | 'fuel' | 'wire' | 'well' | 'turret';
export type TerritoryId = 'titan' | 'belt' | 'comets' | 'yard';

export interface Territory {
  looks: readonly RockLook[];
  /** Pieces around the ship while it is quiet, and while a fight is on. */
  calm: number;
  busy: number;
  /** Seconds between comets while it is quiet; null = none pass here. */
  comets: number | null;
  /** How often each device turns up, relative to the others. */
  devices: Readonly<Partial<Record<DeviceKind, number>>>;
}

export const TERRITORIES: Readonly<Record<TerritoryId, Territory>> = {
  // What the Titan's wars have left behind.
  titan: { looks: ['titan'], calm: 14, busy: 8, comets: null, devices: { mine: 4, turret: 2, wire: 1 } },
  // Open space.
  belt: { looks: ['asteroid', 'asteroid', 'ice'], calm: 15, busy: 9, comets: 15, devices: { fuel: 3, well: 1, mine: 1 } },
  comets: { looks: ['ice', 'ice', 'asteroid'], calm: 12, busy: 7, comets: 8, devices: { well: 2, fuel: 2, mine: 1 } },
  // The busy space around the station.
  yard: { looks: ['yard'], calm: 11, busy: 7, comets: 24, devices: { fuel: 4, wire: 2, turret: 2 } },
};
/** Campaign territories, in the order of the battle backdrops. */
export const LEVEL_TERRITORY: readonly TerritoryId[] = ['belt', 'comets', 'titan', 'yard'];

/** First campaign level each device appears on: one new thing at a time. */
export const DEVICE_FROM_LEVEL: Readonly<Record<DeviceKind, number>> = { fuel: 1, mine: 2, turret: 3, wire: 4, well: 5 };
export const MAX_DEVICES = 4;

export const ROCK = {
  minRadius: 38, maxRadius: 92,
  /** Hull of the biggest piece; small ones have far less (see rockHull). */
  hull: 200,
  /** Pieces this big shrug off weak shots: hits below `armour` do only `leak` of their damage. */
  bigRadius: 66, armour: 14, leak: 0.4,
  /** Bigger pieces break into fragments of this share of their size. */
  splitRadius: 56, fragment: 0.42,
  /** Drift faster than this wears off. */
  drift: 40,
} as const;

/** Comets: fast, tough and never stopping. `lane` = seconds the path is shown ahead of it. */
export const COMET = { radius: 46, speed: 620, hull: 160, distance: 1750, life: 7, lane: 1.6, shipDamage: 12, alienDamage: 120 } as const;

/** Damage of a knock against a rock: to ships at full harm, and to aliens per unit of speed over `safe`. */
export const KNOCK = { ship: 2.5, wingman: 0.35, safe: 100, alien: 0.17, thrown: 1.7 } as const;

export const MINE = { trigger: 150, seekTrigger: 185, fuse: 0.4, blast: 250, shipDamage: 11, alienDamage: 80, hull: 14 } as const;
export const FUEL = { radius: 27, blast: 250, shipDamage: 10, alienDamage: 100, hull: 12, chain: 0.13 } as const;
export const WIRE = { span: 320, width: 8, shipDamage: 7, alienDamage: 60, stun: 1.3, emp: 3, jam: 0.7, rest: 2.6, hull: 30 } as const;
export const WELL = { radius: 470, core: 48, ship: 250, current: 170, alien: 420, rock: 260, shot: 1500, alienDamage: 18, shipDamage: 2, tick: 0.4, life: 50 } as const;
export const TURRET = { claim: 100, range: 660, every: 0.3, damage: 13, alienDamage: 7, speed: 980, life: 13, rest: 9 } as const;

/** Share of a kill's EXP added when the surroundings did the work. */
export const TRAP_KILL_BONUS = 0.5;

/**
 * How well an alien reads its surroundings, 0..1. `dodge`: steers around rocks.
 * `wary`: also around mines and wires. `cover`: hides behind rocks between
 * shots. `sniper`: shoots fuel pods next to a ship. Low values can be baited.
 */
export interface Wits {
  dodge: number;
  wary?: boolean;
  cover?: boolean;
  sniper?: boolean;
}

export const WITS: Readonly<Partial<Record<AlienBehaviour, Wits>>> = {
  dasher: { dodge: 0.55 },
  sniper: { dodge: 1, wary: true, cover: true, sniper: true },
  gunner: { dodge: 0.7, cover: true },
  swarmer: { dodge: 0.25 },
  healer: { dodge: 1, wary: true, cover: true },
  stalker: { dodge: 1, wary: true },
  // The Wreckers live among scrap. The two that work with rocks don't avoid them.
  ripper: { dodge: 0.6 },
  hookjaw: { dodge: 0.7 },
  snatcher: { dodge: 1, wary: true },
  welder: { dodge: 0.8, wary: true },
};
