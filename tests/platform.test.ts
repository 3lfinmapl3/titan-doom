import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { checksum } from '../src/platform/SaveStore';
import { createProfileStore, defaultProfile, isProfile, migrate } from '../src/platform/profile';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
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
    const p = { ...defaultProfile(), level: 12 };
    p.fleet.push({ uid: 1, type: 'hammer', name: 'BIG RED', tier: 2, wrecked: true, spent: 900 });
    p.nextUid = 2;
    p.lineup.lead = 1;
    store.save(p);
    expect(store.load()).toEqual(p);
  });

  it('rejects an edited save', () => {
    const storage = new MemoryStorage();
    const store = createProfileStore(storage);
    store.save({ ...defaultProfile(), exp: 3 });
    const key = [...storage.data.keys()][0]!;
    storage.setItem(key, storage.getItem(key)!.replace('"exp":3', '"exp":9999'));
    expect(store.load().exp).toBe(0);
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

describe('profile validation and migration', () => {
  const withShip = () => {
    const p = defaultProfile();
    p.fleet.push({ uid: 1, type: 'falcon', name: 'FALCON', tier: 0, wrecked: false, spent: 0 });
    p.nextUid = 2;
    p.lineup.lead = 1;
    return p;
  };

  it('rejects names with markup, unknown ships and broken lineups', () => {
    const bad1 = withShip();
    bad1.fleet[0]!.name = '<b>X</b>';
    expect(isProfile(bad1)).toBe(false);
    const bad2 = withShip();
    (bad2.fleet[0] as { type: string }).type = 'warbird';
    expect(isProfile(bad2)).toBe(false);
    const bad3 = withShip();
    bad3.lineup.squad = [1];
    expect(isProfile(bad3)).toBe(false);
    const bad4 = withShip();
    bad4.lineup.lead = 99;
    expect(isProfile(bad4)).toBe(false);
    expect(isProfile(withShip())).toBe(true);
  });

  it('migrates a v2 sandbox save: keeps progress and gives the ships it flew', () => {
    const v2 = {
      settings: { screenShake: false, hitStop: true, killCam: false, mode: 'commander', emergencyCalls: true },
      level: 9, bestLevel: 9, lastShip: 'hammer', exp: 1234, tech: 7, scrapped: ['viper'], skill: newSkillRecord(),
    };
    const p = migrate(2, v2);
    expect(isProfile(p)).toBe(true);
    const prof = p as ReturnType<typeof defaultProfile>;
    expect(prof.level).toBe(9);
    expect(prof.exp).toBe(1234);
    expect(prof.settings.mode).toBe('commander');
    expect(prof.fleet.map((s) => s.type)).toEqual(['falcon', 'hammer', 'lancer', 'hornet', 'tempest']);
    expect(prof.fleet.find((s) => s.uid === prof.lineup.lead)!.type).toBe('hammer');
    expect(prof.lineup.squad).toHaveLength(4);
  });

  it('v4 -> v5: ranks start over, ships and money stay', () => {
    const { rank: _r, ...oldSkill } = newSkillRecord();
    const { closeView: _c, menuSong: _m, ...settings } = defaultProfile().settings;
    const v4 = { ...withShip(), exp: 500, tech: 9, settings, tutorial: { step: 'done', squadLesson: true },
      skill: { ...oldSkill, rating: 1400, rankIndex: 9, demoteCount: 0, promoProtectLevels: 1 } };
    const p = migrate(4, v4);
    expect(isProfile(p)).toBe(true);
    const prof = p as ReturnType<typeof defaultProfile>;
    expect(prof.skill.rank.index).toBe(-1);
    expect(prof.skill.rating).toBe(1200);
    expect(prof.tutorial.step).toBe('done');
    expect([prof.exp, prof.tech, prof.fleet.length]).toEqual([500, 9, 1]);
  });

  it('v5 -> v6: adds the menu song and keeps everything else', () => {
    const { menuSong: _m, ...settings } = defaultProfile().settings;
    const p = withShip();
    p.exp = 777;
    const next = migrate(5, { ...p, settings: { ...settings, closeView: true } });
    expect(isProfile(next)).toBe(true);
    expect(next).toEqual({ ...p, settings: { ...settings, closeView: true, menuSong: 'mix' } });
    expect(isProfile({ ...p, settings: { ...p.settings, menuSong: 'song9' } })).toBe(false);
  });

  it('loads a v2 save through the store', () => {
    const storage = new MemoryStorage();
    const data = { settings: { screenShake: true, hitStop: true, killCam: true, mode: 'adaptive', emergencyCalls: true },
      level: 4, bestLevel: 4, lastShip: 'falcon', exp: 10, tech: 3, scrapped: [], skill: newSkillRecord() };
    storage.setItem('titandoom.profile', JSON.stringify({ v: 2, data, sum: checksum('titan-doom/save' + 2 + JSON.stringify(data)) }));
    const p = createProfileStore(storage).load();
    expect(p.level).toBe(4);
    expect(p.fleet).toHaveLength(6);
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
