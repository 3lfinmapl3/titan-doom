/**
 * The calm, uneasy bed under the story's quiet scenes: two low voices beating
 * slowly against each other, a breath of filtered noise, and now and then a
 * distant, lonely note. Synthesised, so it adds nothing to the download.
 */
import { audio } from './AudioEngine';

const LEVEL = 0.55;
/** A minor, thinned out. */
const NOTES = [220, 261.6, 329.6, 440, 493.9] as const;
const NOTE_GAP = [2.6, 5.2] as const;

export class Drone {
  private out: GainNode | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  private timer: number | null = null;
  private wanted = false;

  constructor() {
    // Asked for before the first tap: begin as soon as sound is allowed.
    audio.onUnlock(() => {
      if (this.wanted) this.begin(2);
    });
  }

  start(fadeIn = 3): void {
    if (this.wanted) return;
    this.wanted = true;
    this.begin(fadeIn);
  }

  stop(fadeOut = 1.5): void {
    this.wanted = false;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    const { out, sources } = this;
    this.out = null;
    this.sources = [];
    if (!out || !audio.ctx) return;
    const t = audio.ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setTargetAtTime(0, t, fadeOut / 4);
    sources.forEach((s) => s.stop(t + fadeOut + 0.2));
  }

  private begin(fadeIn: number): void {
    const ctx = audio.ctx;
    if (!ctx || this.out) return;
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(LEVEL, t + fadeIn);
    out.connect(audio.music);
    this.out = out;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.connect(out);
    for (const [freq, type, gain] of [[55, 'sawtooth', 0.16], [55.35, 'sawtooth', 0.16], [82.5, 'triangle', 0.14], [110.2, 'sine', 0.1]] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g).connect(filter);
      osc.start(t);
      this.sources.push(osc);
    }
    // The filter opens and closes like slow breathing.
    const breath = ctx.createOscillator();
    breath.frequency.value = 0.07;
    const depth = ctx.createGain();
    depth.gain.value = 170;
    breath.connect(depth).connect(filter.frequency);
    breath.start(t);
    this.sources.push(breath);
    this.nextNote();
  }

  private nextNote(): void {
    const [lo, hi] = NOTE_GAP;
    this.timer = window.setTimeout(() => {
      if (!this.out) return;
      if (audio.running) {
        const freq = NOTES[Math.floor(Math.random() * NOTES.length)]!;
        audio.tone(audio.now, { type: 'sine', freq, dur: 3.8, gain: 0.09, attack: 0.5 }, this.out);
        audio.tone(audio.now, { type: 'sine', freq: freq * 2.005, dur: 2.6, gain: 0.03, attack: 0.7, at: 0.35 }, this.out);
      }
      this.nextNote();
    }, (lo + Math.random() * (hi - lo)) * 1000);
  }
}

/** One shared bed, so it carries from the cutscene into the mission. */
export const drone = new Drone();
