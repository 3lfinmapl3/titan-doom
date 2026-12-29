/**
 * Player profile: settings, progress in Endless, currencies, the fleet and the
 * Threat Director's skill record.
 *
 * Version history:
 * - v1 (Milestone 1): screen shake, last ship.
 * - v2 (Milestone 2): difficulty, campaign level, EXP/Tech, skill record; every
 *   ship was free to fly (sandbox).
 * - v3 (Milestone 3): owned fleet with names and tiers, lineup, slots,
 *   power-up stock and supply pack, specials, audio volumes.
 * - v4 (v0.8): recruit tutorial progress.
 * - v5 (v0.9): new rank ladder (everyone starts Unranked), close-up battle view.
 * - v6 (v0.10): menu song choice.
 * - v7 (v0.11): specials per ship type. Berserk rounds are gone; owners get their Alien Tech back.
 * - v8 (v0.12): pilot ID and name, service record.
 *
 * - v11 (v0.19): Endless is the main mode and carries the campaign's level. One ship
 *   of each type; wingmen fly in bought spots. Ships no longer stay wrecked.
 *
 * A new field with a sensible default needs no migration: repairProfile()
 * fills it in. Only a changed meaning does.
 */
import { MODE_ORDER, type DifficultyMode } from '../config/difficulty';
import { MAX_STOCK, MAX_TIER, MAX_WINGS, NAME_PATTERN, SUPPLY_SLOTS, upgradeCost } from '../config/economy';
import { POWERUPS, type PowerUpKind } from '../config/powerups';
import { SHIP_ORDER, SHIPS, type ShipId } from '../config/ships';
import { LOADOUT_SIZE, SHIP_SPECIALS } from '../config/specials';
import { isSkillRecord, newSkillRecord, repairSkillRecord, upgradeSkillRecord, type SkillRecord } from '../sim/director/SkillRecord';
import { DONE, FIRST_STEP, STEP_IDS } from '../tutorial/steps';
import { orderById, ORDERS, ORDERS_OFFERED } from '../config/orders';
import { isPilotId, isPilotName, newPilot, newRecord, type Pilot, type ServiceRecord } from './pilot';
import { SaveStore, type KeyValueStorage } from './SaveStore';

export interface Settings {
  screenShake: boolean;
  hitStop: boolean;
  killCam: boolean;
  mode: DifficultyMode;
  /** Emergency squad auto-calls (only where the mode allows switching them off). */
  emergencyCalls: boolean;
  /** 0..10 */
  sfxVolume: number;
  musicVolume: number;
  /** Battle camera: true = the zoomed-in view. */
  closeView: boolean;
}

/** One ship the player owns. `uid` is unique for the life of the profile. */
export interface FleetShip {
  uid: number;
  type: ShipId;
  name: string;
  tier: number;
  /** EXP spent on it (price + upgrades), for sell refunds. */
  spent: number;
}

export interface Lineup {
  /** Ship the player flies. */
  lead: number | null;
  /** Companions that can be called in (up to `wings`). */
  squad: number[];
}

/** Specials bought for one ship type, and the ones it takes into battle (in button order). */
export interface SpecialKit {
  owned: string[];
  loadout: string[];
}

export type StoryLook = 'pixel' | 'painted';

/** Where the pilot is in the story. */
export interface StoryProgress {
  /** Missions completed, in order. */
  completed: number;
  /** The opening cutscene has been watched once, so it can be skipped. */
  openingSeen: boolean;
  /** The flight out to mission 2 has been seen. Added later, so it may be missing. */
  launchSeen?: boolean;
  /** How story scenes are drawn. */
  look: StoryLook;
}

export interface Profile {
  pilot: Pilot;
  record: ServiceRecord;
  settings: Settings;
  level: number;
  bestLevel: number;
  exp: number;
  tech: number;
  fleet: FleetShip[];
  nextUid: number;
  /** Wing spots bought, 0..4. */
  wings: number;
  lineup: Lineup;
  /** Power-ups bought in the Store, waiting to be packed. */
  stock: Record<PowerUpKind, number>;
  /** Power-ups packed for the next level (used from the HUD). */
  supply: PowerUpKind[];
  specials: Record<ShipId, SpecialKit>;
  skill: SkillRecord;
  /** Recruit tutorial: current step id (see tutorial/steps.ts), whether the squad lesson is done, and the screen tips already given. */
  tutorial: { step: string; squadLesson: boolean; tips: string[] };
  /** Three orders to pick from for the next run (config/orders.ts), and the one picked. */
  orders: { offer: string[]; pick: string };
  story: StoryProgress;
}

export const PROFILE_VERSION = 11;
/** What Berserk rounds cost before v7, paid back on upgrade. */
const BERSERK_REFUND = 12;
const MAX_MISSIONS = 1000;

/** The first three on the list: a new pilot meets the debris first. */
const firstOrders = (): Profile['orders'] => {
  const offer = ['rocks', 'chain', 'kills'].filter(orderById).concat(ORDERS.map((o) => o.id)).slice(0, ORDERS_OFFERED);
  return { offer, pick: offer[0]! };
};

const POWERUP_KINDS = Object.keys(POWERUPS) as PowerUpKind[];
const emptyStock = (): Record<PowerUpKind, number> =>
  Object.fromEntries(POWERUP_KINDS.map((k) => [k, 0])) as Record<PowerUpKind, number>;

const emptySpecials = (): Record<ShipId, SpecialKit> =>
  Object.fromEntries(SHIP_ORDER.map((id) => [id, { owned: [], loadout: [] }])) as unknown as Record<ShipId, SpecialKit>;

export const defaultSettings = (): Settings => ({
  screenShake: true, hitStop: true, killCam: true, mode: 'adaptive', emergencyCalls: true, sfxVolume: 8, musicVolume: 6, closeView: false,
});

/** A brand-new pilot: no ships yet (the Falcon is free in the Store), 3 Alien Tech. */
export const defaultProfile = (): Profile => ({
  pilot: newPilot(),
  record: newRecord(),
  settings: defaultSettings(),
  level: 1,
  bestLevel: 1,
  exp: 0,
  tech: 3,
  fleet: [],
  nextUid: 1,
  wings: 0,
  lineup: { lead: null, squad: [] },
  stock: emptyStock(),
  supply: [],
  specials: emptySpecials(),
  skill: newSkillRecord(),
  tutorial: { step: FIRST_STEP, squadLesson: false, tips: [] },
  orders: firstOrders(),
  story: { completed: 0, openingSeen: false, look: 'painted' },
});

/**
 * Hasn't done anything yet: the menu offers only the story. Anyone with
 * progress from before the story existed keeps the whole menu.
 */
export const isNewcomer = (p: Profile): boolean =>
  p.story.completed === 0 && p.fleet.length === 0 && p.exp === 0 && p.bestLevel === 1 && p.record.cleared + p.record.failed === 0;

// ---------------------------------------------------------------- validation

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const isTexts = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 50 && v.every((x) => typeof x === 'string');
const isOrders = (v: unknown): v is Profile['orders'] =>
  isObject(v) && isTexts(v.offer) && v.offer.length === ORDERS_OFFERED && v.offer.every((id) => !!orderById(id)) && typeof v.pick === 'string' && v.offer.includes(v.pick);
const isShip = (v: unknown): v is ShipId => typeof v === 'string' && (SHIP_ORDER as readonly string[]).includes(v);
const isPowerUp = (v: unknown): v is PowerUpKind => typeof v === 'string' && (POWERUP_KINDS as string[]).includes(v);

function isSettings(s: unknown): s is Settings {
  return (
    isObject(s) &&
    typeof s.screenShake === 'boolean' && typeof s.hitStop === 'boolean' && typeof s.killCam === 'boolean' &&
    typeof s.emergencyCalls === 'boolean' && typeof s.closeView === 'boolean' && typeof s.mode === 'string' && (MODE_ORDER as readonly string[]).includes(s.mode) &&
    isInt(s.sfxVolume, 0, 10) && isInt(s.musicVolume, 0, 10)
  );
}

function isFleetShip(v: unknown): v is FleetShip {
  return (
    isObject(v) && isInt(v.uid, 1, 1e9) && isShip(v.type) && typeof v.name === 'string' && NAME_PATTERN.test(v.name) &&
    isInt(v.tier, 0, MAX_TIER) && isInt(v.spent, 0, 1e9)
  );
}

const allOf = (v: unknown, allowed: readonly string[]): v is string[] =>
  Array.isArray(v) && new Set(v).size === v.length && v.every((x) => typeof x === 'string' && allowed.includes(x));

function isSpecials(v: unknown): v is Record<ShipId, SpecialKit> {
  return isObject(v) && SHIP_ORDER.every((ship) => {
    const kit = v[ship];
    if (!isObject(kit) || !allOf(kit.owned, SHIP_SPECIALS[ship].map((d) => d.id))) return false;
    return allOf(kit.loadout, kit.owned) && kit.loadout.length <= LOADOUT_SIZE;
  });
}

function isRecord(v: unknown): v is ServiceRecord {
  return isObject(v) && Object.keys(newRecord()).every((k) => isInt(v[k], 0, 1e12));
}

export function isProfile(data: unknown): data is Profile {
  if (!isObject(data) || !isSettings(data.settings)) return false;
  if (!isObject(data.pilot) || !isPilotId(data.pilot.id) || !isPilotName(data.pilot.name) || !isRecord(data.record)) return false;
  if (!Array.isArray(data.fleet) || !data.fleet.every(isFleetShip)) return false;
  if (new Set(data.fleet.map((s: FleetShip) => s.type)).size !== data.fleet.length || !isInt(data.wings, 0, MAX_WINGS)) return false;
  const uids = new Set(data.fleet.map((s: FleetShip) => s.uid));
  if (uids.size !== data.fleet.length) return false;
  const l = data.lineup;
  if (!isObject(l) || !(l.lead === null || (isInt(l.lead, 1, 1e9) && uids.has(l.lead)))) return false;
  if (!Array.isArray(l.squad) || l.squad.length > data.wings || !l.squad.every((u) => isInt(u, 1, 1e9) && uids.has(u) && u !== l.lead)) return false;
  if (new Set(l.squad).size !== l.squad.length) return false;
  const stock = data.stock;
  if (!isObject(stock) || !POWERUP_KINDS.every((k) => isInt(stock[k], 0, MAX_STOCK))) return false;
  return (
    isInt(data.level, 1, 10_000) && isInt(data.bestLevel, 1, 10_000) &&
    isInt(data.exp, 0, 1e9) && isInt(data.tech, 0, 1e7) &&
    isInt(data.nextUid, 1, 1e9) && data.fleet.every((s: FleetShip) => s.uid < (data.nextUid as number)) &&
    Array.isArray(data.supply) && data.supply.length <= SUPPLY_SLOTS && data.supply.every(isPowerUp) &&
    isSpecials(data.specials) &&
    isSkillRecord(data.skill) &&
    isObject(data.tutorial) && typeof data.tutorial.step === 'string' && STEP_IDS.includes(data.tutorial.step) &&
    typeof data.tutorial.squadLesson === 'boolean' && isTexts(data.tutorial.tips) && isOrders(data.orders) &&
    isObject(data.story) && isInt(data.story.completed, 0, MAX_MISSIONS) && typeof data.story.openingSeen === 'boolean' &&
    (data.story.look === 'pixel' || data.story.look === 'painted')
  );
}

// ---------------------------------------------------------------- migration

/**
 * v1 kept only screen shake and the last ship. v2 players flew every ship for
 * free, so they keep those ships (minus any scrapped ones) as their fleet.
 */
export function migrate(from: number, data: unknown): unknown {
  if (!isObject(data)) return null;
  if (from >= 3 && from <= 6) {
    const { berserkOwned, berserkOn: _on, ...rest } = data;
    if (berserkOwned === true && typeof rest.tech === 'number') rest.tech += BERSERK_REFUND;
    data = { ...rest, specials: emptySpecials() };
  }
  const old = migrateOlder(from, data as Record<string, unknown>);
  return isObject(old) ? oneOfEach({ pilot: newPilot(), record: newRecord(), ...old }) : old;
}

/**
 * v10 -> v11. Everything paid for ships and slots that no longer exist comes
 * back in full: EXP and Alien Tech for every second ship of a type (the best
 * one stays), and the EXP of bought fleet slots. Wingmen already flying keep
 * their place, so nobody's squad gets smaller.
 */
function oneOfEach(old: Record<string, unknown>): Record<string, unknown> {
  if ('wings' in old || !Array.isArray(old.fleet)) return old;
  const { slots, endlessBest, ...data } = old;
  if (isObject(old.settings)) {
    const { soundtrack: _s, menuSong: _m, ...settings } = old.settings;
    data.settings = settings;
  }
  const ships = old.fleet.filter((s): s is FleetShip => isObject(s) && isShip(s.type) && isInt(s.tier, 0, MAX_TIER) && isInt(s.spent, 0, 1e9));
  const lineup = isObject(old.lineup) ? old.lineup : {};
  const best = [...ships].sort((a, b) => b.tier - a.tier || Number(b.uid === lineup.lead) - Number(a.uid === lineup.lead));
  const kept = new Map<ShipId, FleetShip>();
  let exp = 0;
  let tech = 0;
  for (const s of best) {
    if (!kept.has(s.type)) {
      kept.set(s.type, s);
      continue;
    }
    exp += s.spent;
    for (let t = 0; t < s.tier; t++) tech += upgradeCost(s.type, t).tech;
  }
  // Slots were 5 to start with, then 1000 EXP, doubling.
  if (isInt(slots, 5, 10)) exp += 1000 * (2 ** (slots - 5) - 1);
  // A place in the lineup passes to the ship of its type that stays.
  const now = (uid: unknown): number | null => {
    const ship = ships.find((s) => s.uid === uid);
    return ship ? kept.get(ship.type)!.uid : null;
  };
  const lead = now(lineup.lead);
  const squad = [...new Set((Array.isArray(lineup.squad) ? lineup.squad : []).map(now))].filter((u) => u !== null && u !== lead).slice(0, MAX_WINGS);
  const plus = (v: unknown, more: number) => (typeof v === 'number' ? v + more : v);
  return {
    ...data, exp: plus(old.exp, exp), tech: plus(old.tech, tech), lineup: { lead, squad }, wings: squad.length,
    bestLevel: Math.max(typeof old.bestLevel === 'number' ? old.bestLevel : 1, isInt(endlessBest, 0, 10_000) ? endlessBest : 0),
    fleet: ships.filter((s) => kept.get(s.type) === s).map(({ uid, type, name, tier, spent }) => ({ uid, type, name, tier, spent })),
  };
}

function migrateOlder(from: number, data: Record<string, unknown>): unknown {
  // v8 -> v9: painted became the standard look; 'pixel' was only ever stored as the old default.
  if (from === 8 && isObject(data.story)) return { ...data, story: { ...data.story, look: 'painted' } };
  if (from >= 5) return data;
  if (from === 3 || from === 4) {
    const settings = isObject(data.settings) ? { ...data.settings, closeView: false } : null;
    // v3 -> v4: everyone goes through the new recruit tutorial once.
    const tutorial = from === 3 ? { step: FIRST_STEP, squadLesson: false, tips: [] } : data.tutorial;
    return { ...data, settings, tutorial, skill: upgradeSkillRecord(data.skill) ?? newSkillRecord() };
  }
  const p = defaultProfile();
  const oldSettings = isObject(data.settings) ? data.settings : {};
  if (typeof oldSettings.screenShake === 'boolean') p.settings.screenShake = oldSettings.screenShake;
  const lastShip = isShip(data.lastShip) ? data.lastShip : 'falcon';

  if (from === 1) {
    addShip(p, 'falcon');
    p.lineup.lead = p.fleet[0]!.uid;
    return p;
  }
  if (from !== 2) return null;

  for (const k of ['hitStop', 'killCam', 'emergencyCalls'] as const) {
    if (typeof oldSettings[k] === 'boolean') p.settings[k] = oldSettings[k];
  }
  if (typeof oldSettings.mode === 'string' && (MODE_ORDER as readonly string[]).includes(oldSettings.mode)) {
    p.settings.mode = oldSettings.mode as DifficultyMode;
  }
  if (isInt(data.level, 1, 10_000)) p.level = data.level;
  if (isInt(data.bestLevel, 1, 10_000)) p.bestLevel = data.bestLevel;
  if (isInt(data.exp, 0, 1e9)) p.exp = data.exp;
  if (isInt(data.tech, 0, 1e7)) p.tech = data.tech;
  p.skill = upgradeSkillRecord(data.skill) ?? p.skill;
  const scrapped = Array.isArray(data.scrapped) ? data.scrapped : [];
  const keep = SHIP_ORDER.filter((id) => !scrapped.includes(id));
  for (const id of keep.length > 0 ? keep : ['falcon' as const]) addShip(p, id);
  const lead = p.fleet.find((s) => s.type === lastShip) ?? p.fleet[0]!;
  p.lineup = { lead: lead.uid, squad: p.fleet.filter((s) => s !== lead).slice(0, MAX_WINGS).map((s) => s.uid) };
  p.wings = p.lineup.squad.length;
  return p;
}

/**
 * Keeps everything in `data` that is still valid and fills the rest with
 * defaults. This is what lets a save survive a game update (or one damaged
 * value) without the player losing their rank, ships or progress.
 */
export function repairProfile(raw: unknown): Profile {
  const p = defaultProfile();
  if (!isObject(raw)) return p;
  const data = oneOfEach(raw);
  const int = (v: unknown, lo: number, hi: number, otherwise: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : otherwise;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

  if (isObject(data.pilot)) {
    if (isPilotId(data.pilot.id)) p.pilot.id = data.pilot.id;
    if (isPilotName(data.pilot.name)) p.pilot.name = data.pilot.name;
  }
  if (isObject(data.record)) {
    for (const k of Object.keys(p.record) as (keyof ServiceRecord)[]) p.record[k] = int(data.record[k], 0, 1e12, 0);
  }
  if (isObject(data.settings)) {
    for (const k of Object.keys(p.settings)) {
      const candidate = { ...p.settings, [k]: data.settings[k] };
      if (isSettings(candidate)) p.settings = candidate;
    }
  }

  p.level = int(data.level, 1, 10_000, p.level);
  p.bestLevel = Math.max(p.level, int(data.bestLevel, 1, 10_000, p.bestLevel));
  p.exp = int(data.exp, 0, 1e9, p.exp);
  p.tech = int(data.tech, 0, 1e7, p.tech);

  const seen = new Set<number>();
  for (const s of list(data.fleet)) {
    if (!isObject(s) || !isShip(s.type) || !isInt(s.uid, 1, 1e9 - 1) || seen.has(s.uid) || p.fleet.some((o) => o.type === s.type)) continue;
    seen.add(s.uid);
    p.fleet.push({
      uid: s.uid, type: s.type, name: typeof s.name === 'string' && NAME_PATTERN.test(s.name) ? s.name : SHIPS[s.type].name.toUpperCase(),
      tier: int(s.tier, 0, MAX_TIER, 0), spent: int(s.spent, 0, 1e9, SHIPS[s.type].price),
    });
  }
  p.nextUid = Math.max(int(data.nextUid, 1, 1e9, 1), ...p.fleet.map((s) => s.uid + 1));
  p.wings = int(data.wings, 0, MAX_WINGS, 0);

  const lineup = isObject(data.lineup) ? data.lineup : {};
  const owned = (u: unknown): u is number => typeof u === 'number' && seen.has(u);
  p.lineup.squad = [...new Set(list(lineup.squad).filter(owned))].filter((u) => u !== lineup.lead).slice(0, p.wings);
  p.lineup.lead = owned(lineup.lead) ? lineup.lead : p.lineup.squad.shift() ?? p.fleet[0]?.uid ?? null;

  if (isObject(data.stock)) for (const k of POWERUP_KINDS) p.stock[k] = int(data.stock[k], 0, MAX_STOCK, 0);
  p.supply = list(data.supply).filter(isPowerUp).slice(0, SUPPLY_SLOTS);
  for (const ship of SHIP_ORDER) {
    const kit = isObject(data.specials) ? data.specials[ship] : null;
    if (!isObject(kit)) continue;
    const ids = SHIP_SPECIALS[ship].map((d) => d.id);
    const has = list(kit.owned);
    const mine = ids.filter((id) => has.includes(id));
    const equipped = [...new Set(list(kit.loadout))].filter((id): id is string => typeof id === 'string' && mine.includes(id));
    p.specials[ship] = { owned: mine, loadout: equipped.slice(0, LOADOUT_SIZE) };
  }
  p.skill = repairSkillRecord(data.skill);
  const t = isObject(data.tutorial) ? data.tutorial : {};
  // A step that no longer exists: whoever owns a ship has been through it.
  const step = typeof t.step === 'string' && STEP_IDS.includes(t.step) ? t.step : p.fleet.length > 0 ? DONE : FIRST_STEP;
  p.tutorial = { step, squadLesson: t.squadLesson === true, tips: list(t.tips).filter((x): x is string => typeof x === 'string').slice(0, 20) };
  if (isOrders(data.orders)) p.orders = { offer: [...data.orders.offer], pick: data.orders.pick };
  if (isObject(data.story)) p.story = { completed: int(data.story.completed, 0, MAX_MISSIONS, 0), openingSeen: data.story.openingSeen === true, ...(data.story.launchSeen === true && { launchSeen: true }), look: data.story.look === 'pixel' ? 'pixel' : 'painted' };
  return p;
}

/** Adds a ship to the fleet (no checks; see meta/fleet.ts for the rules). */
export function addShip(p: Profile, type: ShipId): FleetShip {
  const ship: FleetShip = { uid: p.nextUid++, type, name: SHIPS[type].name.toUpperCase(), tier: 0, spent: SHIPS[type].price };
  p.fleet.push(ship);
  return ship;
}

export function createProfileStore(...storages: KeyValueStorage[]): SaveStore<Profile> {
  return new SaveStore(storages, 'titandoom.profile', {
    version: PROFILE_VERSION, validate: isProfile, makeDefault: defaultProfile, migrate, repair: repairProfile,
  });
}
