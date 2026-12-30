/**
 * The enemies of the story: the Titan's swarm in mission 1, the Wreckers in the
 * scrapyard. They are the aliens of Endless, tuned for a running fight:
 * everything out here is fast enough to stay on the tail of a ship that flies
 * straight home.
 */
import { ALIENS, type AlienDef } from '../config/aliens';
import { clamp, lerp } from '../core/math';
import type { Rng } from '../core/rng';

const base = { flees: false, techChance: 0 } as const;

/** First targets: enough hull that the player sees a health bar run down, and hardly a sting. */
export const TRAINER: AlienDef = { ...ALIENS.stinger, ...base, hull: 170, damage: 4, speed: 520, dashSpeed: 720 };

const STINGER: AlienDef = { ...ALIENS.stinger, ...base, hull: 125, damage: 10, speed: 500, dashSpeed: 860 };
const DRONE: AlienDef = { ...ALIENS.drone, ...base, hull: 120, damage: 14, speed: 450, keepDistance: 350, projectileSpeed: 780, attackCooldown: 2.6 };
const SPLITTER: AlienDef = { ...ALIENS.splitter, ...base, hull: 170, damage: 8, speed: 440, keepDistance: 310 };
const CLOAKER: AlienDef = { ...ALIENS.cloaker, ...base, hull: 130, damage: 13, speed: 470 };

interface Pick {
  def: AlienDef;
  /** Share of the budget it takes. */
  cost: number;
  /** Shows up from this squadron on, at this toughness or more. */
  from: number;
  toughness: number;
  most?: number;
}

const RIPPER: AlienDef = { ...ALIENS.ripper, ...base, hull: 115, damage: 11, speed: 460, chaser: false };
const HOOKJAW: AlienDef = { ...ALIENS.hookjaw, ...base, hull: 150, damage: 8, speed: 430 };
const SLINGER: AlienDef = { ...ALIENS.slinger, ...base, hull: 140, damage: 17, speed: 400, keepDistance: 400 };
const SNATCHER: AlienDef = { ...ALIENS.snatcher, ...base, hull: 130, damage: 8, speed: 450 };
const WELDER: AlienDef = { ...ALIENS.welder, ...base, hull: 190, damage: 7, speed: 380, big: false };

/** The big one: as fast as it has to be. The pods are the way to end it. */
export const crusher = (toughness: number): AlienDef => ({
  ...ALIENS.crusher, ...base, hull: Math.round(lerp(420, 780, toughness)), speed: 215, damage: lerp(10, 22, toughness), radius: 52, attackCooldown: 2.4,
});

/** The one that wears Sable's ship: big, tough, and slow enough to be caught. */
export const trophy = (toughness: number): AlienDef => ({
  ...ALIENS.ripper, ...base, look: 'wrecker-trophy', wild: true, chaser: false, hull: Math.round(lerp(700, 1500, toughness)), damage: lerp(8, 17, toughness), speed: 330, radius: 62, mass: 7, drawScale: 3.1,
});

/** Nobody built that one. Its hull doesn't matter: only a full stomach stops it. */
export const bigOne = (toughness: number): AlienDef => ({ ...crusher(toughness), wild: true, hull: 9000, radius: 100, speed: Math.round(lerp(190, 250, toughness)), damage: lerp(26, 42, toughness), attackCooldown: 1.9, mass: 60 });

type Mob = 'swarm' | 'wreckers';
const ROSTER: Readonly<Record<Mob, readonly Pick[]>> = {
  wreckers: [
    { def: RIPPER, cost: 1, from: 0, toughness: 0 },
    { def: SLINGER, cost: 1.5, from: 0, toughness: 0 },
    { def: HOOKJAW, cost: 1.5, from: 2, toughness: 0 },
    { def: SNATCHER, cost: 1.5, from: 3, toughness: 0, most: 1 },
    { def: WELDER, cost: 2, from: 3, toughness: 0.3, most: 1 },
  ],
  swarm: [
  { def: STINGER, cost: 1, from: 0, toughness: 0 },
  { def: DRONE, cost: 1.5, from: 0, toughness: 0 },
  { def: SPLITTER, cost: 2, from: 1, toughness: 0.25 },
  { def: CLOAKER, cost: 2, from: 2, toughness: 0.55 },
  ],
};
const MAX_SHIPS = 11;

/** Hull and damage follow the toughness, so a weak pilot isn't stuck and a strong one isn't bored. */
const tuned = (def: AlienDef, toughness: number): AlienDef => ({
  ...def, hull: Math.round(def.hull * lerp(0.75, 1.9, toughness)), damage: def.damage * lerp(0.35, 1, toughness),
});

/** Squadron number `n` (from 0) for a pilot of this toughness. `final` is the last stand. */
export function squadron(n: number, toughness: number, final: boolean, rng: Rng, mob: Mob = 'swarm'): AlienDef[] {
  const t = clamp(toughness, 0, 1);
  let budget = (3 + t * 5 + Math.min(n, 4) * 0.4) * (final ? 1.35 : 1);
  const pool = ROSTER[mob].filter((p) => n >= p.from && t >= p.toughness);
  const out: AlienDef[] = [];
  while (out.length < MAX_SHIPS) {
    const fits = pool.filter((p) => p.cost <= budget && out.filter((d) => d.id === p.def.id).length < (p.most ?? MAX_SHIPS));
    if (fits.length === 0) break;
    // One of everything first, so each squadron is a mix.
    const pick = fits.find((p) => !out.some((d) => d.id === p.def.id)) ?? rng.pick(fits);
    budget -= pick.cost;
    out.push(tuned(pick.def, t));
  }
  return out;
}

/** Exactly `size` Wreckers, one of every kind the pilot is ready for first: for a battle whose waves have to grow, whatever the pilot can do. */
export function mob(n: number, size: number, toughness: number, rng: Rng): AlienDef[] {
  const t = clamp(toughness, 0, 1);
  const pool = ROSTER.wreckers.filter((p) => n >= p.from && t >= p.toughness);
  const out = pool.slice(0, size).map((p) => p.def);
  while (out.length < size) {
    const free = pool.filter((p) => out.filter((d) => d.id === p.def.id).length < (p.most ?? size));
    // The light ones make up the numbers.
    out.push((rng.next() < 0.5 ? free[0]! : rng.pick(free)).def);
  }
  return out.map((d) => tuned(d, t));
}

/** Seconds of rest before the next squadron, and how many of this one may still be alive when it comes. */
export const breather = (toughness: number): number => lerp(5, 2, toughness);
export const leftovers = (toughness: number): number => Math.floor(toughness * 2.4);
