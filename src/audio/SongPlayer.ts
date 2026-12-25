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
const urls = new Map<string, Promise<string>>();
function urlOf(song: Song): Promise<string> {
  const file = `assets/${RECORDINGS[song].file}`;
  let p = urls.get(file);
  if (!p) {
    p = fetch(file).then(async (r) => {
      if (!r.ok) throw new Error(`${file}: ${r.status}`);
      return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }));
    });
    p.catch(() => urls.delete(file));
    urls.set(file, p);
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
  /** A song loaded and wound to its start, for cues that can't wait. */
  private ready: { song: Song; el: HTMLAudioElement } | null = null;
  private wanted: Song | null = null;

  /** `level`: loudness of this player's songs on the music bus. */
  constructor(private list: Playlist, public level: number) {}

  /** The song playing now. */
  get song(): Song | null {
    return this.deck?.turn.song ?? null;
  }

  get playing(): boolean {
    return this.timer !== null;
  }

  /** Picks the next song and fetches it, so starting never waits for it. */
  preload(): void {
    this.upcoming ??= this.list.next();
    void urlOf(this.upcoming.song).catch(() => undefined);
  }

  /** Loads `song` and winds it to its start, so that it plays the moment it is called for. */
  prepare(song: Song): void {
    if (this.ready?.song === song) return;
    this.ready = null;
    this.wanted = song;
    void urlOf(song).then((url) => {
      if (this.wanted === song) this.ready = { song, el: open(url, RECORDINGS[song].from) };
    }).catch(() => undefined);
  }

  /** Changes what is played. If playing, goes over to the new list now. */
  setList(list: Playlist, fadeOut = SWITCH_SECONDS, fadeIn = SWITCH_SECONDS): void {
    this.list = list;
    this.upcoming = null;
    if (this.timer === null) return;
    this.release(fadeOut);
    this.fadeIn = fadeIn;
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
    const ready = this.take(turn);
    this.starting = true;
    try {
      const url = await urlOf(turn.song);
      const ctx = audio.ctx;
      if (run !== this.run || !ctx || this.timer === null) return;
      const el = ready ?? open(url, turn.from);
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

  /** The prepared element, if it is the one wanted. An element can only be used once. */
  private take(turn: Turn): HTMLAudioElement | null {
    const { ready } = this;
    if (ready?.song !== turn.song || turn.from !== RECORDINGS[turn.song].from) return null;
    this.ready = null;
    return ready.el;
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

function open(url: string, from: number): HTMLAudioElement {
  const el = new Audio();
  el.preload = 'auto';
  el.src = url;
  el.currentTime = from;
  return el;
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
