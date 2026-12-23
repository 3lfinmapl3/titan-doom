/**
 * Who is playing: a random ID that never changes, the name they chose, and
 * their service record (lifetime totals). Everything stays on the device.
 */
import { NAME_MAX, NAME_PATTERN } from '../config/economy';

export interface Pilot {
  /** Random; says nothing about the player or the device. */
  id: string;
  /** Null until the player has been asked. */
  name: string | null;
}

export interface ServiceRecord {
  cleared: number;
  failed: number;
  kills: number;
  /** Most aliens destroyed in one chain. */
  bestChain: number;
  shipsLost: number;
  seconds: number;
}

const ID_PATTERN = /^TD-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/;

export function newPilot(): Pilot {
  const hex = [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return { id: `TD-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8)}`, name: null };
}

export const newRecord = (): ServiceRecord => ({ cleared: 0, failed: 0, kills: 0, bestChain: 0, shipsLost: 0, seconds: 0 });

/** What the game calls a pilot who gave no name. */
export const defaultCallsign = (p: Pilot): string => `PILOT-${p.id.slice(-4)}`;
export const callsign = (p: Pilot): string => p.name ?? defaultCallsign(p);

/** Tidies a typed name; null if nothing usable is left. */
export function cleanName(name: string): string | null {
  const clean = name.toUpperCase().replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
  return NAME_PATTERN.test(clean) ? clean : null;
}

/** Fills {pilot} in a line of dialogue. */
export const addressed = (line: string, p: Pilot): string => line.replaceAll('{pilot}', callsign(p));

export const isPilotId = (v: unknown): v is string => typeof v === 'string' && ID_PATTERN.test(v);
export const isPilotName = (v: unknown): v is string | null => v === null || (typeof v === 'string' && cleanName(v) === v);

export interface BattleTotals {
  outcome: 'cleared' | 'failed';
  kills: number;
  bestChain: number;
  shipsLost: number;
  seconds: number;
}

export function addToRecord(r: ServiceRecord, b: BattleTotals): void {
  r[b.outcome]++;
  r.kills += Math.max(0, Math.round(b.kills));
  r.bestChain = Math.max(r.bestChain, Math.round(b.bestChain));
  r.shipsLost += Math.max(0, Math.round(b.shipsLost));
  r.seconds += Math.max(0, Math.round(b.seconds));
}

export function flightTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return m < 60 ? `${m} MIN` : `${Math.floor(m / 60)} H ${m % 60} MIN`;
}
