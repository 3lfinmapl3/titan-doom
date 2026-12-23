/** Decides which menu song plays next and from where. Pure logic, no audio. */
import { MIX_TURN_SECONDS, SONG_END, SONGS, type MenuSong, type Song } from '../config/music';

export interface Turn {
  song: Song;
  /** Seconds into the file. */
  from: number;
  to: number;
}

export class Playlist {
  /** Where each song was left, so the mix works through all of every song. */
  private readonly left: Record<Song, number> = { song1: 0, song2: 0, song3: 0 };
  private current: Song | null = null;

  constructor(readonly choice: MenuSong) {}

  /** The next stretch to play. A single song starts over; the mix moves on to the next song. */
  next(): Turn {
    if (this.choice !== 'mix') return { song: this.choice, from: 0, to: SONG_END[this.choice] };
    const song = SONGS[(this.current ? SONGS.indexOf(this.current) + 1 : 0) % SONGS.length]!;
    this.current = song;
    const from = this.left[song];
    const end = SONG_END[song];
    // Never leave a scrap too short to be worth a turn.
    const to = end - (from + MIX_TURN_SECONDS) < MIX_TURN_SECONDS / 2 ? end : from + MIX_TURN_SECONDS;
    this.left[song] = to >= end ? 0 : to;
    return { song, from, to };
  }
}
