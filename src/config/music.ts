/** The soundtrack: every recording, where it should start and hand over, and what plays where. */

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
  // The first two open quietly: started two seconds before the beat drops.
  fight1: { file: 'v2/music/fight_1.mp3', from: 13.1, to: 172 },
  fight2: { file: 'v2/music/fight_2.mp3', from: 5, to: 171.5 },
  fight3: { file: 'v2/music/fight_3.mp3', from: 0, to: 171 },
  boss: { file: 'v2/music/boss_2.mp3', from: 1.5, to: 170 },
  // Two and a half seconds of its long rise, then it hits.
  titan: { file: 'v2/music/titan.mp3', from: 12.5, to: 175 },

  // Breaks off at 35 s, still rising: started here, that is the moment of the explosion.
  dread: { file: 'v2/music/a1_dread.mp3', from: 20.45, to: 38 },
  escape: { file: 'v2/music/a1_escape.mp3', from: 0.2, to: 28 },
  chase: { file: 'v2/music/a1_escape.mp3', from: 29.95, to: 56 },
  signal: { file: 'v2/music/a1_signal.mp3', from: 0, to: 171 },
  hunted: { file: 'v2/music/a1_hunted.mp3', from: 0, to: 172 },
  home: { file: 'v2/music/a1_home.mp3', from: 0, to: 98 },
  hangar: { file: 'v2/music/a1_hangar.mp3', from: 1.4, to: 164 },
  yard: { file: 'v2/music/a1_yard.mp3', from: 0, to: 171 },
  // Builds for twenty seconds before it breaks loose.
  alone: { file: 'v2/music/a1_alone.mp3', from: 8, to: 170 },
} as const satisfies Record<string, Recording>;

export type Song = keyof typeof RECORDINGS;

/** The menu themes, in turn. */
export const THEMES = ['theme1', 'theme2'] as const satisfies readonly Song[];

/** In turn, starting with a random one. */
export const BATTLE = ['fight1', 'fight2', 'fight3'] as const satisfies readonly Song[];
/** Take over when a boss arrives, and when it is the TITAN. */
export const BOSS_SONGS = { boss: 'boss', titan: 'titan' } as const satisfies Record<string, Song>;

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
  hangar: { song: 'hangar', level: 0.42, fadeIn: 2, fadeOut: 1.5, next: 'yard' },
  banter: { song: 'yard', level: 0.36, fadeIn: 1.2, fadeOut: 1.2, next: 'hangar' },
  yard: { song: 'yard', level: 0.4, fadeIn: 0.8, fadeOut: 1.5, next: 'alone' },
  alone: { song: 'alone', level: 0.6, fadeIn: 1, fadeOut: 0.8, next: 'home' },
  bill: { song: 'home', level: 0.36, fadeIn: 2, fadeOut: 1.5 },
} as const satisfies Record<string, StoryCue>;
export type StoryTrack = keyof typeof STORY_CUES;
/** How slowly story music dies away into silence, seconds. */
export const STORY_FADE = 2.5;

/** Length of the blend between songs (and of a song into its own beginning). */
export const BLEND_SECONDS = 5;
/**
 * Loudness of each part of the game. All recordings are mastered alike (about
 * -14 dB), so one number per part is enough (the story has its own, above). Battle music runs hotter because
 * it has a whole fight to be heard over.
 */
export const MENU_LEVEL = 0.6;
export const BATTLE_LEVEL = 0.65;
