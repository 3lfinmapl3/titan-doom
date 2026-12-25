/** The soundtracks, every recording, where it should start and hand over, and what plays where. */

/**
 * `recordings`: the game's own music, story included. `classic`: the first
 * recordings, with a choice of menu song. `score`: the synthesized score
 * (src/audio/score), which also plays the story for `classic`.
 */
export type Soundtrack = 'recordings' | 'classic' | 'score';
export const SOUNDTRACKS: readonly Soundtrack[] = ['recordings', 'classic', 'score'];
export const SOUNDTRACK_LABEL: Readonly<Record<Soundtrack, string>> = { recordings: 'NEW', classic: 'CLASSIC', score: 'SYNTH' };

interface Recording {
  /** Below public/assets. */
  file: string;
  /** Seconds into the file to start from (battle tracks skip their quiet openings). */
  from: number;
  /** Where the recording's own fade-out begins; the next one is blended in here. */
  to: number;
}

export const RECORDINGS = {
  theme1: { file: 'v2/music/menu_theme.mp3', from: 0, to: 165 },
  theme2: { file: 'v2/music/menu_theme_2.mp3', from: 0, to: 165 },
  // The recording falls almost silent from 98 to 112 s, so it is played as two pieces.
  battle1: { file: 'v2/music/battle_1.mp3', from: 0, to: 92.5 },
  battle1b: { file: 'v2/music/battle_1.mp3', from: 112.2, to: 168.5 },
  battle2: { file: 'v2/music/battle_2.mp3', from: 0, to: 169.5 },
  boss: { file: 'v2/music/boss.mp3', from: 0, to: 169 },

  // Breaks off at 35 s, still rising: started here, that is the moment of the explosion.
  dread: { file: 'v2/music/a1_dread.mp3', from: 20.45, to: 38 },
  escape: { file: 'v2/music/a1_escape.mp3', from: 0.2, to: 28 },
  chase: { file: 'v2/music/a1_escape.mp3', from: 29.95, to: 56 },
  signal: { file: 'v2/music/a1_signal.mp3', from: 0, to: 171 },
  hunted: { file: 'v2/music/a1_hunted.mp3', from: 0, to: 172 },
  home: { file: 'v2/music/a1_home.mp3', from: 0, to: 98 },

  song1: { file: 'v1/sfx/menu_song_1.mp3', from: 0, to: 51 },
  song2: { file: 'v1/sfx/menu_song_2.mp3', from: 0, to: 137 },
  song3: { file: 'v1/sfx/menu_song_3.mp3', from: 0, to: 145 },
  song4: { file: 'v1/sfx/menu_song_4.mp3', from: 0, to: 175 },
  song5: { file: 'v1/sfx/menu_song_5.mp3', from: 0, to: 153 },
  evilVsGood: { file: 'v1/sfx/battle_evil_vs_good.mp3', from: 18, to: 150 },
  titanHullBreak: { file: 'v1/sfx/battle_titan_hull_break.mp3', from: 12, to: 160 },
} as const satisfies Record<string, Recording>;

export type Song = keyof typeof RECORDINGS;

/** The classic menu songs. */
export const SONGS = ['song1', 'song2', 'song3', 'song4', 'song5'] as const satisfies readonly Song[];
export type MenuSong = (typeof SONGS)[number] | 'mix';
export const MENU_SONGS: readonly MenuSong[] = [...SONGS, 'mix'];
export const MENU_SONG_LABEL: Record<MenuSong, string> = {
  song1: 'SONG 1', song2: 'SONG 2', song3: 'SONG 3', song4: 'SONG 4', song5: 'SONG 5', mix: 'RANDOM MIX',
};

/** The new menu themes, in turn. */
export const THEMES = ['theme1', 'theme2'] as const satisfies readonly Song[];

interface BattleSet {
  /** In turn, starting with a random one. */
  battle: readonly Song[];
  /** Take over when a boss arrives, and when it is the TITAN. */
  boss: Song;
  titan: Song;
}
export const BATTLE_SETS: Readonly<Record<'recordings' | 'classic', BattleSet>> = {
  // The TITAN keeps its first song until it has a new one.
  recordings: { battle: ['battle1', 'battle2', 'battle1b'], boss: 'boss', titan: 'titanHullBreak' },
  classic: { battle: ['evilVsGood', 'titanHullBreak'], boss: 'titanHullBreak', titan: 'titanHullBreak' },
};

interface StoryCue {
  song: Song;
  level: number;
  /** Seconds to swell in, and for whatever played before to fade out. */
  fadeIn: number;
  fadeOut: number;
  /** Made ready while this one plays, because it must start on the spot. */
  next?: Song;
}
/** The story's music. Quieter where people speak over it. */
export const STORY_CUES = {
  void: { song: 'dread', level: 0.55, fadeIn: 1, fadeOut: 0.9, next: 'escape' },
  // These two are cut to the picture.
  escape: { song: 'escape', level: 0.72, fadeIn: 0.01, fadeOut: 0.12, next: 'chase' },
  chase: { song: 'chase', level: 0.6, fadeIn: 0.05, fadeOut: 0.25, next: 'signal' },
  calm: { song: 'signal', level: 0.36, fadeIn: 2.5, fadeOut: 2.5, next: 'hunted' },
  hunted: { song: 'hunted', level: 0.55, fadeIn: 0.3, fadeOut: 0.8, next: 'signal' },
  home: { song: 'home', level: 0.55, fadeIn: 0.4, fadeOut: 0.9 },
} as const satisfies Record<string, StoryCue>;
export type StoryTrack = keyof typeof STORY_CUES;
/** How slowly story music dies away into silence, seconds. */
export const STORY_FADE = 2.5;

/** Length of the blend between songs (and of a song into its own beginning). */
export const BLEND_SECONDS = 5;
/** In the mix, each song plays this long before handing over; it carries on from there next time round. */
export const MIX_TURN_SECONDS = 45;

/**
 * Loudness of each part of the game. All recordings are mastered alike (about
 * -14 dB), so one number per part is enough (the story has its own, above). Battle music runs hotter because
 * it has a whole fight to be heard over.
 */
export const MENU_LEVEL = 0.6;
export const BATTLE_LEVEL = 0.65;
