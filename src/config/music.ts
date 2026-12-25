/** The two soundtracks, every recording, where it should start and hand over, and the menu's song choices. */

/** The recordings below (the game's own music), or the synthesized score (src/audio/score). */
export type Soundtrack = 'recordings' | 'score';
export const SOUNDTRACKS: readonly Soundtrack[] = ['recordings', 'score'];

interface Recording {
  file: string;
  /** Seconds into the file to start from (battle tracks skip their quiet openings). */
  from: number;
  /** Where the recording's own fade-out begins; the next one is blended in here. */
  to: number;
}

export const RECORDINGS = {
  song1: { file: 'menu_song_1.mp3', from: 0, to: 51 },
  song2: { file: 'menu_song_2.mp3', from: 0, to: 137 },
  song3: { file: 'menu_song_3.mp3', from: 0, to: 145 },
  song4: { file: 'menu_song_4.mp3', from: 0, to: 175 },
  song5: { file: 'menu_song_5.mp3', from: 0, to: 153 },
  evilVsGood: { file: 'battle_evil_vs_good.mp3', from: 18, to: 150 },
  titanHullBreak: { file: 'battle_titan_hull_break.mp3', from: 12, to: 160 },
} as const satisfies Record<string, Recording>;

export type Song = keyof typeof RECORDINGS;

export const SONGS = ['song1', 'song2', 'song3', 'song4', 'song5'] as const satisfies readonly Song[];
export type MenuSong = (typeof SONGS)[number] | 'mix';
export const MENU_SONGS: readonly MenuSong[] = [...SONGS, 'mix'];
export const MENU_SONG_LABEL: Record<MenuSong, string> = {
  song1: 'SONG 1', song2: 'SONG 2', song3: 'SONG 3', song4: 'SONG 4', song5: 'SONG 5', mix: 'RANDOM MIX',
};

export const BATTLE_SONGS = ['evilVsGood', 'titanHullBreak'] as const satisfies readonly Song[];
/** Takes over when a boss arrives. */
export const BOSS_SONG: Song = 'titanHullBreak';

/** Length of the blend between songs (and of a song into its own beginning). */
export const BLEND_SECONDS = 5;
/** In the mix, each song plays this long before handing over; it carries on from there next time round. */
export const MIX_TURN_SECONDS = 45;

/**
 * Loudness of each part of the game. All recordings are mastered alike (about
 * -14 dB), so one number per part is enough. Battle music runs hotter because
 * it has a whole fight to be heard over.
 */
export const MENU_LEVEL = 0.6;
export const BATTLE_LEVEL = 0.65;
