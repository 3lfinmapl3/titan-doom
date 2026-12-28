/**
 * Fleet and Store rules: buying, selling, upgrading, wing spots, the lineup
 * and the supply pack. Engine-free; every function checks its own
 * preconditions and returns a result instead of throwing, so the UI can show
 * why something isn't possible.
 *
 * See docs/modules/FLEET.md.
 */
import {
  MAX_STOCK, MAX_TIER, POWERUP_PRICE, SELL_REFUND, SUPPLY_SLOTS, TIER_DAMAGE_BONUS, TIER_HULL_BONUS, TIER_SPEED_BONUS,
  upgradeCost, WING_PRICES,
} from '../config/economy';
import type { PowerUpKind } from '../config/powerups';
import { SHIPS, type ShipDef, type ShipId } from '../config/ships';
import { LOADOUT_SIZE, type SpecialDef } from '../config/specials';
import { cleanName } from '../platform/pilot';
import { addShip, type FleetShip, type Profile } from '../platform/profile';

export type Result = { ok: true } | { ok: false; reason: string };
const ok: Result = { ok: true };
const no = (reason: string): Result => ({ ok: false, reason });

export const findShip = (p: Profile, uid: number | null): FleetShip | undefined =>
  uid === null ? undefined : p.fleet.find((s) => s.uid === uid);

/** A ship's battle stats at its tier, with its custom name and the specials it carries. */
export function shipDefFor(s: Pick<FleetShip, 'type' | 'tier' | 'name'>, specials: readonly string[] = []): ShipDef {
  const base = SHIPS[s.type];
  const hullMul = 1 + TIER_HULL_BONUS * s.tier;
  const dmgMul = 1 + TIER_DAMAGE_BONUS * s.tier;
  return {
    ...base,
    name: s.name,
    tier: s.tier,
    specials,
    hull: Math.round(base.hull * hullMul),
    speed: Math.round(base.speed * (1 + TIER_SPEED_BONUS * s.tier)),
    weapon: { ...base.weapon, damage: base.weapon.damage * dmgMul },
    heavy: { ...base.heavy, damage: base.heavy.damage * dmgMul },
  };
}

// ---------------------------------------------------------------- Store

export function canBuyShip(p: Profile, type: ShipId): Result {
  if (p.fleet.some((s) => s.type === type)) return no('THIS ONE IS ALREADY YOURS');
  if (p.exp < SHIPS[type].price) return no(`NEED ${SHIPS[type].price} EXP`);
  return ok;
}

export function buyShip(p: Profile, type: ShipId): Result {
  const r = canBuyShip(p, type);
  if (!r.ok) return r;
  p.exp -= SHIPS[type].price;
  const ship = addShip(p, type);
  // First ship flies lead; later ones join the squad if there's room.
  if (p.lineup.lead === null) p.lineup.lead = ship.uid;
  else if (p.lineup.squad.length < p.wings) p.lineup.squad.push(ship.uid);
  return ok;
}

export function buyPowerUp(p: Profile, kind: PowerUpKind): Result {
  if (p.stock[kind] >= MAX_STOCK) return no('STOCK FULL');
  if (p.exp < POWERUP_PRICE[kind]) return no(`NEED ${POWERUP_PRICE[kind]} EXP`);
  p.exp -= POWERUP_PRICE[kind];
  p.stock[kind]++;
  return ok;
}

/** Buys a special for every ship of its type. It goes straight into a free slot if there is one. */
export function buySpecial(p: Profile, def: SpecialDef): Result {
  const mine = p.specials[def.ship];
  if (mine.owned.includes(def.id)) return no('OWNED');
  if (!p.fleet.some((s) => s.type === def.ship)) return no(`YOU NEED A ${SHIPS[def.ship].name.toUpperCase()} FIRST`);
  if (p.tech < def.tech) return no(`NEED ${def.tech} ALIEN TECH`);
  p.tech -= def.tech;
  mine.owned.push(def.id);
  if (mine.loadout.length < LOADOUT_SIZE) mine.loadout.push(def.id);
  return ok;
}

/** Puts an owned special in the ship's loadout, or takes it out. */
export function toggleSpecial(p: Profile, def: SpecialDef): Result {
  const mine = p.specials[def.ship];
  if (!mine.owned.includes(def.id)) return no('BUY IT IN THE STORE FIRST');
  if (mine.loadout.includes(def.id)) mine.loadout = mine.loadout.filter((id) => id !== def.id);
  else if (mine.loadout.length >= LOADOUT_SIZE) return no(`ALL ${LOADOUT_SIZE} SLOTS TAKEN. REMOVE ONE FIRST.`);
  else mine.loadout.push(def.id);
  return ok;
}

// ---------------------------------------------------------------- Fleet

export function canUpgrade(p: Profile, s: FleetShip): Result {
  if (s.tier >= MAX_TIER) return no('MAX TIER');
  const c = upgradeCost(s.type, s.tier);
  if (p.exp < c.exp) return no(`NEED ${c.exp} EXP`);
  if (p.tech < c.tech) return no(`NEED ${c.tech} ALIEN TECH`);
  return ok;
}

export function upgrade(p: Profile, s: FleetShip): Result {
  const r = canUpgrade(p, s);
  if (!r.ok) return r;
  const c = upgradeCost(s.type, s.tier);
  p.exp -= c.exp;
  p.tech -= c.tech;
  s.spent += c.exp;
  s.tier++;
  return ok;
}

/** Refund for selling: a share of everything spent on the ship. */
export const sellValue = (s: FleetShip): number => Math.floor(s.spent * SELL_REFUND);

export function sell(p: Profile, s: FleetShip): Result {
  if (p.fleet.length <= 1) return no('YOU NEED AT LEAST ONE SHIP');
  p.exp += sellValue(s);
  removeShip(p, s.uid);
  return ok;
}

/** Removes a ship from the fleet and the lineup (sold, or lost out of comms range). */
export function removeShip(p: Profile, uid: number): void {
  p.fleet = p.fleet.filter((s) => s.uid !== uid);
  p.lineup.squad = p.lineup.squad.filter((u) => u !== uid);
  if (p.lineup.lead === uid) p.lineup.lead = p.lineup.squad.shift() ?? reserveShips(p)[0]?.uid ?? null;
}

/** What the next wing spot costs, or null when all are bought. */
export const wingPrice = (p: Profile): number | null => WING_PRICES[p.wings] ?? null;

/** Buys the next wing spot. A ship waiting in reserve takes it at once. */
export function buyWing(p: Profile): Result {
  const cost = wingPrice(p);
  if (cost === null) return no('ALL WING SPOTS ARE YOURS');
  if (p.exp < cost) return no(`NEED ${cost} EXP`);
  p.exp -= cost;
  p.wings++;
  const reserve = reserveShips(p)[0];
  if (reserve) p.lineup.squad.push(reserve.uid);
  return ok;
}

/** Owned ships that aren't in the lineup, best first. */
export const reserveShips = (p: Profile): FleetShip[] =>
  p.fleet.filter((s) => s.uid !== p.lineup.lead && !p.lineup.squad.includes(s.uid)).sort((a, b) => b.tier - a.tier || SHIPS[b.type].price - SHIPS[a.type].price);

export function rename(s: FleetShip, name: string): Result {
  const clean = cleanName(name);
  if (!clean) return no('LETTERS, DIGITS, SPACE AND - ONLY');
  s.name = clean;
  return ok;
}

// ---------------------------------------------------------------- lineup

export function setLead(p: Profile, s: FleetShip): Result {
  const old = p.lineup.lead;
  p.lineup.squad = p.lineup.squad.filter((u) => u !== s.uid);
  p.lineup.lead = s.uid;
  // The old lead drops into the squad if there's room.
  if (old !== null && old !== s.uid && p.lineup.squad.length < p.wings) p.lineup.squad.unshift(old);
  return ok;
}

export function toggleSquad(p: Profile, s: FleetShip): Result {
  if (p.lineup.lead === s.uid) return no('THIS IS YOUR LEAD SHIP');
  if (p.lineup.squad.includes(s.uid)) {
    p.lineup.squad = p.lineup.squad.filter((u) => u !== s.uid);
    return ok;
  }
  if (p.lineup.squad.length >= p.wings) return no(p.wings < WING_PRICES.length ? 'UNLOCK A WING SPOT FIRST' : 'ALL WING SPOTS ARE TAKEN');
  p.lineup.squad.push(s.uid);
  return ok;
}

/** Ready to launch: a lead ship. */
export function canLaunch(p: Profile): Result {
  if (findShip(p, p.lineup.lead)) return ok;
  return no(p.fleet.length === 0 ? 'GET A SHIP IN THE STORE FIRST' : 'PICK A LEAD SHIP');
}

/** Makes sure LAUNCH always launches: whoever has no lead ship gets their best one, or a Falcon. */
export function readyToFly(p: Profile): void {
  if (!canLaunch(p).ok) setLead(p, reserveShips(p)[0] ?? addShip(p, 'falcon'));
}

export function launchLineup(p: Profile): { lead: FleetShip; squad: FleetShip[] } | null {
  const lead = findShip(p, p.lineup.lead);
  if (!lead) return null;
  return { lead, squad: p.lineup.squad.map((u) => findShip(p, u)).filter((s): s is FleetShip => !!s) };
}

// ---------------------------------------------------------------- supply pack

/** Packs one power-up from stock into the next level's supply (max 3). */
export function packSupply(p: Profile, kind: PowerUpKind): Result {
  if (p.supply.length >= SUPPLY_SLOTS) return no('PACK FULL');
  if (p.stock[kind] <= 0) return no('NONE IN STOCK');
  p.stock[kind]--;
  p.supply.push(kind);
  return ok;
}

export function unpackSupply(p: Profile, index: number): Result {
  const kind = p.supply[index];
  if (!kind) return no('EMPTY');
  p.supply.splice(index, 1);
  p.stock[kind] = Math.min(MAX_STOCK, p.stock[kind] + 1);
  return ok;
}
