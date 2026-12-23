/**
 * The audio device: volumes, voice budget and a small synthesiser (oscillators
 * and noise). Recorded clips and songs play through the same buses; see
 * Samples.ts, SongPlayer.ts and docs/modules/AUDIO.md.
 *
 * - Browsers only allow audio after a user gesture: `unlock()` is called on
 *   the first tap.
 * - Two buses (effects and music) with their own volume. Effects have their
 *   own compressor: however wild a fight gets, its noise stays within a set
 *   distance of the music and can't push the music down. A limiter on the
 *   master only catches the peaks of both together.
 * - `voice()` budgets: at most MAX_VOICES sounds at once, and each named
 *   sound has a minimum gap so rapid-fire weapons don't stack into noise.
 */

const MAX_VOICES = 28;

export interface ToneSpec {
  type: OscillatorType;
  freq: number;
  /** Frequency at the end (exponential glide). */
  to?: number;
  dur: number;
  gain: number;
  attack?: number;
  /** Start offset in seconds. */
  at?: number;
  detune?: number;
  /** Optional low-pass cutoff. */
  lowpass?: number;
}

export interface NoiseSpec {
  dur: number;
  gain: number;
  filter: BiquadFilterType;
  freq: number;
  to?: number;
  q?: number;
  attack?: number;
  at?: number;
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  private noiseBuffer!: AudioBuffer;
  private active = 0;
  private readonly lastPlayed = new Map<string, number>();
  private sfxLevel = 0.8;
  private musicLevel = 0.6;
  private readonly unlockListeners: (() => void)[] = [];

  /** Creates the audio graph. Call from a user gesture. Safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 6;
    // The compressor adds its own make-up gain. This is the one number that sets effects against music.
    const trim = ctx.createGain();
    trim.gain.value = 1.25;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -4;
    limiter.knee.value = 2;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(limiter).connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.music = ctx.createGain();
    this.sfx.connect(comp).connect(trim).connect(this.master);
    this.music.connect(this.master);
    this.applyVolumes();

    // One second of white noise, reused by every noise sound.
    this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.unlockListeners.forEach((fn) => fn());
  }

  /** False until the browser has seen the first tap. */
  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  onUnlock(fn: () => void): void {
    if (this.ctx) fn();
    else this.unlockListeners.push(fn);
  }

  /**
   * Volumes 0..10 from settings; perceived loudness is roughly quadratic. The
   * music curve is flatter, so its middle settings still carry over a battle.
   */
  setVolumes(sfx: number, music: number): void {
    this.sfxLevel = (sfx / 10) ** 2;
    this.musicLevel = (music / 10) ** 1.3;
    this.applyVolumes();
  }

  suspend(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  /**
   * Reserves a voice for sound `name`. Returns the start time, or null if the
   * sound played too recently or too many sounds are playing (`vital` sounds
   * ignore that second limit).
   */
  voice(name: string, minGap: number, dur: number, vital = false): number | null {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.sfxLevel <= 0) return null;
    const t = ctx.currentTime;
    if (t - (this.lastPlayed.get(name) ?? -1) < minGap || (!vital && this.active >= MAX_VOICES)) return null;
    this.lastPlayed.set(name, t);
    this.active++;
    window.setTimeout(() => this.active--, (dur + 0.05) * 1000);
    return t;
  }

  tone(t: number, s: ToneSpec, out: AudioNode = this.sfx): void {
    const ctx = this.ctx!;
    const start = t + (s.at ?? 0);
    const osc = ctx.createOscillator();
    osc.type = s.type;
    osc.frequency.setValueAtTime(s.freq, start);
    if (s.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, s.to), start + s.dur);
    if (s.detune) osc.detune.value = s.detune;
    const g = this.envelope(start, s.gain, s.attack ?? 0.005, s.dur);
    let node: AudioNode = osc;
    if (s.lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = s.lowpass;
      node = node.connect(f);
    }
    node.connect(g).connect(out);
    osc.start(start);
    osc.stop(start + s.dur + 0.02);
  }

  noise(t: number, s: NoiseSpec, out: AudioNode = this.sfx): void {
    const ctx = this.ctx!;
    const start = t + (s.at ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = s.filter;
    f.frequency.setValueAtTime(s.freq, start);
    if (s.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, s.to), start + s.dur);
    f.Q.value = s.q ?? 1;
    const g = this.envelope(start, s.gain, s.attack ?? 0.003, s.dur);
    src.connect(f).connect(g).connect(out);
    src.start(start, Math.random() * 0.5);
    src.stop(start + s.dur + 0.02);
  }

  /** Attack to `peak`, then an exponential fade over `dur`. */
  private envelope(start: number, peak: number, attack: number, dur: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    return g;
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(this.sfxLevel, t, 0.05);
    this.music.gain.setTargetAtTime(this.musicLevel, t, 0.05);
  }
}

/** The one engine for the whole game (audio is a single shared device). */
export const audio = new AudioEngine();
