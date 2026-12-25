/**
 * Plays songs from the songbook live: a clock looks a little ahead and hands
 * each note to the Synth just before it is due. Changing song cross-fades, or
 * cuts on the spot where a scene needs it.
 */
import { audio } from '../AudioEngine';
import { barEvents, nextBar, BEATS, type NoteEvent, type Song } from './arrange';
import { SONGBOOK, SONG_LEVEL, type SongId } from './songs';
import { Synth, type Channel } from './Synth';

/** Seconds of notes kept ready; covers the hitch of a scene loading. */
const LOOK_AHEAD = 0.7;
const TICK_MS = 120;

interface Playing {
  id: SongId;
  song: Song;
  channel: Channel;
  section: number;
  bar: number;
  /** When the next unscheduled bar starts. */
  barAt: number;
  queue: { at: number; event: NoteEvent }[];
}

export class ScorePlayer {
  private synth: Synth | null = null;
  private playing: Playing | null = null;
  private wanted: { id: SongId; fadeIn: number } | null = null;
  private timer: number | null = null;

  constructor() {
    // Asked for before the first tap: begin as soon as sound is allowed.
    audio.onUnlock(() => {
      if (this.wanted) this.begin(this.wanted.id, this.wanted.fadeIn);
    });
  }

  get current(): SongId | null {
    return this.wanted?.id ?? null;
  }

  play(id: SongId, fadeIn = 0.05, fadeOut = 0.9): void {
    if (this.wanted?.id === id) return;
    this.stop(fadeOut);
    this.wanted = { id, fadeIn };
    this.begin(id, fadeIn);
  }

  stop(fadeOut = 0.9): void {
    this.wanted = null;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    const p = this.playing;
    this.playing = null;
    if (!p) return;
    const t = audio.now;
    for (const level of p.channel.level) {
      level.cancelScheduledValues(t);
      level.setTargetAtTime(0, t, fadeOut / 4);
    }
    window.setTimeout(() => p.channel.close(), fadeOut * 1000 + 300);
  }

  private begin(id: SongId, fadeIn: number): void {
    const { ctx } = audio;
    if (!ctx) return;
    this.synth ??= new Synth(ctx, audio.music);
    const song: Song = SONGBOOK[id];
    const channel = this.synth.channel(0, song.bpm);
    const t = ctx.currentTime + 0.06;
    for (const level of channel.level) {
      level.setValueAtTime(0, t);
      level.linearRampToValueAtTime(SONG_LEVEL[id], t + fadeIn);
    }
    this.playing = { id, song, channel, section: 0, bar: 0, barAt: t, queue: [] };
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  private tick(): void {
    const p = this.playing;
    if (!p || !this.synth || !audio.running) return;
    const spb = 60 / p.song.bpm;
    const now = audio.now;
    // The page was held up for longer than we looked ahead: carry on from here instead of rushing.
    const due = p.queue[0]?.at ?? p.barAt;
    if (due < now) {
      const late = now + 0.03 - due;
      p.barAt += late;
      p.queue.forEach((q) => (q.at += late));
    }
    const until = now + LOOK_AHEAD;
    while (p.barAt < until) {
      for (const event of barEvents(p.song.sections[p.section]!, p.bar)) p.queue.push({ at: p.barAt + event.beat * spb, event });
      p.barAt += BEATS * spb;
      const next = nextBar(p.song, p.section, p.bar);
      p.section = next.section;
      p.bar = next.bar;
    }
    p.queue.sort((a, b) => a.at - b.at);
    while (p.queue.length > 0 && p.queue[0]!.at < until) {
      const { at, event } = p.queue.shift()!;
      this.synth.play(p.channel, event, at, spb);
    }
  }
}
