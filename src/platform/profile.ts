/**
 * Player profile: settings, campaign progress, currencies, the fleet and the
 * Threat Director's skill record.
 *
 * Version history:
 * - v1 (Milestone 1): screen shake, last ship.
 * - v2 (Milestone 2): difficulty, campaign level, EXP/Tech, skill record; every
 *   ship was free to fly (sandbox).
 * - v3 (Milestone 3): owned fleet with names and tiers, lineup, slots,
 *   power-up stock and supply pack, specials, audio volumes, Endless best.
 * - v4 (v0.8): recruit tutorial progress.
 * - v5 (v0.9): new rank ladder (everyone starts Unranked), close-up battle view.
 * - v6 (v0.10): menu song choice.
 * - v7 (v0.11): specials per ship type. Berserk rounds are gone; owners get their Alien Tech back.
 */
import { MODE_ORDER, type DifficultyMode } from '../config/difficulty';
import { MAX_SLOTS, MAX_STOCK, MAX_TIER, NAME_PATTERN, START_SLOTS, SUPPLY_SLOTS } from '../config/economy';
import { MENU_SONGS, type MenuSong } from '../config/music';
import { POWERUPS, type PowerUpKind } from '../config/powerups';
import { SHIP_ORDER, SHIPS, type ShipId } from '../config/ships';
import { LOADOUT_SIZE, SHIP_SPECIALS } from '../config/specials';
import { isSkillRecord, newSkillRecord, upgradeSkillRecord, type SkillRecord } from '../sim/director/SkillRecord';
import { FIRST_STEP, STEP_IDS } from '../tutorial/steps';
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
  menuSong: MenuSong;
  /** Battle camera: true = the zoomed-in view. */
  closeView: boolean;
}

/** One ship the player owns. `uid` is unique for the life of the profile. */
export interface FleetShip {
  uid: number;
  type: ShipId;
  name: string;
  tier: number;
  /** Destroyed in battle: must be repaired before it can fly. */
  wrecked: boolean;
  /** EXP spent on it (price + upgrades), for sell refunds. */
  spent: number;
}

export interface Lineup {
  /** Ship the player flies. */
  lead: number | null;
  /** Companions that can be called in (up to 4). */
  squad: number[];
}

/** Specials bought for one ship type, and the ones it takes into battle (in button order). */
export interface SpecialKit {
  owned: string[];
  loadout: string[];
}

export interface Profile {
  settings: Settings;
  level: number;
  bestLevel: number;
  /** Most levels cleared in one Endless run. */
  endlessBest: number;
  exp: number;
  tech: number;
  fleet: FleetShip[];
  nextUid: number;
  slots: number;
  lineup: Lineup;
  /** Power-ups bought in the Store, waiting to be packed. */
  stock: Record<PowerUpKind, number>;
  /** Power-ups packed for the next level (used from the HUD). */
  supply: PowerUpKind[];
  specials: Record<ShipId, SpecialKit>;
  skill: SkillRecord;
  /** Recruit tutorial: current step id (see tutorial/steps.ts), and whether the squad lesson is done. */
  tutorial: { step: string; squadLesson: boolean };
}

export const PROFILE_VERSION = 7;
/** What Berserk rounds cost before v7, paid back on upgrade. */
const BERSERK_REFUND = 12;
export const MAX_SQUAD = 4;

const POWERUP_KINDS = Object.keys(POWERUPS) as PowerUpKind[];
const emptyStock = (): Record<PowerUpKind, number> =>
  Object.fromEntries(POWERUP_KINDS.map((k) => [k, 0])) as Record<PowerUpKind, number>;

const emptySpecials = (): Record<ShipId, SpecialKit> =>
  Object.fromEntries(SHIP_ORDER.map((id) => [id, { owned: [], loadout: [] }])) as unknown as Record<ShipId, SpecialKit>;

export const defaultSettings = (): Settings => ({
  screenShake: true, hitStop: true, killCam: true, mode: 'adaptive', emergencyCalls: true, sfxVolume: 8, musicVolume: 6, menuSong: 'mix', closeView: false,
});

/** A brand-new pilot: no ships yet (the Falcon is free in the Store), 3 Alien Tech. */
export const defaultProfile = (): Profile => ({
  settings: defaultSettings(),
  level: 1,
  bestLevel: 1,
  endlessBest: 0,
  exp: 0,
  tech: 3,
  fleet: [],
  nextUid: 1,
  slots: START_SLOTS,
  lineup: { lead: null, squad: [] },
  stock: emptyStock(),
  supply: [],
  specials: emptySpecials(),
  skill: newSkillRecord(),
  tutorial: { step: FIRST_STEP, squadLesson: false },
});

// ---------------------------------------------------------------- validation

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const isShip = (v: unknown): v is ShipId => typeof v === 'string' && (SHIP_ORDER as readonly string[]).includes(v);
const isPowerUp = (v: unknown): v is PowerUpKind => typeof v === 'string' && (POWERUP_KINDS as string[]).includes(v);

function isSettings(s: unknown): s is Settings {
  return (
    isObject(s) &&
    typeof s.screenShake === 'boolean' && typeof s.hitStop === 'boolean' && typeof s.killCam === 'boolean' &&
    typeof s.emergencyCalls === 'boolean' && typeof s.closeView === 'boolean' && typeof s.mode === 'string' && (MODE_ORDER as readonly string[]).includes(s.mode) &&
    isInt(s.sfxVolume, 0, 10) && isInt(s.musicVolume, 0, 10) &&
    typeof s.menuSong === 'string' && (MENU_SONGS as readonly string[]).includes(s.menuSong)
  );
}

function isFleetShip(v: unknown): v is FleetShip {
  return (
    isObject(v) && isInt(v.uid, 1, 1e9) && isShip(v.type) && typeof v.name === 'string' && NAME_PATTERN.test(v.name) &&
    isInt(v.tier, 0, MAX_TIER) && typeof v.wrecked === 'boolean' && isInt(v.spent, 0, 1e9)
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

export function isProfile(data: unknown): data is Profile {
  if (!isObject(data) || !isSettings(data.settings)) return false;
  if (!Array.isArray(data.fleet) || data.fleet.length > MAX_SLOTS || !data.fleet.every(isFleetShip)) return false;
  const uids = new Set(data.fleet.map((s: FleetShip) => s.uid));
  if (uids.size !== data.fleet.length) return false;
  const l = data.lineup;
  if (!isObject(l) || !(l.lead === null || (isInt(l.lead, 1, 1e9) && uids.has(l.lead)))) return false;
  if (!Array.isArray(l.squad) || l.squad.length > MAX_SQUAD || !l.squad.every((u) => isInt(u, 1, 1e9) && uids.has(u) && u !== l.lead)) return false;
  if (new Set(l.squad).size !== l.squad.length) return false;
  const stock = data.stock;
  if (!isObject(stock) || !POWERUP_KINDS.every((k) => isInt(stock[k], 0, MAX_STOCK))) return false;
  return (
    isInt(data.level, 1, 10_000) && isInt(data.bestLevel, 1, 10_000) && isInt(data.endlessBest, 0, 10_000) &&
    isInt(data.exp, 0, 1e9) && isInt(data.tech, 0, 1e7) &&
    isInt(data.nextUid, 1, 1e9) && data.fleet.every((s: FleetShip) => s.uid < (data.nextUid as number)) &&
    isInt(data.slots, START_SLOTS, MAX_SLOTS) && data.fleet.length <= data.slots &&
    Array.isArray(data.supply) && data.supply.length <= SUPPLY_SLOTS && data.supply.every(isPowerUp) &&
    isSpecials(data.specials) &&
    isSkillRecord(data.skill) &&
    isObject(data.tutorial) && typeof data.tutorial.step === 'string' && STEP_IDS.includes(data.tutorial.step) &&
    typeof data.tutorial.squadLesson === 'boolean'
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
  return migrateOlder(from, data as Record<string, unknown>);
}

function migrateOlder(from: number, data: Record<string, unknown>): unknown {
  if (from === 6) return data;
  if (from === 5) return { ...data, settings: isObject(data.settings) ? { ...data.settings, menuSong: 'mix' } : null };
  if (from === 3 || from === 4) {
    const settings = isObject(data.settings) ? { ...data.settings, closeView: false, menuSong: 'mix' } : null;
    // v3 -> v4: everyone goes through the new recruit tutorial once.
    const tutorial = from === 3 ? { step: FIRST_STEP, squadLesson: false } : data.tutorial;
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
  // A sandbox pilot may own all six ships: grant the slots they need.
  p.slots = Math.max(START_SLOTS, p.fleet.length);
  const lead = p.fleet.find((s) => s.type === lastShip) ?? p.fleet[0]!;
  p.lineup = { lead: lead.uid, squad: p.fleet.filter((s) => s !== lead).slice(0, MAX_SQUAD).map((s) => s.uid) };
  return p;
}

/** Adds a ship to the fleet (no checks; see meta/fleet.ts for the rules). */
export function addShip(p: Profile, type: ShipId): FleetShip {
  const ship: FleetShip = { uid: p.nextUid++, type, name: SHIPS[type].name.toUpperCase(), tier: 0, wrecked: false, spent: SHIPS[type].price };
  p.fleet.push(ship);
  return ship;
}

export function createProfileStore(storage: KeyValueStorage): SaveStore<Profile> {
  return new SaveStore(storage, 'titandoom.profile', PROFILE_VERSION, isProfile, defaultProfile, migrate);
}
