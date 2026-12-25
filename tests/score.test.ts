import { describe, expect, it } from 'vitest';
import { BEATS, DRUMS, barEvents, chordOf, nextBar, parseTune, type Section, type Song } from '../src/audio/score/arrange';
import { SONGBOOK } from '../src/audio/score/songs';
import { chord, chordTone, inChord, note, voicing } from '../src/audio/score/theory';
import { BOOM_AT } from '../src/story/OpeningFilm';

const songs = Object.entries(SONGBOOK) as [string, Song][];
const sections = songs.flatMap(([id, s]) => s.sections.map((x): [string, Section] => [`${id}/${x.name}`, x]));

describe('music theory', () => {
  it('reads notes and chords', () => {
    expect([note('A4'), note('C#5'), note('Bb4')]).toEqual([69, 73, 70]);
    expect([0, 1, 2, 3].map((i) => chordTone(chord('Dm'), i, 4))).toEqual([62, 65, 69, 74]);
    expect(voicing(chord('F'), note('A3')).every((m) => Math.abs(m - note('A3')) <= 6)).toBe(true);
  });
});

describe('soundtrack', () => {
  it.each(sections)('%s is written correctly', (_name, s) => {
    for (const l of s.layers) {
      expect(Number(!!l.steps) + Number(!!l.tune) + Number(!!l.pad)).toBe(1);
      l.steps?.forEach((p) => expect(p).toMatch(DRUMS.has(l.inst) ? /^[xo\-._]{16}$/ : /^[0-9._]{16}$/));
      // Tunes fill whole bars and come round with the section.
      if (l.tune) expect((s.bars * BEATS) % parseTune(l.tune).length, l.tune).toBe(0);
    }
  });

  it.each(sections)('%s: long notes belong to their chord', (_name, s) => {
    for (const l of s.layers) {
      if (!l.tune) continue;
      const { notes, length } = parseTune(l.tune);
      for (let from = 0; from < s.bars * BEATS; from += length) {
        for (const n of notes) {
          if (n.beats < 2) continue;
          const bar = Math.floor((from + n.beat) / BEATS);
          expect(inChord(chordOf(s, bar), n.midi), `${l.inst} beat ${n.beat} (bar ${bar + 1})`).toBe(true);
        }
      }
    }
  });

  it('never leaves a bar silent and never asks for too many notes at once', () => {
    for (const [name, s] of sections) {
      for (let b = 0; b < s.bars; b++) {
        const events = barEvents(s, b);
        expect(events.length, name).toBeGreaterThan(0);
        for (let beat = 0; beat < BEATS; beat += 0.25) {
          const sounding = events.filter((e) => e.beat <= beat && e.beat + e.beats > beat);
          expect(sounding.reduce((n, e) => n + Math.max(1, e.notes.length), 0), `${name} bar ${b + 1}`).toBeLessThanOrEqual(16);
        }
      }
    }
  });

  it('loops for ever', () => {
    for (const [, song] of songs) {
      let at = { section: 0, bar: 0 };
      for (let i = 0; i < 200; i++) at = nextBar(song, at.section, at.bar);
      expect(song.sections[at.section]).toBeDefined();
    }
  });

  it('builds the opening up to the exact moment of the blast', () => {
    const { bpm, sections: [s] } = SONGBOOK.void;
    const riser = Array.from({ length: s!.bars }, (_, b) => barEvents(s!, b).filter((e) => e.inst === 'riser').map((e) => b * BEATS + e.beat + e.beats)).flat();
    expect(riser.map((beat) => (beat * 60) / bpm)).toEqual([BOOM_AT]);
  });
});
