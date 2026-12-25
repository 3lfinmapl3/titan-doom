/**
 * How songs are written down, and how a bar of one turns into notes. Pure, so
 * the whole soundtrack can be checked without playing it.
 *
 * A song is a list of sections; a section is a chord row plus layers. A layer
 * is one instrument with one of:
 * - `steps`: sixteenth-note patterns, one string per bar, repeated. For pitched
 *   instruments a digit is a chord tone (0 root, 1 third, 2 fifth, 3 root an
 *   octave up...); for drums `x` loud, `o` medium, `-` soft. `_` holds, `.` rests.
 * - `tune`: a melody such as 'D5/1.5 A4/.5 -/2' (note/beats, '-' rests), repeated.
 * - `pad`: the chord itself, held for the bar, voiced around the given note.
 */
import { chord, chordTone, note, voicing } from './theory';

export type Inst =
  | 'pad' | 'choir' | 'strings' | 'bass' | 'sub' | 'pluck' | 'bell' | 'piano' | 'lead' | 'brass'
  | 'kick' | 'snare' | 'hat' | 'tom' | 'tick' | 'crash' | 'impact' | 'riser';
export const DRUMS: ReadonlySet<Inst> = new Set<Inst>(['kick', 'snare', 'hat', 'tom', 'tick', 'crash', 'impact', 'riser']);

export interface Layer {
  inst: Inst;
  /** Loudness, 1 = the instrument's normal level. */
  vel?: number;
  /** Octave of the root for `steps`; octaves to shift for `tune`. */
  oct?: number;
  steps?: readonly string[];
  tune?: string;
  pad?: string;
}

export interface Section {
  name: string;
  bars: number;
  /** One chord per bar, repeated. */
  chords: string;
  layers: readonly Layer[];
}

export interface Song {
  bpm: number;
  sections: readonly Section[];
  /** Section to go back to after the last. */
  loop: number;
}

export interface NoteEvent {
  inst: Inst;
  /** Beats from the start of the bar. */
  beat: number;
  beats: number;
  notes: readonly number[];
  vel: number;
}

export const BEATS = 4;
const STEPS = 16;
const HIT: Readonly<Record<string, number>> = { x: 1, o: 0.62, '-': 0.34 };

export interface TuneNote {
  beat: number;
  beats: number;
  midi: number;
}

const tunes = new Map<string, { notes: TuneNote[]; length: number }>();
export function parseTune(tune: string): { notes: TuneNote[]; length: number } {
  let parsed = tunes.get(tune);
  if (!parsed) {
    let beat = 0;
    const notes: TuneNote[] = [];
    for (const token of tune.split(/[\s|]+/).filter(Boolean)) {
      const [name, dur] = token.split('/');
      const beats = dur ? Number(dur) : 1;
      if (!(beats > 0)) throw new Error(`Bad length: ${token}`);
      if (name !== '-') notes.push({ beat, beats, midi: note(name!) });
      beat += beats;
    }
    parsed = { notes, length: beat };
    tunes.set(tune, parsed);
  }
  return parsed;
}

const row = (s: Section): string[] => s.chords.split(/\s+/).filter(Boolean);
export const chordOf = (s: Section, bar: number): ReturnType<typeof chord> => {
  const r = row(s);
  return chord(r[bar % r.length]!);
};

/** Everything that starts in bar `bar` of a section. */
export function barEvents(s: Section, bar: number): NoteEvent[] {
  const c = chordOf(s, bar);
  const out: NoteEvent[] = [];
  for (const l of s.layers) {
    const vel = l.vel ?? 1;
    if (l.pad) out.push({ inst: l.inst, beat: 0, beats: BEATS, notes: voicing(c, note(l.pad)), vel });
    if (l.tune) {
      const { notes, length } = parseTune(l.tune);
      const from = (bar * BEATS) % length;
      for (const n of notes) if (n.beat >= from && n.beat < from + BEATS) out.push({ inst: l.inst, beat: n.beat - from, beats: n.beats, notes: [n.midi + 12 * (l.oct ?? 0)], vel });
    }
    if (l.steps) {
      const p = l.steps[bar % l.steps.length]!;
      for (let i = 0; i < STEPS; i++) {
        const ch = p[i]!;
        if (ch === '.' || ch === '_') continue;
        let hold = 1;
        while (p[i + hold] === '_') hold++;
        const drum = DRUMS.has(l.inst);
        // Off-beats a little softer: the difference between a groove and a machine.
        const feel = drum ? HIT[ch]! : i % 4 === 0 ? 1 : 0.8;
        out.push({ inst: l.inst, beat: i / 4, beats: hold / 4, notes: drum ? [] : [chordTone(c, Number(ch), l.oct ?? 3)], vel: vel * feel });
      }
    }
  }
  return out;
}

/** The bar after this one, following the song's loop. */
export function nextBar(song: Song, section: number, bar: number): { section: number; bar: number } {
  if (bar + 1 < song.sections[section]!.bars) return { section, bar: bar + 1 };
  return { section: section + 1 < song.sections.length ? section + 1 : song.loop, bar: 0 };
}
