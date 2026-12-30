/**
 * Alien tuning. Pure data.
 *
 * `behaviour` picks the AI routine in sim/systems/alienAI.ts. `mass` scales how
 * far hits push the alien around. Distances and speeds are in world units.
 */

export type AlienId =
  | 'stinger' | 'drone' | 'splitter' | 'spawn' | 'juggernaut' | 'cloaker' | 'medic' | 'titan'
  | 'leviathanHead' | 'leviathanBody' | 'leviathanTail'
  | 'ripper' | 'hookjaw' | 'snatcher' | 'slinger' | 'welder' | 'crusher';
export type AlienBehaviour =
  | 'dasher' | 'sniper' | 'gunner' | 'swarmer' | 'tank' | 'stalker' | 'healer' | 'boss'
  | 'mothership' | 'mender' | 'warlord' | 'broodmother' | 'serpent' | 'segment'
  // The Wreckers.
  | 'ripper' | 'hookjaw' | 'snatcher' | 'slinger' | 'welder' | 'crusher';

export interface AlienDef {
  id: AlienId;
  name: string;
  behaviour: AlienBehaviour;
  color: number;
  hull: number;
  speed: number;
  radius: number;
  drawScale: number;
  /** Texture to draw in place of the usual one (story props). */
  look?: string;
  mass: number;
  /** Damage per shot or per contact hit. */
  damage: number;
  /** Seconds between attacks. */
  attackCooldown: number;
  /** Preferred distance from the target for ranged aliens. */
  keepDistance?: number;
  projectileSpeed?: number;
  /** Threat points used when building waves. */
  cost: number;
  /** First level this alien can appear in. */
  unlockLevel: number;
  /** Fast fragile mobs get a speed boost when the player runs away. */
  chaser?: boolean;
  /** Dashers: lunge speed. Default: four times the cruising speed. */
  dashSpeed?: number;
  /** Death blast radius that hurts other aliens (big aliens only). */
  deathBlast?: number;
  /** Splitter: what it breaks into on death. */
  splitsInto?: { id: AlienId; count: number };
  /** Medic heal per second and radius. */
  heal?: { perSecond: number; radius: number };
  /** Juggernaut frontal shield half-angle (radians) and damage it lets through. */
  shield?: { halfAngle: number; leak: number };
  /** Juggernaut: below 10% hull it arms and detonates when a hero gets this close. */
  proximityBomb?: { trigger: number; radius: number; damage: number };
  /** Can run away when badly hurt and come back with friends. */
  flees?: boolean;
  /** Alien Tech drop chance. */
  techChance: number;
  /** Counts as a big kill for kill cam and Threat Director "threat handling". */
  big?: boolean;
  /** One of the Wreckers (config/wreckers.ts), who fill the ordinary waves. The rest come with the Titans' bosses. */
  wrecker?: boolean;
  /** Out of the yard for too long: extra plates, war paint and trophies on cables. */
  wild?: boolean;
  /** At most this many in one wave. */
  most?: number;
  /** Only appears as part of a boss fight, never in regular waves. */
  bossOnly?: boolean;
  /** Set on bosses built by the Boss Forge. */
  boss?: { id: string; tier: number; name: string };
}

export const ALIENS: Readonly<Record<AlienId, AlienDef>> = {
  stinger: {
    id: 'stinger', name: 'Stinger', behaviour: 'dasher', color: 0xff3e6c,
    hull: 40, speed: 170, radius: 17, drawScale: 3.9, mass: 0.7,
    damage: 9, attackCooldown: 1.6, cost: 1, unlockLevel: 1, chaser: true, flees: true, techChance: 0.05,
  },
  drone: {
    id: 'drone', name: 'Lancer Drone', behaviour: 'sniper', color: 0xff5ce1,
    hull: 60, speed: 100, radius: 20, drawScale: 3.5, mass: 1,
    damage: 22, attackCooldown: 3.0, keepDistance: 440, projectileSpeed: 900, cost: 2, unlockLevel: 1,
    flees: true, techChance: 0.07,
  },
  splitter: {
    id: 'splitter', name: 'Splitter', behaviour: 'gunner', color: 0xffb03e,
    hull: 95, speed: 105, radius: 23, drawScale: 3.2, mass: 1.3,
    damage: 10, attackCooldown: 1.8, keepDistance: 330, projectileSpeed: 520, cost: 2, unlockLevel: 2,
    splitsInto: { id: 'spawn', count: 3 }, deathBlast: 110, flees: true, techChance: 0.08,
  },
  spawn: {
    id: 'spawn', name: 'Spawnling', behaviour: 'swarmer', color: 0xffb03e,
    hull: 18, speed: 230, radius: 11, drawScale: 3.6, mass: 0.4,
    damage: 6, attackCooldown: 0.8, cost: 0.5, unlockLevel: 2, chaser: true, techChance: 0,
  },
  juggernaut: {
    id: 'juggernaut', name: 'Juggernaut', behaviour: 'tank', color: 0xff7a2f,
    hull: 440, speed: 55, radius: 36, drawScale: 3.3, mass: 4,
    damage: 26, attackCooldown: 2.4, cost: 5, unlockLevel: 3, deathBlast: 220, big: true, techChance: 0.25,
    shield: { halfAngle: 0.95, leak: 0.12 },
    proximityBomb: { trigger: 170, radius: 320, damage: 70 },
  },
  cloaker: {
    id: 'cloaker', name: 'Cloaker', behaviour: 'stalker', color: 0x8f7aff,
    hull: 75, speed: 150, radius: 20, drawScale: 3.9, mass: 0.9,
    damage: 20, attackCooldown: 1.2, cost: 2.5, unlockLevel: 5, flees: true, techChance: 0.12,
  },
  medic: {
    id: 'medic', name: 'Medic Carrier', behaviour: 'healer', color: 0x3dffc5,
    hull: 170, speed: 75, radius: 27, drawScale: 3.2, mass: 2,
    damage: 0, attackCooldown: 1, keepDistance: 560, cost: 4, unlockLevel: 4, deathBlast: 150, big: true, techChance: 0.2,
    heal: { perSecond: 14, radius: 300 },
  },
  titan: {
    id: 'titan', name: 'TITAN', behaviour: 'boss', color: 0xff2a4a,
    hull: 3600, speed: 40, radius: 69, drawScale: 3.4, mass: 12,
    damage: 34, attackCooldown: 1.6, keepDistance: 520, projectileSpeed: 560, cost: 30, unlockLevel: 99,
    deathBlast: 420, big: true, techChance: 1, bossOnly: true,
  },
  // Leviathan: a space serpent. The head leads; body segments and the tail
  // follow its path. See the 'serpent' and 'segment' routines in alienAI.
  leviathanHead: {
    id: 'leviathanHead', name: 'Leviathan', behaviour: 'serpent', color: 0xff3030,
    hull: 900, speed: 190, radius: 44, drawScale: 3.5, mass: 10,
    damage: 30, attackCooldown: 4.5, cost: 20, unlockLevel: 99, deathBlast: 380, big: true, techChance: 1, bossOnly: true,
  },
  leviathanBody: {
    id: 'leviathanBody', name: 'Leviathan Segment', behaviour: 'segment', color: 0xff3030,
    hull: 260, speed: 190, radius: 34, drawScale: 3.6, mass: 10,
    damage: 12, attackCooldown: 3.2, projectileSpeed: 520, cost: 1.5, unlockLevel: 99, deathBlast: 160, techChance: 0.3, bossOnly: true,
  },
  leviathanTail: {
    id: 'leviathanTail', name: 'Leviathan Tail', behaviour: 'segment', color: 0xff3030,
    hull: 220, speed: 190, radius: 30, drawScale: 3.8, mass: 10,
    damage: 22, attackCooldown: 2.2, projectileSpeed: 620, cost: 1.5, unlockLevel: 99, deathBlast: 160, techChance: 0.5, bossOnly: true,
  },
  // The Wreckers. Rust, and a sickly green light.
  ripper: {
    id: 'ripper', name: 'Ripper', behaviour: 'ripper', color: 0xd9a13c,
    hull: 42, speed: 215, radius: 18, drawScale: 3.9, mass: 0.7, wrecker: true,
    damage: 10, attackCooldown: 2.9, cost: 1, unlockLevel: 1, chaser: true, flees: true, techChance: 0.05,
  },
  slinger: {
    id: 'slinger', name: 'Slinger', behaviour: 'slinger', color: 0xc87a3c,
    hull: 80, speed: 100, radius: 24, drawScale: 3.5, mass: 1.4, wrecker: true,
    damage: 17, attackCooldown: 3.4, keepDistance: 460, cost: 2, unlockLevel: 1, flees: true, techChance: 0.07,
  },
  hookjaw: {
    id: 'hookjaw', name: 'Hookjaw', behaviour: 'hookjaw', color: 0xb8c04a,
    hull: 95, speed: 140, radius: 22, drawScale: 3.6, mass: 1.5, wrecker: true, most: 4,
    damage: 8, attackCooldown: 4.2, keepDistance: 400, cost: 2, unlockLevel: 2, techChance: 0.08,
  },
  snatcher: {
    id: 'snatcher', name: 'Snatcher', behaviour: 'snatcher', color: 0xe0d060,
    hull: 70, speed: 205, radius: 20, drawScale: 3.8, mass: 0.8, wrecker: true, most: 2,
    damage: 8, attackCooldown: 1.7, keepDistance: 440, projectileSpeed: 560, cost: 2, unlockLevel: 3, techChance: 0.3,
  },
  welder: {
    id: 'welder', name: 'Welder', behaviour: 'welder', color: 0xc8f03c,
    hull: 170, speed: 85, radius: 27, drawScale: 3.3, mass: 2, wrecker: true, most: 3,
    damage: 7, attackCooldown: 2.2, keepDistance: 470, cost: 4, unlockLevel: 4, deathBlast: 150, big: true, techChance: 0.2,
  },
  crusher: {
    id: 'crusher', name: 'Crusher', behaviour: 'crusher', color: 0xc8f03c,
    hull: 430, speed: 62, radius: 42, drawScale: 3.5, mass: 6, wrecker: true, most: 3,
    damage: 26, attackCooldown: 3.2, cost: 5, unlockLevel: 3, deathBlast: 230, big: true, techChance: 0.25,
  },
};
