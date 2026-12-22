/**
 * Generated soundtrack: a tiny step sequencer that plays a pad, a bass line,
 * an arpeggio and drums from per-track patterns. Notes are scheduled a little
 * ahead on the audio clock, so timing stays tight even if a frame drops.
 *
 * Tracks: menu (calm), battle, endless (faster), boss (darker, heavier).
 */
import { audio } from './AudioEngine';

export type TrackId = 'menu' | 'battle' | 'endless' | 'boss';

interface Track {
  bpm: number;
  /** Chord roots in semitones from A2 (110 Hz), one per bar. */
  roots: number[];
  /** Chord shape for pads/arps (minor or major intervals). */
  chords: number[][];
  /** Bass steps per bar (16 sixteenths): semitone offset from the root, or null for rest. */
  bass: (number | null)[];
  /** Arp pattern: indices into the chord (+12 per octave step), or null. */
  arp: (number | null)[];
  kick: number[];
  snare: number[];
  hat: number[];
  pad: number;
  bassType: OscillatorType;
  bassCut: number;
}

const MIN = [0, 3, 7];
const MAJ = [0, 4, 7];

const TRACKS: Record<TrackId, Track> = {
  menu: {
    bpm: 76, roots: [0, -4, 3, -2], chords: [MIN, MAJ, MAJ, MAJ],
    bass: [0, null, null, null, null, null, null, null, 7, null, null, null, null, null, null, null],
    arp: [0, null, 1, null, 2, null, 3, null, 2, null, 1, null, 0, null, 1, null],
    kick: [], snare: [], hat: [], pad: 0.05, bassType: 'triangle', bassCut: 500,
  },
  battle: {
    bpm: 124, roots: [5, 5, 1, 3], chords: [MIN, MIN, MAJ, MAJ],
    bass: [0, null, 0, 12, 0, null, 0, 10, 0, null, 0, 12, 0, 7, 10, 12],
    arp: [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 1, 3, 2, 4, 2],
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], pad: 0.025, bassType: 'sawtooth', bassCut: 700,
  },
  endless: {
    bpm: 136, roots: [7, 7, 3, 5], chords: [MIN, MIN, MAJ, MIN],
    bass: [0, 0, 12, 0, 0, 12, 0, 10, 0, 0, 12, 0, 7, 0, 10, 12],
    arp: [0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3, 2, 4, 3, 2],
    kick: [0, 4, 8, 10, 12], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], pad: 0.02, bassType: 'sawtooth', bassCut: 900,
  },
  boss: {
    bpm: 140, roots: [4, 5, 4, 2], chords: [MIN, MAJ, MIN, MAJ],
    bass: [0, 0, null, 0, 1, null, 0, 0, null, 0, 1, null, 0, 13, 12, 1],
    arp: [3, null, 2, null, 1, null, 2, null, 3, null, 4, null, 3, null, 2, null],
    kick: [0, 3, 6, 8, 11, 14], snare: [4, 12], hat: [2, 6, 10, 14], pad: 0.03, bassType: 'square', bassCut: 600,
  },
};

const LOOKAHEAD = 0.25;
const freqOf = (semis: number): number => 110 * 2 ** (semis / 12);

export class Music {
  private track: TrackId | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private bus: GainNode | null = null;

  /** Switches to `id` (with a short fade), or stops with null. */
  play(id: TrackId | null): void {
    if (id === this.track) return;
    this.track = id;
    this.fadeOutBus();
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (!id) return;
    audio.onUnlock(() => {
      if (this.track !== id || this.timer !== null || !audio.ctx) return;
      const ctx = audio.ctx;
      this.bus = ctx.createGain();
      this.bus.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.bus.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.2);
      this.bus.connect(audio.music);
      this.step = 0;
      this.nextTime = ctx.currentTime + 0.1;
      this.timer = window.setInterval(() => this.schedule(), 60);
    });
  }

  get current(): TrackId | null {
    return this.track;
  }

  private fadeOutBus(): void {
    const bus = this.bus;
    this.bus = null;
    if (!bus || !audio.ctx) return;
    const t = audio.ctx.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), t);
    bus.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    window.setTimeout(() => bus.disconnect(), 800);
  }

  private schedule(): void {
    const ctx = audio.ctx;
    if (!ctx || !this.track || !this.bus) return;
    if (ctx.state !== 'running') {
      this.nextTime = ctx.currentTime + 0.1;
      return;
    }
    const tr = TRACKS[this.track];
    const sixteenth = 60 / tr.bpm / 4;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      this.playStep(tr, this.step, this.nextTime, sixteenth);
      this.nextTime += sixteenth;
      this.step = (this.step + 1) % (16 * tr.roots.length);
    }
  }

  private playStep(tr: Track, step: number, t: number, len: number): void {
    const bus = this.bus!;
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const root = tr.roots[bar]!;
    const chord = tr.chords[bar]!;

    if (s === 0) {
      // Pad: the bar's chord, two detuned saws per note, slow attack.
      for (const iv of chord) {
        for (const det of [-7, 7]) {
          audio.tone(t, { type: 'sawtooth', freq: freqOf(root + iv + 12), dur: len * 16, gain: tr.pad, attack: len * 4, detune: det, lowpass: 1400 }, bus);
        }
      }
    }
    const b = tr.bass[s];
    if (b !== null && b !== undefined) {
      audio.tone(t, { type: tr.bassType, freq: freqOf(root + b - 12), dur: len * 0.9, gain: 0.16, lowpass: tr.bassCut }, bus);
    }
    const a = tr.arp[s];
    if (a !== null && a !== undefined) {
      const iv = chord[a % chord.length]! + 12 * Math.floor(a / chord.length);
      audio.tone(t, { type: 'triangle', freq: freqOf(root + iv + 24), dur: len * 0.8, gain: 0.05 }, bus);
    }
    if (tr.kick.includes(s)) audio.tone(t, { type: 'sine', freq: 140, to: 40, dur: 0.18, gain: 0.45 }, bus);
    if (tr.snare.includes(s)) audio.noise(t, { filter: 'bandpass', freq: 1800, q: 0.8, dur: 0.14, gain: 0.16 }, bus);
    if (tr.hat.includes(s)) audio.noise(t, { filter: 'highpass', freq: 7000, dur: 0.04, gain: 0.06 }, bus);
  }
}

export const music = new Music();
