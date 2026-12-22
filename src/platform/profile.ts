/**
 * Player profile: settings, campaign progress, currencies and the Threat
 * Director's skill record. The Fleet and Store data join in Milestone 3.
 */
import { MODE_ORDER, type DifficultyMode } from '../config/difficulty';
import { SHIP_ORDER, type ShipId } from '../config/ships';
import { isSkillRecord, newSkillRecord, type SkillRecord } from '../sim/director/SkillRecord';
import { SaveStore, type KeyValueStorage } from './SaveStore';

export interface Settings {
  screenShake: boolean;
  hitStop: boolean;
  killCam: boolean;
  mode: DifficultyMode;
  /** Emergency squad auto-calls (only where the mode allows switching them off). */
  emergencyCalls: boolean;
}

export interface Profile {
  settings: Settings;
  level: number;
  bestLevel: number;
  lastShip: ShipId;
  exp: number;
  tech: number;
  /** Ships lost out of comms range (sandbox fleet until the Fleet screen arrives). */
  scrapped: ShipId[];
  skill: SkillRecord;
}

export const PROFILE_VERSION = 2;

export const defaultProfile = (): Profile => ({
  settings: { screenShake: true, hitStop: true, killCam: true, mode: 'adaptive', emergencyCalls: true },
  level: 1,
  bestLevel: 1,
  lastShip: 'falcon',
  exp: 0,
  tech: 3,
  scrapped: [],
  skill: newSkillRecord(),
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const isShip = (v: unknown): v is ShipId => typeof v === 'string' && (SHIP_ORDER as readonly string[]).includes(v);

export function isProfile(data: unknown): data is Profile {
  if (!isObject(data) || !isObject(data.settings)) return false;
  const s = data.settings;
  return (
    typeof s.screenShake === 'boolean' && typeof s.hitStop === 'boolean' && typeof s.killCam === 'boolean' &&
    typeof s.emergencyCalls === 'boolean' && typeof s.mode === 'string' && (MODE_ORDER as readonly string[]).includes(s.mode) &&
    isInt(data.level, 1, 10_000) && isInt(data.bestLevel, 1, 10_000) && isShip(data.lastShip) &&
    isInt(data.exp, 0, 1e9) && isInt(data.tech, 0, 1e7) &&
    Array.isArray(data.scrapped) && data.scrapped.length <= SHIP_ORDER.length && data.scrapped.every(isShip) &&
    isSkillRecord(data.skill)
  );
}

/** v1 (Milestone 1) kept only screen shake, best wave and last ship. */
function migrate(from: number, data: unknown): unknown {
  if (from !== 1 || !isObject(data)) return null;
  const p = defaultProfile();
  if (isObject(data.settings) && typeof data.settings.screenShake === 'boolean') p.settings.screenShake = data.settings.screenShake;
  if (isShip(data.lastShip)) p.lastShip = data.lastShip;
  return p;
}

export function createProfileStore(storage: KeyValueStorage): SaveStore<Profile> {
  return new SaveStore(storage, 'titandoom.profile', PROFILE_VERSION, isProfile, defaultProfile, migrate);
}

/** Ships available to fly this battle (sandbox: every ship not scrapped). */
export function availableShips(p: Profile): ShipId[] {
  return SHIP_ORDER.filter((id) => !p.scrapped.includes(id));
}
