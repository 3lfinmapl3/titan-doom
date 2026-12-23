import { describe, expect, it } from 'vitest';
import { BossSighting, CriticalCue, shareInView } from '../src/audio/cues';
import { Playlist } from '../src/audio/playlist';
import { SONG_END } from '../src/config/music';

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

describe('menu playlist', () => {
  it('repeats a single song', () => {
    const p = new Playlist('song2');
    expect(p.next()).toEqual({ song: 'song2', from: 0, to: SONG_END.song2 });
    expect(p.next()).toEqual({ song: 'song2', from: 0, to: SONG_END.song2 });
  });

  it('mixes all three in turn, picking each up where it left off', () => {
    const p = new Playlist('mix');
    const turns = Array.from({ length: 12 }, () => p.next());
    expect(turns.slice(0, 4).map((t) => t.song)).toEqual(['song1', 'song2', 'song3', 'song1']);
    const second = turns.filter((t) => t.song === 'song2');
    expect(second[1]!.from).toBe(second[0]!.to);
    for (const t of turns) {
      expect(t.to).toBeLessThanOrEqual(SONG_END[t.song]);
      expect(t.to - t.from).toBeGreaterThan(20);
    }
  });
});
