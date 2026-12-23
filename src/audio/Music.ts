/**
 * Soundtrack. The menu plays the recorded songs (MenuSongs); battle music is
 * generated: a tiny step sequencer that plays a pad, a bass line,
 * an arpeggio and drums from per-track patterns. Notes are scheduled a little
 * ahead on the audio clock, so timing stays tight even if a frame drops.
 *
 * Generated tracks: battle, endless (faster), boss (darker, heavier).
 */
import type { MenuSong } from '../config/music';
import { audio } from './AudioEngine';
import { MenuSongs } from './MenuSongs';

type SynthTrack = 'battle' | 'endless' | 'boss';
export type TrackId = 'menu' | SynthTrack;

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
  /** Arp voice: octave above A2, waveform, low-pass and level. */
  arpOctave: number;
  arpType: OscillatorType;
  arpCut: number;
  arpGain: number;
  /** Low sustained drone under each bar (0 = none). */
  drone: number;
  /** Pad brightness. */
  padCut: number;
}

const MIN = [0, 3, 7];
const MAJ = [0, 4, 7];

// Battle tracks are deliberately dark: low minor ostinatos, filtered saw pulses,
// a sub drone and heavy drums.
const TRACKS: Record<SynthTrack, Track> = {
  battle: {
    // D minor, i - VI - VII - i, a relentless low eighth-note pulse.
    bpm: 112, roots: [5, 1, 3, 5], chords: [MIN, MAJ, MAJ, MIN],
    bass: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 5],
    arp: [0, null, null, 2, null, null, 1, null, 0, null, null, 2, null, null, 1, null],
    kick: [0, 6, 8, 14], snare: [4, 12], hat: [2, 6, 10, 14], pad: 0.03, bassType: 'sawtooth', bassCut: 380,
    arpOctave: 12, arpType: 'sawtooth', arpCut: 900, arpGain: 0.035, drone: 0.06, padCut: 700,
  },
  endless: {
    bpm: 120, roots: [7, 3, 5, 2], chords: [MIN, MAJ, MAJ, MIN],
    bass: [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 10, 7, 3],
    arp: [0, null, 2, null, 1, null, 2, null, 0, null, 2, null, 1, null, 3, null],
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], pad: 0.03, bassType: 'sawtooth', bassCut: 450,
    arpOctave: 12, arpType: 'sawtooth', arpCut: 1100, arpGain: 0.03, drone: 0.05, padCut: 800,
  },
  boss: {
    // C# phrygian: the flat second makes it menacing.
    bpm: 96, roots: [4, 5, 4, 2], chords: [MIN, MAJ, MIN, MAJ],
    bass: [0, null, 0, 0, 1, null, 0, null, 0, null, 0, 0, 1, null, 13, 12],
    arp: [3, null, null, null, 2, null, null, null, 1, null, null, null, 2, null, null, null],
    kick: [0, 3, 8, 10], snare: [4, 12], hat: [6, 14], pad: 0.035, bassType: 'sawtooth', bassCut: 320,
    arpOctave: 12, arpType: 'sawtooth', arpCut: 700, arpGain: 0.04, drone: 0.08, padCut: 600,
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
  private readonly songs = new MenuSongs();

  /** Which recording plays in the menus. */
  setMenuSong(choice: MenuSong): void {
    this.songs.choose(choice);
  }

  /** Downloads the menu songs ahead of time. */
  preloadMenu(choice: MenuSong): void {
    this.songs.preload(choice);
  }

  /** Switches to `id` (with a short fade), or stops with null. `menuFadeIn`: seconds for the menu song to swell in. */
  play(id: TrackId | null, menuFadeIn = 1.5): void {
    if (id === this.track) return;
    this.track = id;
    this.fadeOutBus();
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (id === 'menu') {
      this.songs.start(menuFadeIn);
      return;
    }
    this.songs.stop(0.9);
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
    if (!ctx || !this.track || this.track === 'menu' || !this.bus) return;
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

    if (s === 0 && tr.drone > 0) {
      // Sub drone: the bar's root two octaves down, slow swell.
      audio.tone(t, { type: 'sine', freq: freqOf(root - 24), dur: len * 16, gain: tr.drone, attack: len * 6 }, bus);
      audio.tone(t, { type: 'sawtooth', freq: freqOf(root - 12), dur: len * 16, gain: tr.drone * 0.3, attack: len * 6, lowpass: 200 }, bus);
    }
    if (s === 0) {
      // Pad: the bar's chord, two detuned saws per note, slow attack.
      for (const iv of chord) {
        for (const det of [-7, 7]) {
          audio.tone(t, { type: 'sawtooth', freq: freqOf(root + iv + 12), dur: len * 16, gain: tr.pad, attack: len * 4, detune: det, lowpass: tr.padCut }, bus);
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
      audio.tone(t, { type: tr.arpType, freq: freqOf(root + iv + tr.arpOctave), dur: len * 1.6, gain: tr.arpGain, lowpass: tr.arpCut }, bus);
    }
    if (tr.kick.includes(s)) audio.tone(t, { type: 'sine', freq: 110, to: 32, dur: 0.32, gain: 0.55 }, bus);
    // Snare: a low, gated noise hit with a body tone, more war drum than pop.
    if (tr.snare.includes(s)) {
      audio.noise(t, { filter: 'bandpass', freq: 900, q: 0.7, dur: 0.22, gain: 0.18 }, bus);
      audio.tone(t, { type: 'triangle', freq: 180, to: 120, dur: 0.12, gain: 0.12 }, bus);
    }
    if (tr.hat.includes(s)) audio.noise(t, { filter: 'highpass', freq: 8000, dur: 0.03, gain: 0.025 }, bus);
  }
}

export const music = new Music();
