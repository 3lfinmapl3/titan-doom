import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { createProfileStore, defaultProfile } from '../src/platform/profile';
import type { KeyValueStorage } from '../src/platform/SaveStore';

class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

describe('profile save', () => {
  it('round-trips a valid profile', () => {
    const storage = new MemoryStorage();
    const store = createProfileStore(storage);
    const p = { ...defaultProfile(), bestWave: 12, lastShip: 'hammer' as const };
    store.save(p);
    expect(store.load()).toEqual(p);
  });

  it('rejects an edited save', () => {
    const storage = new MemoryStorage();
    const store = createProfileStore(storage);
    store.save({ ...defaultProfile(), bestWave: 3 });
    const key = [...storage.data.keys()][0]!;
    storage.setItem(key, storage.getItem(key)!.replace('"bestWave":3', '"bestWave":9999'));
    expect(store.load().bestWave).toBe(0);
  });

  it('rejects garbage and wrong shapes', () => {
    const storage = new MemoryStorage();
    const store = createProfileStore(storage);
    storage.setItem('titandoom.profile', '{not json');
    expect(store.load()).toEqual(defaultProfile());
    storage.setItem('titandoom.profile', JSON.stringify({ v: 1, data: { lastShip: '<script>' }, sum: 'x' }));
    expect(store.load()).toEqual(defaultProfile());
  });
});

describe('EventBus', () => {
  it('delivers to subscribers and stops after unsubscribe', () => {
    const bus = new EventBus<{ ping: number }>();
    const got: number[] = [];
    const off = bus.on('ping', (n) => got.push(n));
    bus.emit('ping', 1);
    off();
    bus.emit('ping', 2);
    expect(got).toEqual([1]);
  });
});
