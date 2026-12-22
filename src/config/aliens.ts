/**
 * Alien tuning. Pure data.
 *
 * `behaviour` picks the AI routine in sim/systems/alienAI.ts. `mass` scales how
 * far hits push the alien around. Values come from the v0.4 prototype, scaled
 * by 1.5 for distances and speeds.
 */

export type AlienId = 'stinger' | 'drone' | 'splitter' | 'spawn' | 'juggernaut' | 'cloaker' | 'medic' | 'titan';
export type AlienBehaviour = 'dasher' | 'sniper' | 'gunner' | 'swarmer' | 'tank' | 'stalker' | 'healer' | 'boss';

export interface AlienDef {
  id: AlienId;
  name: string;
  behaviour: AlienBehaviour;
  color: number;
  hull: number;
  speed: number;
  radius: number;
  drawScale: number;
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
  /** First wave this alien can appear in (sandbox waves; the Threat Director replaces this later). */
  unlockWave: number;
  /** Fast fragile mobs get a speed boost when the player runs away. */
  chaser?: boolean;
  /** Death blast radius that hurts other aliens (big aliens only). */
  deathBlast?: number;
  /** Splitter: what it breaks into on death. */
  splitsInto?: { id: AlienId; count: number };
  /** Medic heal per second and radius. */
  heal?: { perSecond: number; radius: number };
  /** Juggernaut frontal shield half-angle (radians) and damage it lets through. */
  shield?: { halfAngle: number; leak: number };
}

export const ALIENS: Readonly<Record<AlienId, AlienDef>> = {
  stinger: {
    id: 'stinger', name: 'Stinger', behaviour: 'dasher', color: 0xff3e6c,
    hull: 40, speed: 170, radius: 17, drawScale: 3.9, mass: 0.7,
    damage: 9, attackCooldown: 1.6, cost: 1, unlockWave: 1, chaser: true,
  },
  drone: {
    id: 'drone', name: 'Lancer Drone', behaviour: 'sniper', color: 0xff5ce1,
    hull: 60, speed: 100, radius: 20, drawScale: 3.5, mass: 1,
    damage: 22, attackCooldown: 3.0, keepDistance: 440, projectileSpeed: 900, cost: 2, unlockWave: 2,
  },
  splitter: {
    id: 'splitter', name: 'Splitter', behaviour: 'gunner', color: 0xffb03e,
    hull: 95, speed: 105, radius: 23, drawScale: 3.2, mass: 1.3,
    damage: 10, attackCooldown: 1.8, keepDistance: 330, projectileSpeed: 520, cost: 2, unlockWave: 3,
    splitsInto: { id: 'spawn', count: 3 }, deathBlast: 110,
  },
  spawn: {
    id: 'spawn', name: 'Spawnling', behaviour: 'swarmer', color: 0xffb03e,
    hull: 18, speed: 230, radius: 11, drawScale: 3.6, mass: 0.4,
    damage: 6, attackCooldown: 0.8, cost: 0.5, unlockWave: 2, chaser: true,
  },
  juggernaut: {
    id: 'juggernaut', name: 'Juggernaut', behaviour: 'tank', color: 0xff7a2f,
    hull: 440, speed: 55, radius: 36, drawScale: 3.3, mass: 4,
    damage: 26, attackCooldown: 2.4, cost: 5, unlockWave: 4, deathBlast: 220,
    shield: { halfAngle: 0.95, leak: 0.12 },
  },
  cloaker: {
    id: 'cloaker', name: 'Cloaker', behaviour: 'stalker', color: 0x8f7aff,
    hull: 75, speed: 150, radius: 20, drawScale: 3.9, mass: 0.9,
    damage: 20, attackCooldown: 1.2, cost: 2.5, unlockWave: 6,
  },
  medic: {
    id: 'medic', name: 'Medic Carrier', behaviour: 'healer', color: 0x3dffc5,
    hull: 170, speed: 75, radius: 27, drawScale: 3.2, mass: 2,
    damage: 0, attackCooldown: 1, keepDistance: 560, cost: 4, unlockWave: 5, deathBlast: 150,
    heal: { perSecond: 14, radius: 300 },
  },
  titan: {
    id: 'titan', name: 'TITAN', behaviour: 'boss', color: 0xff2a4a,
    hull: 3600, speed: 40, radius: 69, drawScale: 3.4, mass: 12,
    damage: 34, attackCooldown: 1.6, keepDistance: 520, projectileSpeed: 560, cost: 30, unlockWave: 10,
    deathBlast: 420,
  },
};
