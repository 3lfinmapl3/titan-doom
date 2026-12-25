/**
 * Fleet and Store rules: buying, selling, upgrading, repairing, slots, the
 * lineup and the supply pack. Engine-free; every function checks its own
 * preconditions and returns a result instead of throwing, so the UI can show
 * why something isn't possible.
 *
 * See docs/modules/FLEET.md.
 */
import {
  MAX_SLOTS, MAX_STOCK, MAX_TIER, POWERUP_PRICE, repairCost, SCRAP_REFUND, SELL_REFUND, slotCost,
  SUPPLY_SLOTS, TIER_DAMAGE_BONUS, TIER_HULL_BONUS, TIER_SPEED_BONUS, upgradeCost,
} from '../config/economy';
import type { PowerUpKind } from '../config/powerups';
import { SHIPS, type ShipDef, type ShipId } from '../config/ships';
import { LOADOUT_SIZE, type SpecialDef } from '../config/specials';
import { callsign, cleanName } from '../platform/pilot';
import { addShip, MAX_SQUAD, type FleetShip, type Profile } from '../platform/profile';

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
  if (p.fleet.length >= p.slots) return no('FLEET FULL. BUY A SLOT IN FLEET.');
  if (SHIPS[type].price === 0 && p.fleet.some((s) => s.type === type)) return no('ONE FREE SHIP AT A TIME');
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
  else if (p.lineup.squad.length < MAX_SQUAD) p.lineup.squad.push(ship.uid);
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
  if (s.wrecked) return no('REPAIR IT FIRST');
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

export function repair(p: Profile, s: FleetShip): Result {
  if (!s.wrecked) return no('NOT DAMAGED');
  const cost = repairCost(s.type);
  if (p.exp < cost) return no(`NEED ${cost} EXP`);
  p.exp -= cost;
  s.wrecked = false;
  return ok;
}

/** Repairs as many wrecked ships as EXP allows. Returns how many were fixed. */
export function repairAll(p: Profile): number {
  let n = 0;
  for (const s of p.fleet) if (s.wrecked && repair(p, s).ok) n++;
  return n;
}

/** Refund for selling (75%) or, if wrecked, scrapping (50%). */
export const sellValue = (s: FleetShip): number => Math.floor(s.spent * (s.wrecked ? SCRAP_REFUND : SELL_REFUND));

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
  if (p.lineup.lead === uid) p.lineup.lead = p.lineup.squad.shift() ?? null;
}

export function buySlot(p: Profile): Result {
  if (p.slots >= MAX_SLOTS) return no('MAX SLOTS');
  const cost = slotCost(p.slots + 1);
  if (p.exp < cost) return no(`NEED ${cost} EXP`);
  p.exp -= cost;
  p.slots++;
  return ok;
}

export function rename(s: FleetShip, name: string): Result {
  const clean = cleanName(name);
  if (!clean) return no('LETTERS, DIGITS, SPACE AND - ONLY');
  s.name = clean;
  return ok;
}

// ---------------------------------------------------------------- lineup

export function setLead(p: Profile, s: FleetShip): Result {
  if (s.wrecked) return no('WRECKED: REPAIR IT FIRST');
  const old = p.lineup.lead;
  p.lineup.squad = p.lineup.squad.filter((u) => u !== s.uid);
  p.lineup.lead = s.uid;
  // The old lead drops into the squad if there's room.
  if (old !== null && old !== s.uid && p.lineup.squad.length < MAX_SQUAD) p.lineup.squad.unshift(old);
  return ok;
}

export function toggleSquad(p: Profile, s: FleetShip): Result {
  if (p.lineup.lead === s.uid) return no('THIS IS YOUR LEAD SHIP');
  if (p.lineup.squad.includes(s.uid)) {
    p.lineup.squad = p.lineup.squad.filter((u) => u !== s.uid);
    return ok;
  }
  if (s.wrecked) return no('WRECKED: REPAIR IT FIRST');
  if (p.lineup.squad.length >= MAX_SQUAD) return no(`SQUAD FULL (${MAX_SQUAD})`);
  p.lineup.squad.push(s.uid);
  return ok;
}

/** Ready to launch: a lead ship that isn't wrecked. Wrecked companions are left behind. */
export function canLaunch(p: Profile): Result {
  const lead = findShip(p, p.lineup.lead);
  if (!lead) return no(p.fleet.length === 0 ? 'GET A SHIP IN THE STORE FIRST' : 'PICK A LEAD SHIP');
  if (lead.wrecked) return no('LEAD SHIP IS WRECKED');
  return ok;
}

/**
 * Makes sure LAUNCH always launches: a Falcon for whoever has no ship, another
 * lead when the lead is wrecked, and the deck crew patches one up when nothing
 * else is left to fly. Returns what was done, or null.
 */
export function readyToFly(p: Profile): string | null {
  if (canLaunch(p).ok) return null;
  const spare = p.fleet.find((s) => !s.wrecked);
  if (spare) {
    setLead(p, spare);
    return `${spare.name} TAKES THE LEAD`;
  }
  const ship = [...p.fleet].sort((a, b) => repairCost(a.type) - repairCost(b.type))[0] ?? addShip(p, 'falcon');
  const patched = ship.wrecked;
  if (patched) {
    p.exp -= Math.min(p.exp, repairCost(ship.type));
    ship.wrecked = false;
  }
  setLead(p, ship);
  return patched ? `${ship.name} IS PATCHED UP AND READY` : `${ship.name} IS YOURS`;
}

export function launchLineup(p: Profile): { lead: FleetShip; squad: FleetShip[] } | null {
  if (!canLaunch(p).ok) return null;
  const lead = findShip(p, p.lineup.lead)!;
  const squad = p.lineup.squad.map((u) => findShip(p, u)).filter((s): s is FleetShip => !!s && !s.wrecked);
  return { lead, squad };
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

// ---------------------------------------------------------------- advisor

/** Fleet strength: sum of ship power at tier, lead counted double. */
export function fleetPower(p: Profile): number {
  const power = (s: FleetShip) => (SHIPS[s.type].hull + SHIPS[s.type].price / 4) * (1 + 0.2 * s.tier);
  const lead = findShip(p, p.lineup.lead);
  return p.fleet.filter((s) => !s.wrecked).reduce((t, s) => t + power(s), 0) + (lead ? power(lead) : 0);
}

/** Rough power the next campaign level calls for. */
export const levelDemand = (level: number): number => 220 + level * 95;

/**
 * Short, prioritised tips for the Fleet screen: what to buy, repair or
 * upgrade before the next level.
 */
export function advise(p: Profile, level: number): string[] {
  const tips: string[] = [];
  if (p.fleet.length === 0) return ['VISIT THE STORE: YOUR FIRST FALCON IS FREE.'];
  const wrecked = p.fleet.filter((s) => s.wrecked);
  if (wrecked.length > 0) {
    const cost = wrecked.reduce((t, s) => t + repairCost(s.type), 0);
    tips.push(`${wrecked.length} SHIP${wrecked.length > 1 ? 'S' : ''} BACK IN ACTION FOR ${cost} EXP.`);
  }
  const ready = p.fleet.filter((s) => !s.wrecked && s.uid !== p.lineup.lead && !p.lineup.squad.includes(s.uid));
  if (ready.length > 0 && p.lineup.squad.length < MAX_SQUAD) tips.push(`${ready[0]!.name} WANTS TO FLY. ADD IT TO YOUR SQUAD.`);

  const gap = levelDemand(level) - fleetPower(p);
  if (gap > 0) {
    const owned = new Set(p.fleet.map((s) => s.type));
    const affordable = Object.values(SHIPS).filter((d) => !owned.has(d.id) && d.price <= p.exp).sort((a, b) => b.price - a.price)[0];
    const upgradable = p.fleet.filter((s) => canUpgrade(p, s).ok).sort((a, b) => SHIPS[b.type].price - SHIPS[a.type].price)[0];
    if (affordable && p.fleet.length < p.slots) tips.push(`YOU CAN FLY THE ${affordable.name.toUpperCase()} NOW (${affordable.price} EXP).`);
    else if (upgradable) tips.push(`${upgradable.name} IS READY FOR AN UPGRADE.`);
    else tips.push('ROCKS STOP SHOTS. PUT ONE BETWEEN YOU AND THEM.');
  } else if (p.fleet.length >= p.slots && p.slots < MAX_SLOTS && p.exp >= slotCost(p.slots + 1)) {
    tips.push(`FLEET IS FULL. A NEW SLOT COSTS ${slotCost(p.slots + 1)} EXP.`);
  }
  if (p.supply.length === 0 && Object.values(p.stock).some((n) => n > 0)) tips.push('PACK POWER-UPS FOR THE NEXT LEVEL.');
  if (tips.length === 0) tips.push(`FLEET LOOKS READY. GOOD HUNTING, ${callsign(p.pilot)}.`);
  return tips.slice(0, 3);
}
