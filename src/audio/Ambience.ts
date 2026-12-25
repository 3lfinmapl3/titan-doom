/**
 * The sound of space: a low hum in the hull and slow, far-off air. It lies
 * under a whole story mission, and comes forward when the music stops.
 */
import { audio } from './AudioEngine';

/** Loudness under music, and alone. */
const UNDER = 0.35;
const ALONE = 1;
/** Seconds to change between them, and to fade in or out. */
const EASE = 1.8;
const NOISE_SECONDS = 5;

export class Ambience {
  private out: GainNode | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  private level = -1;

  /** Every frame: `alone` when no music plays, `paused` for silence. Starts itself as soon as sound is allowed. */
  update(alone: boolean, paused: boolean): void {
    if (!this.out) {
      if (!audio.ctx) return;
      this.out = this.build(audio.ctx);
    }
    const level = paused ? 0 : alone ? ALONE : UNDER;
    if (level === this.level) return;
    this.level = level;
    this.out.gain.setTargetAtTime(level, audio.now, (paused ? 0.3 : EASE) / 3);
  }

  destroy(): void {
    const { out, sources } = this;
    this.out = null;
    this.sources = [];
    if (!out) return;
    out.gain.setTargetAtTime(0, audio.now, 0.3);
    sources.forEach((s) => s.stop(audio.now + 1.5));
    window.setTimeout(() => out.disconnect(), 1700);
  }

  private build(ctx: AudioContext): GainNode {
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(audio.sfx);
    // Two hums a hair apart, so they beat slowly against each other.
    for (const [freq, gain] of [[49, 0.055], [49.4, 0.055], [98.3, 0.012]] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g).connect(out);
      this.sources.push(osc);
    }
    const buffer = ctx.createBuffer(1, ctx.sampleRate * NOISE_SECONDS, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // Air: a deep rumble, and a thin breath that comes and goes.
    for (const [type, freq, gain, sway, rate] of [['lowpass', 130, 0.1, 0.035, 0.07], ['bandpass', 720, 0.012, 0.008, 0.11]] as const) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const depth = ctx.createGain();
      depth.gain.value = sway;
      lfo.connect(depth).connect(g.gain);
      src.connect(filter).connect(g).connect(out);
      this.sources.push(src, lfo);
    }
    this.sources.forEach((s) => s.start());
    return out;
  }
}
