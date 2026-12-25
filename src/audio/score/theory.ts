/** Notes, chords and voicings as MIDI numbers. Pure. */

const LETTER: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY: Readonly<Record<string, readonly number[]>> = { '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], sus: [0, 5, 7], add9: [0, 4, 7, 14], m9: [0, 3, 7, 14] };

const pitchClass = (letter: string, accidental: string): number => (LETTER[letter]! + (accidental === '#' ? 1 : accidental === 'b' ? 11 : 0)) % 12;

/** 'C#5' -> 73. */
export function note(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Bad note: ${name}`);
  // 'Cb5' would wrap an octave; the songs don't use it.
  return pitchClass(m[1]!, m[2]!) + 12 * (Number(m[3]) + 1);
}

export interface Chord {
  /** 0..11. */
  root: number;
  intervals: readonly number[];
}

export function chord(name: string): Chord {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name);
  const intervals = m && QUALITY[m[3]!];
  if (!m || !intervals) throw new Error(`Bad chord: ${name}`);
  return { root: pitchClass(m[1]!, m[2]!), intervals };
}

export const inChord = (c: Chord, midi: number): boolean => c.intervals.some((i) => (c.root + i - midi) % 12 === 0);

/** The nth chord tone counting up from the root in `octave`; 3 is the root an octave up for a triad. */
export function chordTone(c: Chord, index: number, octave: number): number {
  const n = c.intervals.length;
  return c.root + 12 * (octave + 1) + c.intervals[index % n]! + 12 * Math.floor(index / n);
}

/** Every chord tone placed as close as possible to `centre`, so chords change without leaping. */
export const voicing = (c: Chord, centre: number): number[] =>
  c.intervals.map((i) => {
    const pc = (c.root + i) % 12;
    const low = centre - 6;
    return low + ((((pc - low) % 12) + 12) % 12);
  }).sort((a, b) => a - b);

export const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
