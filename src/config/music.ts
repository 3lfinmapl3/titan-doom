/** Menu soundtrack choices and where each recording should hand over to the next. */
export const SONGS = ['song1', 'song2', 'song3'] as const;
export type Song = (typeof SONGS)[number];
export type MenuSong = Song | 'mix';
export const MENU_SONGS: readonly MenuSong[] = [...SONGS, 'mix'];

export const MENU_SONG_LABEL: Record<MenuSong, string> = { song1: 'SONG 1', song2: 'SONG 2', song3: 'SONG 3', mix: 'MIX OF ALL 3' };

/** Seconds into the file where its own fade-out begins; the next start is blended in here. */
export const SONG_END: Record<Song, number> = { song1: 51, song2: 137, song3: 145 };
/** Length of the blend between songs (and of a song into its own beginning). */
export const BLEND_SECONDS = 5;
/** In the mix, each song plays this long before handing over; it carries on from there next time round. */
export const MIX_TURN_SECONDS = 45;
