/**
 * Hero ship tuning. Pure data: change numbers here to rebalance.
 *
 * Values come from the v0.4 prototype (legacy/prototype/data.js), scaled by 1.5
 * for distances and speeds because the new canvas is 1080 units tall instead of 800.
 * The heavy-shot and signature reworks from GAME_DESIGN.md land in Milestone 2.
 */

export type ShipId = 'falcon' | 'hammer' | 'viper' | 'lancer' | 'hornet' | 'tempest';
export type WeaponKind = 'pulse' | 'shotgun' | 'flame' | 'rail' | 'missile' | 'arc';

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
}

export interface ShipDef {
  id: ShipId;
  name: string;
  role: string;
  color: number;
  hull: number;
  speed: number;
  /** Acceleration rate constant (higher = snappier). */
  handling: number;
  radius: number;
  /** Sprite draw size relative to radius. */
  drawScale: number;
  price: number;
  weapon: WeaponDef;
}

export const SHIPS: Readonly<Record<ShipId, ShipDef>> = {
  falcon: {
    id: 'falcon', name: 'Falcon', role: 'Interceptor', color: 0x38e8ff,
    hull: 120, speed: 380, handling: 7, radius: 24, drawScale: 3.6, price: 0,
    weapon: {
      kind: 'pulse', cooldown: 0.12, damage: 10, range: 700, projectileSpeed: 1500, lifetime: 0.62,
      size: 9, homing: 2.5, knockback: 70, spin: 1.5, stagger: 0.05,
    },
  },
  hammer: {
    id: 'hammer', name: 'Hammer', role: 'Heavy gunship', color: 0xff9a3c,
    hull: 230, speed: 300, handling: 5, radius: 29, drawScale: 3.6, price: 450,
    weapon: {
      kind: 'shotgun', cooldown: 0.55, damage: 8, range: 340, projectileSpeed: 1250, lifetime: 0.32,
      size: 9, pellets: 7, spread: 0.55, knockback: 160, spin: 3, stagger: 0.25,
    },
  },
  viper: {
    id: 'viper', name: 'Viper', role: 'Flamer', color: 0x4dff88,
    hull: 140, speed: 360, handling: 6.5, radius: 24, drawScale: 3.6, price: 600,
    weapon: {
      kind: 'flame', cooldown: 0.045, damage: 3.6, range: 340, projectileSpeed: 760, lifetime: 0.42,
      size: 20, spread: 0.32, pierce: 3, knockback: 25, spin: 0.6, stagger: 0.04,
    },
  },
  lancer: {
    id: 'lancer', name: 'Lancer', role: 'Sniper', color: 0x9db4ff,
    hull: 90, speed: 330, handling: 6, radius: 23, drawScale: 3.6, price: 650,
    weapon: {
      kind: 'rail', cooldown: 1.0, damage: 64, range: 900, projectileSpeed: 4200, lifetime: 0.3,
      size: 10, pierce: 99, knockback: 260, spin: 4, stagger: 0.5,
    },
  },
  hornet: {
    id: 'hornet', name: 'Hornet', role: 'Missile boat', color: 0xffd23c,
    hull: 120, speed: 345, handling: 6, radius: 26, drawScale: 3.6, price: 750,
    weapon: {
      kind: 'missile', cooldown: 0.5, damage: 16, range: 680, projectileSpeed: 820, lifetime: 1.6,
      size: 10, pellets: 2, homing: 4.5, splash: 90, knockback: 140, spin: 2.5, stagger: 0.2,
    },
  },
  tempest: {
    id: 'tempest', name: 'Tempest', role: 'Storm caller', color: 0xb47dff,
    hull: 110, speed: 345, handling: 6, radius: 26, drawScale: 3.6, price: 900,
    weapon: {
      kind: 'arc', cooldown: 0.6, damage: 18, range: 520, projectileSpeed: 1100, lifetime: 0.6,
      size: 16, chain: 4, chainRange: 300, homing: 3, knockback: 90, spin: 5, stagger: 0.35,
    },
  },
};

export const SHIP_ORDER: readonly ShipId[] = ['falcon', 'hammer', 'viper', 'lancer', 'hornet', 'tempest'];
