/**
 * The Android wrapper's side of the game (see MainActivity.HostBridge). In a
 * browser there is no host and everything here quietly does without.
 */
import type { KeyValueStorage } from './SaveStore';

interface HostBridge {
  /** "screen angle, then the 3x3 device-to-world matrix", or "" while there is no reading. */
  tilt?(): string;
  exit(): void;
  saveGet?(key: string): string | null;
  savePut?(key: string, value: string): void;
  saveRemove?(key: string): void;
}

export const host = (): HostBridge | undefined => (window as unknown as { TitanDoomHost?: HostBridge }).TitanDoomHost;

/**
 * Everywhere a save is kept. The app's own storage is written straight to disk,
 * where the web view may hold a write back for a few seconds and lose it if the
 * app is swiped away.
 */
export function saveStorages(): KeyValueStorage[] {
  const out: KeyValueStorage[] = [];
  try {
    out.push(window.localStorage);
  } catch {
    /* blocked by the browser */
  }
  const h = host();
  if (h?.saveGet && h.savePut && h.saveRemove) {
    out.push({
      getItem: (k) => h.saveGet!(k) ?? null,
      setItem: (k, v) => h.savePut!(k, v),
      removeItem: (k) => h.saveRemove!(k),
    });
  }
  return out;
}
