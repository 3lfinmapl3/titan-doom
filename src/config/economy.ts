/**
 * Prices and rules for the Fleet and the Store. Pure data.
 *
 * Currencies:
 * - EXP: earned from every kill and level clear. Buys ships, wing spots,
 *   repairs before a boss and power-up packs.
 * - Alien Tech: rare drops and boss rewards. Needed for upgrades, specials and
 *   paid revives.
 */
import type { PowerUpKind } from './powerups';
import { SHIPS, type ShipId } from './ships';

/** Ship tiers 0..3 (the T0-T3 art). Each tier adds hull, damage, speed and a thruster level (config/flight.ts). */
export const MAX_TIER = 3;
export const TIER_HULL_BONUS = 0.15;
export const TIER_DAMAGE_BONUS = 0.12;
export const TIER_SPEED_BONUS = 0.07;
export const TIER_NAMES = ['Mk I', 'Mk II', 'Mk III', 'Mk IV'] as const;

/** Cost to go from tier t to t + 1 (index t). Pricier ships cost a little more. */
export function upgradeCost(ship: ShipId, fromTier: number): { exp: number; tech: number } {
  const base = [300, 700, 1500][fromTier] ?? Infinity;
  const premium = 1 + SHIPS[ship].price / 3000;
  return { exp: Math.round((base * premium) / 10) * 10, tech: [2, 5, 10][fromTier] ?? Infinity };
}

/**
 * Wingmen: each spot beside the player is bought, once, for good. The pilot may
 * own every ship type (one of each) but only takes this many along.
 */
export const WING_PRICES = [3000, 5000, 7000, 10_000] as const;
export const MAX_WINGS = WING_PRICES.length;
/** Refunds, as a share of what was spent on the ship (price + upgrades' EXP). */
export const SELL_REFUND = 0.75;

/**
 * Repairs in the pause before a boss, where the deck crew isn't there to help:
 * by the share of the hull that is missing. A wreck costs half as much again.
 */
export function refitCost(ship: ShipId, tier: number, missing: number, wrecked = false): number {
  const full = 40 + SHIPS[ship].price * 0.08 + tier * 20;
  return Math.max(5, Math.ceil((full * (wrecked ? 1.5 : missing)) / 5) * 5);
}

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

/** Fleet ship names: letters, digits, spaces and dashes, 1-12 characters. */
export const NAME_MAX = 12;
export const NAME_PATTERN = /^[A-Z0-9 -]{1,12}$/;
