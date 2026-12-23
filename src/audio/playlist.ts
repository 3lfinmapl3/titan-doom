/** Decides which recording plays next and from where. Pure logic, no audio. */
import { MIX_TURN_SECONDS, RECORDINGS, SONGS, type MenuSong, type Song } from '../config/music';

export interface Turn {
  song: Song;
  /** Seconds into the file. */
  from: number;
  to: number;
}

export interface Playlist {
  next(): Turn;
}

const whole = (song: Song): Turn => ({ song, from: RECORDINGS[song].from, to: RECORDINGS[song].to });

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** One song on repeat. */
class Repeat implements Playlist {
  constructor(private readonly song: Song) {}

  next(): Turn {
    return whole(this.song);
  }
}

/** Stretches of every song in a random order, each picking up where it was left. */
class Mix implements Playlist {
  private readonly order: Song[];
  private readonly left = new Map<Song, number>();
  private at = 0;

  constructor(songs: readonly Song[], random: () => number) {
    this.order = shuffled(songs, random);
  }

  next(): Turn {
    const song = this.order[this.at++ % this.order.length]!;
    const start = RECORDINGS[song].from;
    const end = RECORDINGS[song].to;
    const from = this.left.get(song) ?? start;
    // Never leave a scrap too short to be worth a turn.
    const to = end - (from + MIX_TURN_SECONDS) < MIX_TURN_SECONDS / 2 ? end : from + MIX_TURN_SECONDS;
    this.left.set(song, to >= end ? start : to);
    return { song, from, to };
  }
}

/** Whole songs in turn, starting with a random one. */
export class Rotation implements Playlist {
  private readonly order: Song[];
  private at = 0;

  constructor(songs: readonly Song[], random: () => number = Math.random) {
    this.order = shuffled(songs, random);
  }

  next(): Turn {
    return whole(this.order[this.at++ % this.order.length]!);
  }

  /** Makes `song` the next one; the rotation carries on after it. */
  cue(song: Song): void {
    this.at = this.order.indexOf(song);
  }
}

export const menuPlaylist = (choice: MenuSong, random: () => number = Math.random): Playlist =>
  choice === 'mix' ? new Mix(SONGS, random) : new Repeat(choice);
