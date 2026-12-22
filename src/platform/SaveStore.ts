/**
 * Versioned, checksummed local save.
 *
 * Saves are wrapped as `{ v, data, sum }`. On load the checksum and a schema
 * validator both have to pass, otherwise the default is used. Older versions
 * go through `migrate` first. Nothing from storage is ever executed or
 * trusted as-is.
 *
 * The checksum catches corruption and casual edits; it is not cryptographic
 * protection (an offline game can't keep a secret key from its own player).
 * See docs/modules/SAVES.md.
 */

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type Validator<T> = (data: unknown) => data is T;
/** Upgrades data saved by an older version; returns null if it can't. */
export type Migrator = (fromVersion: number, data: unknown) => unknown;

interface Envelope {
  v: number;
  data: unknown;
  sum: string;
}

/** FNV-1a 32-bit hash as hex. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

const SALT = 'titan-doom/save';
const MAX_BYTES = 1_000_000;

export class SaveStore<T> {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly key: string,
    private readonly version: number,
    private readonly validate: Validator<T>,
    private readonly makeDefault: () => T,
    private readonly migrate?: Migrator,
  ) {}

  load(): T {
    let raw: string | null;
    try {
      raw = this.storage.getItem(this.key);
    } catch {
      return this.makeDefault();
    }
    if (!raw || raw.length > MAX_BYTES) return this.makeDefault();

    try {
      const env = JSON.parse(raw) as Partial<Envelope>;
      if (typeof env !== 'object' || env === null || typeof env.v !== 'number' || typeof env.sum !== 'string') {
        return this.makeDefault();
      }
      if (checksum(SALT + env.v + JSON.stringify(env.data)) !== env.sum) return this.makeDefault();
      let data = env.data;
      if (env.v !== this.version) {
        if (!this.migrate || env.v > this.version) return this.makeDefault();
        data = this.migrate(env.v, data);
      }
      return this.validate(data) ? data : this.makeDefault();
    } catch {
      return this.makeDefault();
    }
  }

  save(data: T): void {
    const body = JSON.stringify(data);
    const env: Envelope = { v: this.version, data, sum: checksum(SALT + this.version + body) };
    try {
      this.storage.setItem(this.key, JSON.stringify(env));
    } catch {
      // Storage full or unavailable (private mode). The game keeps running; progress just isn't kept.
    }
  }

  clear(): void {
    try {
      this.storage.removeItem(this.key);
    } catch {
      /* ignore */
    }
  }
}
