/**
 * Prices and rules for the Fleet and the Store. Pure data.
 *
 * Currencies:
 * - EXP: earned from every kill and level clear. Buys ships, slots, repairs
 *   and power-up packs.
 * - Alien Tech: rare drops and boss rewards. Needed for upgrades, specials and
 *   paid revives.
 */
import type { PowerUpKind } from './powerups';
import { SHIPS, type ShipId } from './ships';

/** Ship tiers 0..3 (the T0-T3 art). Each tier adds hull and damage. */
export const MAX_TIER = 3;
export const TIER_HULL_BONUS = 0.15;
export const TIER_DAMAGE_BONUS = 0.12;
export const TIER_NAMES = ['Mk I', 'Mk II', 'Mk III', 'Mk IV'] as const;

/** Cost to go from tier t to t + 1 (index t). Pricier ships cost a little more. */
export function upgradeCost(ship: ShipId, fromTier: number): { exp: number; tech: number } {
  const base = [300, 700, 1500][fromTier] ?? Infinity;
  const premium = 1 + SHIPS[ship].price / 3000;
  return { exp: Math.round((base * premium) / 10) * 10, tech: [2, 5, 10][fromTier] ?? Infinity };
}

/** Fleet slots: 5 to start, then 1000 EXP for the 6th, doubling each time, up to 10. */
export const START_SLOTS = 5;
export const MAX_SLOTS = 10;
/** Price of owning `slots` slots, i.e. of the slot that takes you there (6th = 1000). */
export const slotCost = (slots: number): number => 1000 * 2 ** (slots - START_SLOTS - 1);

/** Refunds, as a share of what was spent on the ship (price + upgrades' EXP). */
export const SELL_REFUND = 0.75;
export const SCRAP_REFUND = 0.5;

/** Repairing a wrecked ship. */
export const repairCost = (ship: ShipId): number => Math.max(30, Math.round(SHIPS[ship].price * 0.08 / 5) * 5);

/** Store consumables: a pack holds up to SUPPLY_SLOTS power-ups per level. */
export const SUPPLY_SLOTS = 3;
export const MAX_STOCK = 30;
export const POWERUP_PRICE: Readonly<Record<PowerUpKind, number>> = {
  armourPiercing: 80,
  explosive: 90,
  overcharge: 100,
  ricochet: 90,
  rapidFire: 80,
  repair: 60,
};

/** Specials sold for Alien Tech. */
export type SpecialId = 'berserk';
export interface SpecialDef {
  id: SpecialId;
  name: string;
  tech: number;
  blurb: string;
}
export const SPECIALS: Readonly<Record<SpecialId, SpecialDef>> = {
  berserk: {
    id: 'berserk', name: 'Berserk Rounds', tech: 12,
    blurb: 'Every 5th shot has a 50% chance to drive the alien it hits berserk: it turns on its own kind.',
  },
};

/** Fleet ship names: letters, digits, spaces and dashes, 1-12 characters. */
export const NAME_MAX = 12;
export const NAME_PATTERN = /^[A-Z0-9 -]{1,12}$/;
