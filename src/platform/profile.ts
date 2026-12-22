/**
 * Player profile: settings and records. Milestone 1 keeps only what the
 * sandbox needs; the fleet, economy and Threat Director record join later.
 */
import { SHIP_ORDER, type ShipId } from '../config/ships';
import { SaveStore, type KeyValueStorage } from './SaveStore';

export interface Settings {
  screenShake: boolean;
}

export interface Profile {
  settings: Settings;
  bestWave: number;
  lastShip: ShipId;
}

export const PROFILE_VERSION = 1;

export const defaultProfile = (): Profile => ({
  settings: { screenShake: true },
  bestWave: 0,
  lastShip: 'falcon',
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function isProfile(data: unknown): data is Profile {
  if (!isObject(data) || !isObject(data.settings)) return false;
  return (
    typeof data.settings.screenShake === 'boolean' &&
    typeof data.bestWave === 'number' &&
    Number.isInteger(data.bestWave) &&
    data.bestWave >= 0 &&
    data.bestWave < 100_000 &&
    typeof data.lastShip === 'string' &&
    (SHIP_ORDER as readonly string[]).includes(data.lastShip)
  );
}

export function createProfileStore(storage: KeyValueStorage): SaveStore<Profile> {
  return new SaveStore(storage, 'titandoom.profile', PROFILE_VERSION, isProfile, defaultProfile);
}
