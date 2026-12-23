import { describe, expect, it } from 'vitest';
import { BossSighting, CriticalCue, shareInView } from '../src/audio/cues';
import { menuPlaylist, Rotation } from '../src/audio/playlist';
import { BATTLE_SONGS, RECORDINGS, SONGS } from '../src/config/music';

describe('critical hull alarm', () => {
  it('sounds once, reminds now and then, and stops when repaired', () => {
    const c = new CriticalCue();
    expect(c.update(0.1, 0.9, true)).toBeNull();
    expect(c.update(0.1, 0.25, true)).toBe('play');
    expect(c.update(0.1, 0.32, true)).toBeNull(); // hovering near the line does not retrigger
    expect(c.update(0.1, 0.28, true)).toBeNull();
    expect(c.update(9, 0.28, true)).toBe('remind');
    expect(c.update(0.1, 0.5, true)).toBe('stop');
    expect(c.update(0.1, 0.5, true)).toBeNull();
  });

  it('goes quiet while paused or down', () => {
    const c = new CriticalCue();
    c.update(0.1, 0.1, true);
    expect(c.update(0.1, 0.1, false)).toBe('stop');
    expect(c.update(0.1, 0.1, false)).toBeNull();
  });
});

describe('boss sighting', () => {
  const view = { x: 0, y: 0, width: 1000, height: 500 };

  it('measures how much of a boss is on screen', () => {
    expect(shareInView(500, 250, 200, view)).toBe(1);
    expect(shareInView(1000, 250, 200, view)).toBeCloseTo(0.5);
    expect(shareInView(1200, 250, 200, view)).toBe(0);
  });

  it('fires once per boss, at a tenth in view, and never again', () => {
    const b = new BossSighting();
    expect(b.check(1, 1095, 250, 200, view)).toBe(false);
    expect(b.check(1, 1075, 250, 200, view)).toBe(true);
    expect(b.check(1, 2000, 250, 200, view)).toBe(false);
    expect(b.check(1, 500, 250, 200, view)).toBe(false);
    expect(b.check(2, 500, 250, 200, view)).toBe(true);
  });
});

describe('playlists', () => {
  it('repeats a single song', () => {
    const p = menuPlaylist('song2');
    const whole = { song: 'song2', from: 0, to: RECORDINGS.song2.to };
    expect([p.next(), p.next()]).toEqual([whole, whole]);
  });

  it('mixes all five, picking each up where it left off', () => {
    const p = menuPlaylist('mix');
    const turns = Array.from({ length: 25 }, () => p.next());
    expect(new Set(turns.slice(0, 5).map((t) => t.song)).size).toBe(SONGS.length);
    const second = turns.filter((t) => t.song === 'song2');
    expect(second[1]!.from).toBe(second[0]!.to);
    for (const t of turns) {
      expect(t.to).toBeLessThanOrEqual(RECORDINGS[t.song].to);
      expect(t.to - t.from).toBeGreaterThan(20);
    }
  });

  it('opens with a different song from one start to the next', () => {
    const first = new Set(Array.from({ length: 200 }, () => menuPlaylist('mix').next().song));
    expect(first.size).toBe(SONGS.length);
  });

  it('alternates the battle tracks and lets a boss jump the queue', () => {
    const r = new Rotation(BATTLE_SONGS, () => 0.99);
    expect([r.next().song, r.next().song, r.next().song]).toEqual(['evilVsGood', 'titanHullBreak', 'evilVsGood']);
    r.cue('titanHullBreak');
    expect(r.next().song).toBe('titanHullBreak');
    expect(r.next().song).toBe('evilVsGood');
  });
});
