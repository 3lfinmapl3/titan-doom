import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { checksum } from '../src/platform/SaveStore';
import { createProfileStore, defaultProfile, isProfile, migrate, repairProfile } from '../src/platform/profile';
import { addressed, addToRecord, callsign, cleanName, newPilot, newRecord } from '../src/platform/pilot';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import type { KeyValueStorage } from '../src/platform/SaveStore';

/** A new pilot, whatever their random ID. */
const fresh = () => ({ ...defaultProfile(), pilot: { id: expect.stringMatching(/^TD-/), name: null } });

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
    p.fleet.push({ uid: 1, type: 'hammer', name: 'BIG RED', tier: 2, spent: 900 });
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
    expect(store.load()).toEqual(fresh());
    storage.setItem('titandoom.profile', JSON.stringify({ v: 1, data: { lastShip: '<script>' }, sum: 'x' }));
    expect(store.load()).toEqual(fresh());
  });
});

describe('profile validation and migration', () => {
  const withShip = () => {
    const p = defaultProfile();
    p.fleet.push({ uid: 1, type: 'falcon', name: 'FALCON', tier: 0, spent: 0 });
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
    const { closeView: _c, ...settings } = defaultProfile().settings;
    const v4 = { ...withShip(), exp: 500, tech: 9, settings, tutorial: { step: 'done', squadLesson: true, tips: [] },
      skill: { ...oldSkill, rating: 1400, rankIndex: 9, demoteCount: 0, promoProtectLevels: 1 } };
    const p = migrate(4, v4);
    expect(isProfile(p)).toBe(true);
    const prof = p as ReturnType<typeof defaultProfile>;
    expect(prof.skill.rank.index).toBe(-1);
    expect(prof.skill.rating).toBe(1200);
    expect(prof.tutorial.step).toBe('done');
    expect([prof.exp, prof.tech, prof.fleet.length]).toEqual([500, 9, 1]);
  });

  describe('v10 -> v11: one ship of each type, bought wing spots', () => {
    const ship = (uid: number, type: string, tier: number, spent: number) => ({ uid, type, name: type.toUpperCase(), tier, wrecked: uid === 3, spent });
    const { wings: _w, ...base } = withShip();
    const v10 = {
      ...base, exp: 100, tech: 1, bestLevel: 6, endlessBest: 11, slots: 7,
      settings: { ...base.settings, soundtrack: 'classic', menuSong: 'song2' },
      fleet: [ship(1, 'falcon', 0, 0), ship(2, 'viper', 0, 700), ship(3, 'viper', 2, 1900), ship(4, 'viper', 1, 1100), ship(5, 'hammer', 0, 450)],
      nextUid: 6, lineup: { lead: 2, squad: [1, 3, 5] },
    };

    it('keeps the best of each and gives everything else back', () => {
      const p = migrate(10, v10) as ReturnType<typeof defaultProfile>;
      expect(isProfile(p)).toBe(true);
      expect(p.fleet.map((s) => s.uid)).toEqual([1, 3, 5]);
      // Two Vipers and two extra slots (1000 + 2000), and the Alien Tech of one Mk II.
      expect([p.exp, p.tech]).toEqual([100 + 700 + 1100 + 3000, 1 + 2]);
      // The Viper that stays leads in place of the one that led; the wingmen keep their places.
      expect([p.lineup, p.wings, p.bestLevel]).toEqual([{ lead: 3, squad: [1, 5] }, 2, 11]);
    });

    it('happens once, also when the save needs repair', () => {
      const p = migrate(10, v10);
      expect(repairProfile(p)).toEqual(p);
      expect(repairProfile(v10)).toEqual(p);
    });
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

describe('progress is never thrown away', () => {
  const KEY = 'titandoom.profile';
  const veteran = () => {
    const p = defaultProfile();
    p.pilot.name = 'MAPLE';
    p.level = p.bestLevel = 14;
    p.exp = 4321;
    p.fleet.push({ uid: 3, type: 'viper', name: 'NIGHT OWL', tier: 2, spent: 900 });
    p.nextUid = 4;
    p.lineup.lead = 3;
    p.skill.rank = { ...p.skill.rank, index: 7, peak: 8 };
    p.tutorial = { step: 'done', squadLesson: true, tips: [] };
    return p;
  };
  const envelope = (v: number, data: unknown) => JSON.stringify({ v, n: 5, data, sum: checksum('titan-doom/save' + v + JSON.stringify(data)) });

  it('v7 -> v8: keeps everything and issues an ID', () => {
    const { pilot: _p, record: _r, ...v7 } = veteran();
    const s = new MemoryStorage();
    s.setItem(KEY, envelope(7, v7));
    const p = createProfileStore(s).load();
    expect(p).toMatchObject(v7);
    expect(p.pilot.id).toMatch(/^TD-/);
  });

  it('one bad value costs that value, not the save', () => {
    const p = veteran();
    const bad = { ...p, exp: null, settings: { ...p.settings, musicVolume: 99, sfxVolume: 3 }, lineup: { lead: 99, squad: [3, 3] },
      fleet: [...p.fleet, { uid: 9, type: 'retired', name: 'X', tier: 0, spent: 0 }], tutorial: { step: 'cut-step' },
      skill: { ...p.skill, history: 'oops', rank: { ...p.skill.rank, form: [{ score: 1.2 }] } } };
    const s = new MemoryStorage();
    s.setItem(KEY, envelope(8, bad));
    const got = createProfileStore(s).load();
    expect(isProfile(got)).toBe(true);
    expect([got.level, got.exp, got.pilot.name, got.skill.rank.index, got.skill.rank.peak]).toEqual([14, 0, 'MAPLE', 7, 8]);
    expect([got.settings.musicVolume, got.settings.sfxVolume]).toEqual([6, 3]);
    expect([got.fleet.length, got.lineup.lead, got.tutorial.step]).toEqual([1, 3, 'done']);
    expect(s.getItem(KEY + '.old')).toBe(envelope(8, bad));
  });

  it('repairing a sound profile changes nothing', () => {
    const p = veteran();
    expect(repairProfile(p)).toEqual(p);
  });

  it('reads a save from a newer version as far as it can', () => {
    const s = new MemoryStorage();
    s.setItem(KEY, envelope(99, { ...veteran(), newThing: { a: 1 } }));
    expect(createProfileStore(s).load()).toEqual({ ...veteran(), pilot: { id: expect.any(String), name: 'MAPLE' } });
  });

  it('never writes a broken save', () => {
    const s = new MemoryStorage();
    const store = createProfileStore(s);
    const p = veteran();
    p.exp = NaN;
    p.tech = 4.5;
    store.save(p);
    const got = store.load();
    expect([got.level, got.exp, got.tech]).toEqual([14, 0, 5]);
  });

  it('falls back to the last session when the live save is damaged', () => {
    const s = new MemoryStorage();
    createProfileStore(s).save(veteran());
    const store = createProfileStore(s);
    store.save({ ...store.load(), level: 15, bestLevel: 15 });
    s.setItem(KEY, s.getItem(KEY)!.slice(0, 200));
    expect(createProfileStore(s).load().level).toBe(14);
  });

  it('takes the newest copy of two storages, survives losing one, and erases both', () => {
    const [web, app] = [new MemoryStorage(), new MemoryStorage()];
    const store = createProfileStore(web, app);
    store.save(veteran());
    const stale = web.getItem(KEY)!;
    store.save({ ...veteran(), level: 20, bestLevel: 20 });
    web.setItem(KEY, stale);
    expect(createProfileStore(web, app).load().level).toBe(20);
    web.data.clear();
    const again = createProfileStore(web, app);
    expect(again.load().level).toBe(20);
    again.clear();
    expect(web.data.size + app.data.size).toBe(0);
    expect(createProfileStore(web, app).load().level).toBe(1);
  });
});

describe('pilot', () => {
  it('has a random ID and a callsign until named', () => {
    const [a, b] = [newPilot(), newPilot()];
    expect(a.id).not.toBe(b.id);
    expect(callsign(a)).toBe(`PILOT-${a.id.slice(-4)}`);
    expect(addressed('Well flown, {pilot}.', { ...a, name: 'MAPLE' })).toBe('Well flown, MAPLE.');
  });

  it('cleans typed names', () => {
    expect(cleanName('  night   owl ')).toBe('NIGHT OWL');
    expect(cleanName('ABCDEFGHIJK LMN')).toBe('ABCDEFGHIJK');
    expect(cleanName('   ')).toBeNull();
    expect(cleanName('<b>')).toBeNull();
  });

  it('adds battles to the service record', () => {
    const r = newRecord();
    addToRecord(r, { outcome: 'cleared', kills: 30, bestChain: 9, shipsLost: 1, seconds: 100.4 });
    addToRecord(r, { outcome: 'failed', kills: 5, bestChain: 2, shipsLost: 0, seconds: 20 });
    expect(r).toEqual({ cleared: 1, failed: 1, kills: 35, bestChain: 9, shipsLost: 1, seconds: 120 });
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

describe('settings added in v0.14', () => {
  it('are filled in on older saves, which keep everything else', () => {
    const p = defaultProfile();
    const { closeView: _c, ...settings } = p.settings;
    const old = { ...p, tech: 9, settings: { ...settings, sfxVolume: 3 }, story: { completed: 1, openingSeen: true } };
    const got = repairProfile(old);
    expect(isProfile(got)).toBe(true);
    expect(got.settings).toMatchObject({ closeView: false, sfxVolume: 3 });
    expect(got.story).toEqual({ completed: 1, openingSeen: true, look: 'painted' });
    expect(got.tech).toBe(9);
  });

  it('moves v8 saves to the painted look once, then respects the choice', () => {
    const p = { ...defaultProfile(), tech: 9 };
    p.story = { completed: 1, openingSeen: true, look: 'pixel' };
    expect(migrate(8, p)).toEqual({ ...p, story: { ...p.story, look: 'painted' } });
    expect(repairProfile(p).story.look).toBe('pixel');
  });
});
