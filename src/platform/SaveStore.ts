/**
 * Versioned, checksummed local save that never throws progress away.
 *
 * Saves are wrapped as `{ v, n, data, sum }`: schema version, a counter that
 * grows with every write, the data and its checksum. Each save goes to every
 * storage available (browser storage, plus the app's own on Android), and the
 * newest intact copy wins on load. Next to the live save there is a backup
 * from the start of the last session.
 *
 * A save from another game version is migrated, and anything the current
 * version can't use is repaired field by field rather than reset. Nothing from
 * storage is ever executed or trusted as-is.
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

/** What the store needs to know about the data it keeps. */
export interface Schema<T> {
  version: number;
  validate(data: unknown): data is T;
  makeDefault(): T;
  /** Upgrades data saved by an older version; returns null if it can't. */
  migrate(fromVersion: number, data: unknown): unknown;
  /** Builds valid data from whatever is usable, with defaults for the rest. */
  repair(data: unknown): T;
}

interface Envelope {
  v: number;
  n: number;
  data: unknown;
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
  private readonly backupKey: string;
  /** Last save that could not be used as it was, kept for a rescue by hand. */
  private readonly rejectKey: string;
  private writes = 0;

  constructor(private readonly storages: readonly KeyValueStorage[], private readonly key: string, private readonly schema: Schema<T>) {
    this.backupKey = `${key}.bak`;
    this.rejectKey = `${key}.old`;
  }

  load(): T {
    // Live saves first; a backup only counts when no live copy is readable.
    const live = this.read(this.key);
    const backup = this.read(this.backupKey);
    for (const c of [...live, ...backup]) this.writes = Math.max(this.writes, c.env.n);
    const best = live[0] ?? backup[0];
    if (!best) return this.schema.makeDefault();
    this.writeAll(this.backupKey, best.raw);

    const { validate, migrate, repair, version } = this.schema;
    const { v, data } = best.env;
    if (v === version && validate(data)) return data;
    if (v < version) {
      const next = migrate(v, data);
      if (validate(next)) return next;
    }
    this.writeAll(this.rejectKey, best.raw);
    return repair(data);
  }

  save(data: T): void {
    // A value that went bad in play must not cost the player the whole save.
    const good = this.schema.validate(data) ? data : this.schema.repair(data);
    const v = this.schema.version;
    const env = { v, n: ++this.writes, data: good, sum: checksum(SALT + v + JSON.stringify(good)) };
    this.writeAll(this.key, JSON.stringify(env));
  }

  /** Erases every copy. */
  clear(): void {
    for (const s of this.storages) {
      for (const k of [this.key, this.backupKey, this.rejectKey]) {
        try {
          s.removeItem(k);
        } catch {
          /* ignore */
        }
      }
    }
  }

  /** Intact copies under `key`, newest first. */
  private read(key: string): { env: Envelope; raw: string }[] {
    const found: { env: Envelope; raw: string }[] = [];
    for (const s of this.storages) {
      try {
        const raw = s.getItem(key);
        const env = raw && raw.length <= MAX_BYTES ? parse(raw) : null;
        if (env) found.push({ env, raw: raw! });
        else if (raw && raw.length <= MAX_BYTES) s.setItem(this.rejectKey, raw);
      } catch {
        /* this storage is unavailable */
      }
    }
    return found.sort((a, b) => b.env.n - a.env.n);
  }

  private writeAll(key: string, raw: string): void {
    for (const s of this.storages) {
      try {
        s.setItem(key, raw);
      } catch {
        // Storage full or unavailable (private mode). The game keeps running.
      }
    }
  }
}

function parse(raw: string): Envelope | null {
  let env: { v?: unknown; n?: unknown; data?: unknown; sum?: unknown };
  try {
    env = JSON.parse(raw) as typeof env;
  } catch {
    return null;
  }
  if (typeof env !== 'object' || env === null || typeof env.v !== 'number') return null;
  if (typeof env.data !== 'object' || env.data === null) return null;
  if (checksum(SALT + env.v + JSON.stringify(env.data)) !== env.sum) return null;
  // Saves from before v8 have no counter.
  return { v: env.v, n: typeof env.n === 'number' && Number.isSafeInteger(env.n) ? env.n : 0, data: env.data };
}
