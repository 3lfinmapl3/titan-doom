/**
 * Plays the recorded menu songs. Songs are streamed through media elements
 * (decoding whole songs would cost a phone ~80 MB each) and always blend: into
 * the next song of the mix, into their own beginning, or into silence.
 */
import { BLEND_SECONDS, type MenuSong, type Song } from '../config/music';
import { audio } from './AudioEngine';
import { Playlist, type Turn } from './playlist';

const FILE: Record<Song, string> = {
  song1: 'assets/v1/sfx/menu_song_1.mp3', song2: 'assets/v1/sfx/menu_song_2.mp3', song3: 'assets/v1/sfx/menu_song_3.mp3',
};
const TICK_MS = 200;
/** Blend when the player picks another song in Settings. */
const SWITCH_SECONDS = 1.5;

interface Deck {
  el: HTMLAudioElement;
  src: MediaElementAudioSourceNode;
  gain: GainNode;
  turn: Turn;
}

export class MenuSongs {
  private choice: MenuSong = 'mix';
  private list = new Playlist('mix');
  private readonly urls = new Map<Song, Promise<string>>();
  private deck: Deck | null = null;
  private readonly fading = new Set<Deck>();
  private timer: number | null = null;
  /** Fade-in length for the next deck to start. */
  private fadeIn = 1.2;
  /** Changes on every start/stop, so a song that finishes downloading late is dropped. */
  private run = 0;
  private starting = false;

  /** Fetches the songs for `choice` early, so the menu never waits for them. */
  preload(choice: MenuSong): void {
    if (choice === 'mix') (Object.keys(FILE) as Song[]).forEach((s) => void this.url(s).catch(() => undefined));
    else void this.url(choice).catch(() => undefined);
  }

  /** Picks the song; if the menu is playing it blends over straight away. */
  choose(choice: MenuSong): void {
    if (choice === this.choice) return;
    this.choice = choice;
    this.list = new Playlist(choice);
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
    const turn = this.list.next();
    this.starting = true;
    try {
      const url = await this.url(turn.song);
      const ctx = audio.ctx;
      if (run !== this.run || !ctx || this.timer === null) return;
      const el = new Audio(url);
      el.currentTime = turn.from;
      const src = ctx.createMediaElementSource(el);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain).connect(audio.music);
      this.deck = { el, src, gain, turn };
      ramp(ctx, gain.gain, 1, fadeIn);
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
    this.fading.add(d);
    ramp(audio.ctx, d.gain.gain, 0, seconds);
    window.setTimeout(() => {
      this.fading.delete(d);
      d.el.pause();
      d.src.disconnect();
      d.gain.disconnect();
      d.el.removeAttribute('src');
      d.el.load();
    }, seconds * 1000 + 100);
  }

  /** Songs are kept as blobs, which can seek even where the host can't serve ranges (Android). */
  private url(song: Song): Promise<string> {
    let p = this.urls.get(song);
    if (!p) {
      p = fetch(FILE[song]).then(async (r) => {
        if (!r.ok) throw new Error(`${FILE[song]}: ${r.status}`);
        return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }));
      });
      p.catch(() => this.urls.delete(song));
      this.urls.set(song, p);
    }
    return p;
  }
}

/** Equal-power fade from wherever the gain is now, so blends keep their loudness. */
function ramp(ctx: AudioContext, param: AudioParam, to: 0 | 1, seconds: number): void {
  const from = param.value;
  const curve = Float32Array.from({ length: 32 }, (_, i) => {
    const a = (i / 31) * (Math.PI / 2);
    return to === 1 ? from + (1 - from) * Math.sin(a) : from * Math.cos(a);
  });
  param.cancelScheduledValues(ctx.currentTime);
  param.setValueCurveAtTime(curve, ctx.currentTime, Math.max(0.05, seconds));
}
