/**
 * Recorded sound effects (prepared by tools/process-sfx.mjs). Clips are loaded
 * and decoded once under the studio logo and then played like any other voice.
 *
 * Long clips are marked `stage`: they belong to the screen they started on, and
 * `fadeStage()` (called on every scene change) stops them leaking into the next.
 */
import { audio } from './AudioEngine';

interface Clip {
  file: string;
  /** Loudness correction between recordings. */
  gain: number;
  /** Shortest time between two plays, seconds. */
  gap?: number;
  stage?: boolean;
}

const CLIPS = {
  titleReveal: { file: 'title_reveal.wav', gain: 0.9, stage: true },
  victory: { file: 'sting_victory.mp3', gain: 0.75, gap: 2, stage: true },
  critical: { file: 'critical.wav', gain: 0.6, gap: 2, stage: true },
  superBoss: { file: 'super_boss.wav', gain: 0.8, gap: 5, stage: true },
  bossSignal: { file: 'boss_signal.wav', gain: 0.75, gap: 3, stage: true },
  waveIncoming: { file: 'wave_incoming.mp3', gain: 3, gap: 1, stage: true },
  shipUpgrade: { file: 'ship_upgrade.wav', gain: 0.75, gap: 0.3, stage: true },
  shipZoom: { file: 'ship_zoom.wav', gain: 0.6, gap: 0.2 },
  shipSurf: { file: 'ship_surf.wav', gain: 0.6, gap: 0.06 },
  buyPowerUp: { file: 'buy_powerup.wav', gain: 0.7, gap: 0.08 },
  error: { file: 'error.wav', gain: 0.7, gap: 0.25 },
  launch: { file: 'launch.wav', gain: 0.8, gap: 0.2 },
  techPickup: { file: 'tech_pickup.wav', gain: 0.55, gap: 0.08 },
  powerUp: { file: 'power_up.wav', gain: 0.6, gap: 0.15 },
  doorOpen1: { file: 'door_open_1.mp3', gain: 0.6 },
  doorOpen2: { file: 'door_open_2.mp3', gain: 1.1 },
  doorClose1: { file: 'door_close_1.mp3', gain: 0.9 },
  doorClose2: { file: 'door_close_2.wav', gain: 0.75 },
  whoosh1: { file: 'whoosh_1.wav', gain: 1, gap: 0.3 },
  whoosh2: { file: 'whoosh_2.wav', gain: 1, gap: 0.3 },
} satisfies Record<string, Clip>;

export type SampleName = keyof typeof CLIPS;

export interface PlayOptions {
  /** Extra loudness factor. */
  k?: number;
  /** Seconds into the clip to start from. */
  from?: number;
  /** Seconds to play before fading out (default: the whole clip). */
  dur?: number;
  fadeOut?: number;
  rate?: number;
}

interface Playing {
  src: AudioBufferSourceNode;
  gain: GainNode;
  stage: boolean;
}

export class Samples {
  private readonly buffers = new Map<SampleName, AudioBuffer>();
  private readonly playing = new Map<SampleName, Playing>();
  private loading: Promise<void> | null = null;

  /** Loads every clip. A clip that fails is skipped; callers fall back to a synth sound. */
  load(): Promise<void> {
    this.loading ??= Promise.all((Object.entries(CLIPS) as [SampleName, Clip][]).map(async ([name, clip]) => {
      try {
        const r = await fetch(`assets/v1/sfx/${clip.file}`);
        if (!r.ok || !audio.ctx) return;
        this.buffers.set(name, await audio.ctx.decodeAudioData(await r.arrayBuffer()));
      } catch {
        /* not available: the synth stands in */
      }
    })).then(() => undefined);
    return this.loading;
  }

  has(name: SampleName): boolean {
    return this.buffers.has(name);
  }

  play(name: SampleName, o: PlayOptions = {}): void {
    const clip: Clip = CLIPS[name];
    const buffer = this.buffers.get(name);
    const ctx = audio.ctx;
    if (!buffer || !ctx) return;
    const rate = o.rate ?? 1;
    const from = Math.min(o.from ?? 0, buffer.duration - 0.05);
    const dur = Math.min(o.dur ?? Infinity, (buffer.duration - from) / rate);
    const t = audio.voice(name, clip.gap ?? 0.1, dur, clip.stage);
    if (t === null) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const gain = ctx.createGain();
    const level = clip.gain * (o.k ?? 1);
    gain.gain.setValueAtTime(from > 0 ? 0 : level, t);
    if (from > 0) gain.gain.linearRampToValueAtTime(level, t + 0.03);
    if (o.dur !== undefined) {
      gain.gain.setValueAtTime(level, t + Math.max(0.03, dur - (o.fadeOut ?? 0.3)));
      gain.gain.linearRampToValueAtTime(0, t + dur);
    }
    src.connect(gain).connect(audio.sfx);
    src.start(t, from);
    src.stop(t + dur + 0.02);
    const p: Playing = { src, gain, stage: clip.stage ?? false };
    this.playing.set(name, p);
    src.onended = () => {
      gain.disconnect();
      if (this.playing.get(name) === p) this.playing.delete(name);
    };
  }

  stop(name: SampleName, fade = 0.3): void {
    const p = this.playing.get(name);
    if (!p || !audio.ctx) return;
    this.playing.delete(name);
    const t = audio.ctx.currentTime;
    const now = p.gain.gain.value;
    p.gain.gain.cancelScheduledValues(t);
    p.gain.gain.setValueAtTime(now, t);
    p.gain.gain.linearRampToValueAtTime(0, t + fade);
    p.src.stop(t + fade + 0.02);
  }

  /** Fades out every clip tied to the current screen. */
  fadeStage(fade = 0.45): void {
    for (const [name, p] of [...this.playing]) if (p.stage) this.stop(name, fade);
  }
}

export const samples = new Samples();
