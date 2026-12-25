/**
 * The orchestra: turns NoteEvents into sound with plain Web Audio nodes. Works
 * on any audio context, so a song can also be rendered faster than real time to
 * measure it.
 *
 * One Synth holds what all songs share (the room reverb, noise). `channel()`
 * opens one song's worth of mixing: its own volume, echo and "duck" (sustained
 * sounds dip a little under the kick drum, which keeps battle music clear).
 */
import { Rng } from '../../core/rng';
import type { Inst, NoteEvent } from './arrange';
import { hertz } from './theory';

const REVERB_SECONDS = 2.6;
/** Bright, short sounds repeat into the distance. */
const ECHO: ReadonlySet<Inst> = new Set<Inst>(['pluck', 'bell', 'lead', 'piano']);
const DUCKED: ReadonlySet<Inst> = new Set<Inst>(['pad', 'choir', 'strings', 'sub', 'bass']);

/** Share of each instrument sent to the reverb. */
const ROOM: Readonly<Record<Inst, number>> = {
  pad: 0.35, choir: 0.6, strings: 0.4, bass: 0.02, sub: 0, pluck: 0.25, bell: 0.7, piano: 0.45, lead: 0.28, brass: 0.35,
  kick: 0.03, snare: 0.18, hat: 0.05, tom: 0.3, tick: 0.2, crash: 0.3, impact: 0.5, riser: 0.35,
};
/** Relative loudness; set by measuring the rendered mix, see docs/modules/AUDIO.md. */
const MIX: Readonly<Record<Inst, number>> = {
  pad: 0.055, choir: 0.17, strings: 0.1, bass: 0.2, sub: 0.11, pluck: 0.19, bell: 0.13, piano: 0.26, lead: 0.12, brass: 0.12,
  kick: 0.6, snare: 0.75, hat: 0.4, tom: 0.4, tick: 0.45, crash: 0.42, impact: 0.6, riser: 0.4,
};

export interface Channel {
  /** Volume of the song, dry and in the reverb. */
  readonly level: AudioParam[];
  readonly dry: GainNode;
  readonly wet: GainNode;
  readonly duck: GainNode;
  readonly echo: DelayNode;
  close(): void;
}

export class Synth {
  private readonly room: ConvolverNode;
  private readonly noise: AudioBuffer;
  private readonly keys: PeriodicWave;
  private readonly rng = new Rng(11);

  private readonly out: AudioNode;

  constructor(private readonly ctx: BaseAudioContext, to: AudioNode) {
    // Holds the whole band together: quiet parts up a little, drum peaks down.
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -20;
    glue.ratio.value = 3;
    glue.attack.value = 0.008;
    glue.release.value = 0.18;
    glue.connect(to);
    this.out = glue;
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = this.rng.next() * 2 - 1;
    this.room = ctx.createConvolver();
    this.room.buffer = this.hall();
    this.room.connect(this.out);
    this.keys = ctx.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.42, 0.2, 0.12, 0.05, 0.03]));
  }

  channel(level: number, bpm: number): Channel {
    const { ctx } = this;
    const gain = (v: number, to: AudioNode): GainNode => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    const dry = gain(level, this.out);
    const wet = gain(level, this.room);
    const duck = gain(1, dry);
    // Dotted-eighth echo, darker with every repeat.
    const echo = ctx.createDelay(2);
    echo.delayTime.value = Math.min(1.9, (60 / bpm) * 0.75);
    const dark = ctx.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 2200;
    echo.connect(dark);
    dark.connect(gain(0.36, echo));
    dark.connect(gain(0.32, dry));
    dark.connect(gain(0.2, wet));
    return { level: [dry.gain, wet.gain], dry, wet, duck, echo, close: () => [dry, wet, echo].forEach((x) => x.disconnect()) };
  }

  /** Plays one event at time `t` (seconds); `spb` is seconds per beat. */
  play(ch: Channel, e: NoteEvent, t: number, spb: number): void {
    const len = e.beats * spb;
    const g = MIX[e.inst] * e.vel;
    // Each note panned a little, chords spread wide.
    const spread = (i: number, n: number): number => (n < 2 ? 0 : (i / (n - 1)) * 1.1 - 0.55);
    e.notes.forEach((m, i) => this.pitched(ch, e.inst, hertz(m), t, len, g, spread(i, e.notes.length)));
    if (e.notes.length === 0) this.drum(ch, e.inst, t, len, g, e.vel);
  }

  // ---------------------------------------------------------------- pitched

  private pitched(ch: Channel, inst: Inst, f: number, t: number, len: number, g: number, pan: number): void {
    const cut = (type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode => this.filter(type, freq, q);
    switch (inst) {
      case 'pad': {
        const out = this.strip(ch, inst, pan, this.adsr(t, g, 0.6, len, 1.1));
        const lp = cut('lowpass', 900);
        lp.frequency.setValueAtTime(900, t);
        lp.frequency.linearRampToValueAtTime(2600, t + len * 0.6);
        lp.frequency.linearRampToValueAtTime(1000, t + len + 1);
        lp.connect(out);
        this.saws(lp, f, [-8, 7], t, len + 1.1);
        return;
      }
      case 'choir': {
        const out = this.strip(ch, inst, pan, this.adsr(t, g, Math.min(0.35, len * 0.3), len, 0.7));
        // Two vowel peaks make a saw sing "ah".
        const ah = [cut('bandpass', 720, 4), cut('bandpass', 1180, 6)];
        const body = cut('lowpass', 380);
        const soft = this.ctx.createGain();
        soft.gain.value = 0.35;
        ah.forEach((v) => v.connect(out));
        body.connect(soft).connect(out);
        for (const o of this.saws(null, f, [-11, 9], t, len + 0.7, 5.1)) [...ah, body].forEach((v) => o.connect(v));
        return;
      }
      case 'strings': {
        const short = len < 0.4;
        const out = this.strip(ch, inst, pan, this.adsr(t, g, short ? 0.015 : 0.12, len * (short ? 0.7 : 1), short ? 0.12 : 0.35));
        const lp = cut('lowpass', Math.min(7000, f * 7 + 1200));
        lp.connect(out);
        this.saws(lp, f, [-9, 0, 8], t, len + 0.35, short ? 0 : 5.4);
        return;
      }
      case 'bass': {
        const out = this.strip(ch, inst, 0, this.adsr(t, g, 0.006, len * 0.82, 0.05));
        const lp = cut('lowpass', 300, 3);
        lp.frequency.setValueAtTime(1500, t);
        lp.frequency.exponentialRampToValueAtTime(320, t + 0.16);
        lp.connect(out);
        this.saws(lp, f, [0], t, len + 0.05);
        this.osc('square', f / 2, t, len + 0.05, this.gain(0.5, lp));
        return;
      }
      case 'sub': {
        const out = this.strip(ch, inst, 0, this.adsr(t, g, 0.05, len * 0.94, 0.12));
        this.osc('sine', f, t, len + 0.12, out);
        // A quiet octave, so it still exists on a phone speaker.
        this.osc('triangle', f * 2, t, len + 0.12, this.gain(0.3, out));
        return;
      }
      case 'pluck': {
        const out = this.strip(ch, inst, pan, this.decay(t, g, 0.42));
        const lp = cut('lowpass', 500, 2);
        lp.frequency.setValueAtTime(Math.min(6000, f * 9), t);
        lp.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.22);
        lp.connect(out);
        this.saws(lp, f, [-5, 5], t, 0.42);
        return;
      }
      case 'bell': {
        const dur = Math.max(1.8, len + 1);
        const out = this.strip(ch, inst, pan, this.decay(t, g, dur));
        // Frequency modulation: a struck, glassy partial that dies first.
        const mod = this.ctx.createOscillator();
        mod.frequency.value = f * 3.5;
        const depth = this.decay(t, f * 1.6, dur * 0.35);
        const carrier = this.osc('sine', f, t, dur, out);
        mod.connect(depth).connect(carrier.frequency);
        mod.start(t);
        mod.stop(t + dur);
        return;
      }
      case 'piano': {
        // Low strings ring longer.
        const dur = Math.min(4.5, Math.max(len + 0.5, 1.4) * Math.min(1.5, 330 / f + 0.4));
        const out = this.strip(ch, inst, pan, this.decay(t, g, dur));
        const lp = cut('lowpass', 1200, 0.5);
        lp.frequency.setValueAtTime(Math.min(7000, f * 8), t);
        lp.frequency.exponentialRampToValueAtTime(f * 1.8, t + dur * 0.6);
        lp.connect(out);
        for (const cents of [-2, 3]) {
          const o = this.ctx.createOscillator();
          o.setPeriodicWave(this.keys);
          o.frequency.value = f;
          o.detune.value = cents;
          o.connect(lp);
          o.start(t);
          o.stop(t + dur);
        }
        this.burst(this.gain(g * 0.12, ch.dry), 'bandpass', 1800, t, 0.02);
        return;
      }
      case 'lead': {
        const out = this.strip(ch, inst, 0, this.adsr(t, g, 0.02, len * 0.93, 0.12));
        const lp = cut('lowpass', 2600, 1.5);
        lp.frequency.setValueAtTime(4800, t);
        lp.frequency.exponentialRampToValueAtTime(2600, t + 0.25);
        lp.connect(out);
        this.saws(lp, f, [-9, 9], t, len + 0.12, 5.6);
        this.osc('square', f / 2, t, len + 0.12, this.gain(0.35, lp));
        return;
      }
      default: {
        // Brass: the filter opens as the player blows.
        const out = this.strip(ch, 'brass', pan, this.adsr(t, g, 0.045, len * 0.95, 0.16));
        const lp = cut('lowpass', 300, 1);
        lp.frequency.setValueAtTime(250, t);
        lp.frequency.linearRampToValueAtTime(Math.min(3400, f * 7 + 700), t + 0.09);
        lp.frequency.linearRampToValueAtTime(f * 4 + 400, t + Math.max(0.2, len));
        lp.connect(out);
        this.saws(lp, f, [-10, 0, 11], t, len + 0.16);
      }
    }
  }

  // ---------------------------------------------------------------- drums and effects

  private drum(ch: Channel, inst: Inst, t: number, len: number, g: number, vel: number): void {
    switch (inst) {
      case 'kick': {
        this.drop(this.strip(ch, inst, 0, this.decay(t, g, 0.32)), 165, 46, t, 0.32, 0.07);
        this.burst(this.gain(g * 0.25, ch.dry), 'highpass', 2500, t, 0.012);
        if (vel < 0.6) return;
        ch.duck.gain.setTargetAtTime(0.62, t, 0.008);
        ch.duck.gain.setTargetAtTime(1, t + 0.07, 0.09);
        return;
      }
      case 'snare':
        this.burst(this.strip(ch, inst, 0.05, this.gain(g)), 'bandpass', 2300, t, 0.19, 0.6);
        this.drop(this.strip(ch, inst, 0.05, this.decay(t, g * 0.6, 0.12)), 260, 170, t, 0.12, 0.03);
        return;
      case 'hat':
        this.burst(this.strip(ch, inst, 0.3, this.gain(g)), 'highpass', 7800, t, 0.05);
        return;
      case 'tick':
        this.burst(this.strip(ch, inst, -0.35, this.gain(g)), 'bandpass', 5200, t, 0.035, 5);
        return;
      case 'tom':
        this.drop(this.strip(ch, inst, -0.15, this.decay(t, g, 0.5)), 140, 62, t, 0.5, 0.12);
        this.burst(this.strip(ch, inst, -0.15, this.gain(g * 0.3)), 'lowpass', 900, t, 0.09);
        return;
      case 'crash':
        this.burst(this.strip(ch, inst, -0.25, this.gain(g)), 'highpass', 4200, t, 1.9);
        return;
      case 'impact':
        this.drop(this.strip(ch, inst, 0, this.decay(t, g, 2.6)), 95, 30, t, 2.6, 0.5);
        this.burst(this.strip(ch, inst, 0, this.gain(g * 0.45)), 'lowpass', 420, t, 1.6);
        return;
      default: {
        // Riser: noise and a tone climbing into the next downbeat, cut dead on it.
        const swell = this.ctx.createGain();
        swell.gain.setValueAtTime(0.0001, t);
        swell.gain.exponentialRampToValueAtTime(g, t + len * 0.97);
        swell.gain.linearRampToValueAtTime(0, t + len);
        const out = this.strip(ch, 'riser', 0, swell);
        const bp = this.filter('bandpass', 300, 1.4);
        bp.frequency.setValueAtTime(280, t);
        bp.frequency.exponentialRampToValueAtTime(6500, t + len);
        bp.connect(out);
        const src = this.source(t, len);
        src.connect(bp);
        const o = this.osc('sawtooth', 73, t, len, this.gain(0.16, out));
        o.frequency.setValueAtTime(73, t);
        o.frequency.exponentialRampToValueAtTime(587, t + len);
      }
    }
  }

  // ---------------------------------------------------------------- building blocks

  /** Connects an envelope to the song: panned, dry (or ducked), with its share of reverb and echo. Returns its input. */
  private strip(ch: Channel, inst: Inst, pan: number, env: GainNode): GainNode {
    let node: AudioNode = env;
    if (pan !== 0) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      node = env.connect(p);
    }
    node.connect(DUCKED.has(inst) ? ch.duck : ch.dry);
    if (ROOM[inst] > 0) node.connect(this.gain(ROOM[inst], ch.wet));
    if (ECHO.has(inst)) node.connect(this.gain(inst === 'pluck' ? 0.7 : 0.45, ch.echo));
    return env;
  }

  private gain(v: number, to?: AudioNode): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  }

  /** Held notes: up, hold, down. */
  private adsr(t: number, peak: number, attack: number, len: number, release: number): GainNode {
    const g = this.gain(0);
    const a = Math.min(attack, len * 0.8);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, len));
    g.gain.linearRampToValueAtTime(0, t + Math.max(a, len) + release);
    return g;
  }

  /** Struck notes: loud at once, then dying away. */
  private decay(t: number, peak: number, dur: number): GainNode {
    const g = this.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.003);
    g.gain.exponentialRampToValueAtTime(Math.max(1e-5, peak * 0.001), t + dur);
    return g;
  }

  private filter(type: BiquadFilterType, freq: number, q: number): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  private osc(type: OscillatorType, freq: number, t: number, dur: number, to: AudioNode | null): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    if (to) o.connect(to);
    o.start(t);
    o.stop(t + dur + 0.02);
    return o;
  }

  /** Slightly detuned saws: the thickness of several players. `vibrato` in Hz fades in on long notes. */
  private saws(to: AudioNode | null, freq: number, cents: readonly number[], t: number, dur: number, vibrato = 0): OscillatorNode[] {
    const all = cents.map((c) => {
      const o = this.osc('sawtooth', freq, t, dur, to);
      o.detune.value = c;
      return o;
    });
    if (vibrato > 0 && dur > 0.6) {
      const depth = this.gain(0);
      depth.gain.setValueAtTime(0, t + 0.25);
      depth.gain.linearRampToValueAtTime(9, t + 0.8);
      this.osc('sine', vibrato, t, dur, depth);
      all.forEach((o) => depth.connect(o.detune));
    }
    return all;
  }

  /** A pitch falling fast: the body of a drum. */
  private drop(to: AudioNode, from: number, down: number, t: number, dur: number, fall: number): void {
    const o = this.osc('sine', from, t, dur, to);
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(down, t + fall);
  }

  private burst(to: AudioNode, type: BiquadFilterType, freq: number, t: number, dur: number, q = 0.7): void {
    const env = this.decay(t, 1, dur);
    const f = this.filter(type, freq, q);
    this.source(t, dur).connect(f).connect(env).connect(to);
  }

  private source(t: number, dur: number): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.start(t, this.rng.next() * 1.5);
    src.stop(t + dur + 0.02);
    return src;
  }

  /** The sound of a large, dark space: noise dying away, a little different in each ear. */
  private hall(): AudioBuffer {
    const { sampleRate } = this.ctx;
    const n = Math.floor(REVERB_SECONDS * sampleRate);
    const buffer = this.ctx.createBuffer(2, n, sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buffer.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        // Highs die first, as they do in a real room.
        low += (this.rng.next() * 2 - 1 - low) * (0.75 - 0.62 * k);
        d[i] = low * (1 - k) ** 3.2 * Math.min(1, i / (sampleRate * 0.012));
      }
    }
    return buffer;
  }
}
