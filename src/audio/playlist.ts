/** Decides which recording plays next and from where. Pure logic, no audio. */
import { RECORDINGS, type Song } from '../config/music';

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
export class Repeat implements Playlist {
  constructor(private readonly song: Song) {}

  next(): Turn {
    return whole(this.song);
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
}
