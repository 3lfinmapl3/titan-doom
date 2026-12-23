/**
 * Plays recordings from a playlist. Songs are streamed through media elements
 * (decoding whole songs would cost a phone ~80 MB each) and always blend: into
 * the next one, into their own beginning, or into silence.
 */
import { BLEND_SECONDS, RECORDINGS, type Song } from '../config/music';
import { audio } from './AudioEngine';
import type { Playlist, Turn } from './playlist';

const TICK_MS = 200;
/** Blend when something other than the end of a song calls for a change. */
const SWITCH_SECONDS = 1.5;

interface Deck {
  el: HTMLAudioElement;
  src: MediaElementAudioSourceNode;
  gain: GainNode;
  turn: Turn;
}

/** Songs are kept as blobs, which can seek even where the host can't serve ranges (Android). */
const urls = new Map<Song, Promise<string>>();
function urlOf(song: Song): Promise<string> {
  let p = urls.get(song);
  if (!p) {
    const file = `assets/v1/sfx/${RECORDINGS[song].file}`;
    p = fetch(file).then(async (r) => {
      if (!r.ok) throw new Error(`${file}: ${r.status}`);
      return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }));
    });
    p.catch(() => urls.delete(song));
    urls.set(song, p);
  }
  return p;
}

export class SongPlayer {
  private deck: Deck | null = null;
  /** What plays after the current deck, chosen early so it is downloaded in time. */
  private upcoming: Turn | null = null;
  private timer: number | null = null;
  /** Fade-in length for the next deck to start. */
  private fadeIn = 1.2;
  /** Changes on every start/stop, so a song that finishes downloading late is dropped. */
  private run = 0;
  private starting = false;

  /** `level`: loudness of this player's songs on the music bus. */
  constructor(private list: Playlist, private readonly level: number) {}

  /** The song playing now. */
  get song(): Song | null {
    return this.deck?.turn.song ?? null;
  }

  /** Picks the next song and fetches it, so starting never waits for it. */
  preload(): void {
    this.upcoming ??= this.list.next();
    void urlOf(this.upcoming.song).catch(() => undefined);
  }

  setList(list: Playlist): void {
    this.list = list;
    this.skip();
  }

  /** Forgets what was coming up; if playing, blends over to the playlist's next song now. */
  skip(): void {
    this.upcoming = null;
    if (this.timer === null) return;
    this.release(SWITCH_SECONDS);
    this.fadeIn = SWITCH_SECONDS;
    this.tick();
  }

  start(fadeIn: number): void {
    if (this.timer !== null) return;
    this.fadeIn = fadeIn;
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop(fadeOut: number): void {
    if (this.timer === null) return;
    window.clearInterval(this.timer);
    this.timer = null;
    this.release(fadeOut);
  }

  /** Keeps playback in step with the audio device: starts, blends, pauses in the background. */
  private tick(): void {
    const running = audio.ctx?.state === 'running';
    const { deck } = this;
    if (!running) {
      deck?.el.pause();
      return;
    }
    if (!deck) {
      if (!this.starting) void this.cue(this.fadeIn);
      return;
    }
    if (deck.el.currentTime >= deck.turn.to || deck.el.ended) {
      this.release(BLEND_SECONDS);
      void this.cue(BLEND_SECONDS);
    } else if (deck.el.paused) {
      void deck.el.play().catch(() => undefined);
    }
  }

  /** Starts the next stretch of the playlist. */
  private async cue(fadeIn: number): Promise<void> {
    const run = this.run;
    const turn = (this.upcoming ??= this.list.next());
    this.starting = true;
    try {
      const url = await urlOf(turn.song);
      const ctx = audio.ctx;
      if (run !== this.run || !ctx || this.timer === null) return;
      const el = new Audio(url);
      el.currentTime = turn.from;
      const src = ctx.createMediaElementSource(el);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain).connect(audio.music);
      this.deck = { el, src, gain, turn };
      this.upcoming = null;
      this.preload();
      ramp(ctx, gain.gain, this.level, fadeIn);
      await el.play();
    } catch {
      // Not playable right now (missing file, no tap yet): tick() tries again.
    } finally {
      if (run === this.run) this.starting = false;
    }
  }

  /** Fades the current deck out and frees it. */
  private release(seconds: number): void {
    this.run++;
    this.starting = false;
    const d = this.deck;
    this.deck = null;
    if (!d || !audio.ctx) return;
    ramp(audio.ctx, d.gain.gain, 0, seconds);
    window.setTimeout(() => {
      d.el.pause();
      d.src.disconnect();
      d.gain.disconnect();
      d.el.removeAttribute('src');
      d.el.load();
    }, seconds * 1000 + 100);
  }
}

/** Equal-power fade from wherever the gain is now, so blends keep their loudness. */
function ramp(ctx: AudioContext, param: AudioParam, to: number, seconds: number): void {
  const from = param.value;
  const curve = Float32Array.from({ length: 32 }, (_, i) => {
    const a = (i / 31) * (Math.PI / 2);
    return to > from ? from + (to - from) * Math.sin(a) : to + (from - to) * Math.cos(a);
  });
  param.cancelScheduledValues(ctx.currentTime);
  param.setValueCurveAtTime(curve, ctx.currentTime, Math.max(0.05, seconds));
}
