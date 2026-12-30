/**
 * Hero ship tuning. Pure data: change numbers here to rebalance.
 *
 * Every ship has:
 * - a primary weapon (hold FIRE),
 * - a heavy shot (keep holding FIRE until the charge ring fills, then release),
 * - a signature trait baked into its weapons (burn, EMP, shield-breaking...).
 *
 * Distances and speeds are in world units (the screen is 1080 units tall).
 */

export type ShipId = 'falcon' | 'hammer' | 'viper' | 'lancer' | 'hornet' | 'tempest';
export type WeaponKind = 'pulse' | 'shotgun' | 'flame' | 'rail' | 'missile' | 'arc';
export type HeavyKind = 'hellfire' | 'breaker' | 'napalm' | 'solarLance' | 'carpet' | 'stormOrb';

export interface WeaponDef {
  kind: WeaponKind;
  /** Seconds between shots. */
  cooldown: number;
  damage: number;
  /** Auto-aim acquires targets within this distance. */
  range: number;
  projectileSpeed: number;
  /** Projectile lifetime in seconds. */
  lifetime: number;
  /** Projectile collision radius. */
  size: number;
  pellets?: number;
  /** Total spread angle for multi-pellet weapons, radians. */
  spread?: number;
  /** How many aliens a projectile passes through before it's spent. */
  pierce?: number;
  /** Extra jumps for chain lightning. */
  chain?: number;
  chainRange?: number;
  /** Area damage radius on impact. */
  splash?: number;
  /** Homing turn rate, radians per second. */
  homing?: number;
  /** Impulse applied to the alien on hit (world units/s before mass). */
  knockback: number;
  /** Spin impulse on hit, radians/s. */
  spin: number;
  /** Seconds the hit alien holds its fire. */
  stagger: number;
  /** Sets the target on fire: damage per second for `seconds`. Burning aliens can't be healed. */
  burn?: { dps: number; seconds: number };
  /** Seconds of EMP on hit: Medic beams and Juggernaut shields switch off. */
  emp?: number;
  /** Ignores Juggernaut shields. */
  pierceShields?: boolean;
}

export interface HeavyDef {
  kind: HeavyKind;
  name: string;
  /** Seconds of holding FIRE to charge. */
  charge: number;
  /** Seconds before it can charge again. */
  cooldown: number;
  damage: number;
  radius: number;
}

export interface ShipDef {
  id: ShipId;
  name: string;
  role: string;
  color: number;
  /** A friend that could be taken for an enemy: a glow and a ring in this colour. */
  aura?: number;
  hull: number;
  speed: number;
  /** Acceleration rate constant (higher = snappier). */
  handling: number;
  radius: number;
  /** Sprite draw size relative to radius. */
  drawScale: number;
  /** Texture to draw in place of the usual one (story). */
  look?: string;
  price: number;
  /** Upgrade tier 0..3 (picks the T0-T3 art). Set by the fleet; 0 in the base table. */
  tier?: number;
  /** Special powers equipped, by id. Set by the fleet. */
  specials?: readonly string[];
  /** One-line description of what makes the ship special. */
  signature: string;
  weapon: WeaponDef;
  heavy: HeavyDef;
}

export const SHIPS: Readonly<Record<ShipId, ShipDef>> = {
  falcon: {
    id: 'falcon', name: 'Falcon', role: 'Interceptor', color: 0x38e8ff,
    hull: 130, speed: 380, handling: 7, radius: 24, drawScale: 3.6, price: 0,
    signature: 'Critical hits stagger enemies',
    weapon: {
      kind: 'pulse', cooldown: 0.11, damage: 11, range: 700, projectileSpeed: 1500, lifetime: 0.62,
      size: 10, homing: 2.5, knockback: 90, spin: 2, stagger: 0.08,
    },
    heavy: { kind: 'hellfire', name: 'Hellfire Salvo', charge: 0.7, cooldown: 4, damage: 34, radius: 85 },
  },
  hammer: {
    id: 'hammer', name: 'Hammer', role: 'Heavy gunship', color: 0xff9a3c,
    hull: 240, speed: 300, handling: 5, radius: 29, drawScale: 3.6, price: 450,
    signature: 'Thunder cannon: random loads, explosive every 2-3 shots. Triple damage to shields',
    weapon: {
      // Six pellets' worth of damage per shot, whatever the load (see HAMMER_LOADS in weapons.ts).
      kind: 'shotgun', cooldown: 0.62, damage: 13, range: 520, projectileSpeed: 1350, lifetime: 0.44,
      size: 15, pellets: 6, spread: 0.3, knockback: 300, spin: 5, stagger: 0.35,
    },
    heavy: { kind: 'breaker', name: 'Breaker Round', charge: 0.8, cooldown: 5, damage: 0, radius: 34 },
  },
  viper: {
    id: 'viper', name: 'Viper', role: 'Flamer', color: 0x4dff88,
    hull: 150, speed: 360, handling: 6.5, radius: 24, drawScale: 3.6, price: 600,
    signature: 'Scorched: burning enemies cannot be healed, and fire spreads',
    weapon: {
      kind: 'flame', cooldown: 0.04, damage: 4.5, range: 380, projectileSpeed: 900, lifetime: 0.45,
      size: 22, spread: 0.34, pierce: 4, knockback: 60, spin: 1, stagger: 0.06,
      burn: { dps: 9, seconds: 3 },
    },
    heavy: { kind: 'napalm', name: 'Napalm Bomb', charge: 0.7, cooldown: 5, damage: 32, radius: 190 },
  },
  lancer: {
    id: 'lancer', name: 'Lancer', role: 'Sniper', color: 0x9db4ff,
    hull: 100, speed: 330, handling: 6, radius: 23, drawScale: 3.6, price: 650,
    signature: 'Rails pierce everything, shields included',
    weapon: {
      kind: 'rail', cooldown: 0.95, damage: 70, range: 920, projectileSpeed: 4200, lifetime: 0.3,
      size: 11, pierce: 99, knockback: 300, spin: 5, stagger: 0.6, pierceShields: true,
    },
    heavy: { kind: 'solarLance', name: 'Solar Lance', charge: 0.9, cooldown: 6, damage: 190, radius: 46 },
  },
  hornet: {
    id: 'hornet', name: 'Hornet', role: 'Missile boat', color: 0xffd23c,
    hull: 130, speed: 345, handling: 6, radius: 26, drawScale: 3.6, price: 750,
    signature: 'Explosions chain into each other',
    weapon: {
      kind: 'missile', cooldown: 0.5, damage: 17, range: 680, projectileSpeed: 820, lifetime: 1.6,
      size: 11, pellets: 2, homing: 4.5, splash: 100, knockback: 180, spin: 3, stagger: 0.25,
    },
    heavy: { kind: 'carpet', name: 'Carpet Bombing', charge: 0.8, cooldown: 6, damage: 45, radius: 115 },
  },
  tempest: {
    id: 'tempest', name: 'Tempest', role: 'Storm caller', color: 0xb47dff,
    hull: 120, speed: 345, handling: 6, radius: 26, drawScale: 3.6, price: 900,
    signature: 'EMP: shuts off Medic healing and Juggernaut shields for 3 s',
    weapon: {
      kind: 'arc', cooldown: 0.55, damage: 20, range: 560, projectileSpeed: 1150, lifetime: 0.6,
      size: 18, chain: 4, chainRange: 320, homing: 3, knockback: 110, spin: 6, stagger: 0.4, emp: 3,
    },
    heavy: { kind: 'stormOrb', name: 'Storm Orb', charge: 0.8, cooldown: 6, damage: 16, radius: 280 },
  },
};

export const SHIP_ORDER: readonly ShipId[] = ['falcon', 'hammer', 'viper', 'lancer', 'hornet', 'tempest'];

/** Rough power score used to pick "the strongest" ship for emergencies and takeovers. */
export const shipPower = (id: ShipId): number => SHIPS[id].price + SHIPS[id].hull;
