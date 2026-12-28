import { describe, expect, it } from 'vitest';
import { BossSighting, CriticalCue, shareInView } from '../src/audio/cues';
import { Repeat, Rotation } from '../src/audio/playlist';
import { BATTLE, RECORDINGS, STORY_CUES, THEMES } from '../src/config/music';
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
  it('takes the battle tracks in turn, and repeats a boss song', () => {
    const r = new Rotation(BATTLE, () => 0.99);
    expect([r.next().song, r.next().song, r.next().song, r.next().song]).toEqual([...BATTLE, BATTLE[0]]);
    const boss = new Repeat('boss');
    expect([boss.next().song, boss.next().song]).toEqual(['boss', 'boss']);
  });

  it('opens with a different song from one start to the next', () => {
    const first = new Set(Array.from({ length: 200 }, () => new Rotation(THEMES).next().song));
    expect(first.size).toBe(THEMES.length);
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
