import { describe, expect, it } from 'vitest';
import { BossSighting, CriticalCue, shareInView } from '../src/audio/cues';
import { menuPlaylist, Repeat, Rotation } from '../src/audio/playlist';
import { BATTLE_SETS, RECORDINGS, SONGS, STORY_CUES } from '../src/config/music';
import { ACT_TITLE_SECONDS } from '../src/story/acts';
import { BOOM_AT } from '../src/story/film/EscapeFilm';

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

  it('takes the battle tracks in turn, and repeats a boss song', () => {
    const r = new Rotation(BATTLE_SETS.classic.battle, () => 0.99);
    expect([r.next().song, r.next().song, r.next().song]).toEqual(['evilVsGood', 'titanHullBreak', 'evilVsGood']);
    const boss = new Repeat('boss');
    expect([boss.next().song, boss.next().song]).toEqual(['boss', 'boss']);
  });
});

describe('recordings', () => {
  it('are long enough to blend', () => {
    for (const { from, to } of Object.values(RECORDINGS)) {
      expect(to - from).toBeGreaterThan(10);
    }
  });

  it('break off exactly at the explosion', () => {
    // The dread falls silent 35 s into its recording.
    expect(RECORDINGS[STORY_CUES.void.song].from + ACT_TITLE_SECONDS + BOOM_AT).toBeCloseTo(34.95, 1);
  });
});
