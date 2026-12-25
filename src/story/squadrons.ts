/**
 * The enemies of the opening mission. They are the campaign's aliens, tuned for
 * a running fight: everything out here is fast enough to stay on the tail of a
 * ship that flies straight home.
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
}

const ROSTER: readonly Pick[] = [
  { def: STINGER, cost: 1, from: 0, toughness: 0 },
  { def: DRONE, cost: 1.5, from: 0, toughness: 0 },
  { def: SPLITTER, cost: 2, from: 1, toughness: 0.25 },
  { def: CLOAKER, cost: 2, from: 2, toughness: 0.55 },
];
const MAX_SHIPS = 11;

/** Hull and damage follow the toughness, so a weak pilot isn't stuck and a strong one isn't bored. */
const tuned = (def: AlienDef, toughness: number): AlienDef => ({
  ...def, hull: Math.round(def.hull * lerp(0.75, 1.9, toughness)), damage: def.damage * lerp(0.35, 1, toughness),
});

/** Squadron number `n` (from 0) for a pilot of this toughness. `final` is the last stand. */
export function squadron(n: number, toughness: number, final: boolean, rng: Rng): AlienDef[] {
  const t = clamp(toughness, 0, 1);
  let budget = (3 + t * 5 + Math.min(n, 4) * 0.4) * (final ? 1.35 : 1);
  const pool = ROSTER.filter((p) => n >= p.from && t >= p.toughness);
  const out: AlienDef[] = [];
  while (out.length < MAX_SHIPS) {
    const fits = pool.filter((p) => p.cost <= budget);
    if (fits.length === 0) break;
    // One of everything first, so each squadron is a mix.
    const pick = fits.find((p) => !out.some((d) => d.id === p.def.id)) ?? rng.pick(fits);
    budget -= pick.cost;
    out.push(tuned(pick.def, t));
  }
  return out;
}

/** Seconds of rest before the next squadron, and how many of this one may still be alive when it comes. */
export const breather = (toughness: number): number => lerp(5, 2, toughness);
export const leftovers = (toughness: number): number => Math.floor(toughness * 2.4);
