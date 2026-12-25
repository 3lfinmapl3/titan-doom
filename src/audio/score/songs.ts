/**
 * The soundtrack. One idea ties it together: the TITAN DOOM theme (THEME), a
 * climb of a third that always falls back. It is lonely in the menu, driven in
 * battle, slow and low for a boss, broken into fragments in the opening, and
 * turned to major only when the cadet gets home.
 *
 * See arrange.ts for the notation.
 */
import type { Song } from './arrange';

/** Over Dm Bb F C | Dm Bb Gm A. */
const THEME = `
  D5/1.5 A4/.5 D5/1 E5/1 | F5/2 E5/.5 D5/.5 C5/1 | A4/1.5 C5/.5 F5/1 E5/1 | G4/1 C5/1 E5/2 |
  D5/1.5 A4/.5 D5/1 F5/1 | D5/1 F5/1 Bb5/2 | A5/1 G5/1 D5/2 | E5/1 D5/1 C#5/2`;
const THEME_CHORDS = 'Dm Bb F C Dm Bb Gm A';
/** A second voice under the theme, mostly in thirds and sixths. */
const THEME_LOW = `
  A4/2 F4/2 | D5/2 Bb4/2 | F4/2 A4/2 | E4/2 G4/2 | A4/2 F4/2 | Bb4/2 D5/2 | D5/1 Bb4/1 G4/2 | A4/4`;

const MENU: Song = {
  bpm: 74, loop: 1,
  sections: [
    { name: 'dark', bars: 4, chords: 'Dm Bb F C', layers: [
      { inst: 'pad', pad: 'A3', vel: 0.9 }, { inst: 'sub', steps: ['0_______________'], oct: 1 },
      { inst: 'bell', tune: '-/8 A5/1 D6/1 C6/2 | G5/4', vel: 0.6 },
    ] },
    { name: 'arpeggio', bars: 8, chords: THEME_CHORDS, layers: [
      { inst: 'pad', pad: 'A3' }, { inst: 'sub', steps: ['0_________0_____'], oct: 1 },
      { inst: 'pluck', steps: ['0.2.3.4.3.2.4.2.', '0.2.3.5.4.3.2.1.'], oct: 3, vel: 0.8 },
      { inst: 'bell', tune: '-/28 E5/2 A5/2', vel: 0.5 },
    ] },
    { name: 'theme', bars: 8, chords: THEME_CHORDS, layers: [
      { inst: 'pad', pad: 'A3' }, { inst: 'sub', steps: ['0_______0_0_____'], oct: 1 },
      { inst: 'pluck', steps: ['0...3...2...3...'], oct: 3, vel: 0.6 },
      { inst: 'bell', tune: THEME },
      { inst: 'tick', steps: ['....-.......-...'], vel: 0.6 },
    ] },
    { name: 'station', bars: 8, chords: THEME_CHORDS, layers: [
      { inst: 'pad', pad: 'A3', vel: 0.8 }, { inst: 'choir', pad: 'D4', vel: 0.7 }, { inst: 'bass', steps: ['0_____0_0___2___'], oct: 1, vel: 0.5 },
      { inst: 'strings', tune: THEME, vel: 0.9 }, { inst: 'strings', tune: THEME_LOW, vel: 0.5 },
      { inst: 'pluck', steps: ['0.2.3.4.3.2.4.2.'], oct: 3, vel: 0.55 },
      { inst: 'kick', steps: ['x.........o.....'], vel: 0.5 }, { inst: 'tick', steps: ['..-...-...-...-o'], vel: 0.7 },
      { inst: 'crash', steps: ['x...............', '................', '................', '................', '................', '................', '................', '................'], vel: 0.35 },
    ] },
    { name: 'alone', bars: 8, chords: 'Bb C Dm Dm Gm Bb A A', layers: [
      { inst: 'pad', pad: 'A3', vel: 0.8 }, { inst: 'sub', steps: ['0_______________'], oct: 1, vel: 0.8 },
      { inst: 'piano', tune: 'F5/3 D5/1 | E5/3 C5/1 | D5/2 A4/2 | F4/4 | G4/2 Bb4/2 | D5/3 C5/1 | C#5/4 | A4/3 -/1' },
    ] },
  ],
};

const DRIVE = ['x...x...x...x...', 'x...x...x...x.o.'] as const;
const BACKBEAT = ['....x.......x...', '....x.......x..-'] as const;
const GALLOP = ['0.000.000.000.00', '0.000.000.003.2.'] as const;

const battleRiff = (bars: number) => ({ name: 'riff', bars, chords: 'Dm Dm Bb C Dm Dm Gm A', layers: [
  { inst: 'bass', steps: GALLOP, oct: 1 }, { inst: 'kick', steps: DRIVE }, { inst: 'snare', steps: BACKBEAT },
  { inst: 'hat', steps: ['x-o-x-o-x-o-x-oo'] }, { inst: 'pluck', steps: ['0.3.2.3.4.3.2.3.', '0.3.2.3.5.4.3.2.'], oct: 4, vel: 0.6 },
  { inst: 'brass', steps: ['0__.....0_0__...', '................'], oct: 2, vel: 0.8 },
  { inst: 'crash', steps: ['x...............', '................', '................', '................'], vel: 0.8 },
] }) as const;

const BATTLE_1: Song = {
  bpm: 142, loop: 1,
  sections: [
    { name: 'ignition', bars: 4, chords: 'Dm', layers: [
      { inst: 'impact', steps: ['x...............', '................', '................', '................'] },
      { inst: 'bass', steps: GALLOP, oct: 1, vel: 0.8 }, { inst: 'hat', steps: ['o...o...o...o...', 'o.-.o.-.o.-.o.-.'] },
      { inst: 'kick', steps: ['x...............', 'x...............', 'x...x...x...x...', 'x...x...x.x.x.x.'] },
      { inst: 'riser', steps: ['................', '................', 'x_______________', '................'] },
    ] },
    battleRiff(8),
    { name: 'theme', bars: 8, chords: THEME_CHORDS, layers: [
      { inst: 'lead', tune: THEME }, { inst: 'strings', pad: 'A4', vel: 0.55 }, { inst: 'bass', steps: ['0.0.0.0.0.0.0.0.'], oct: 1 },
      { inst: 'kick', steps: DRIVE }, { inst: 'snare', steps: BACKBEAT }, { inst: 'hat', steps: ['x-o-x-o-x-o-x-o-'] },
      { inst: 'crash', steps: ['x...............', '................', '................', '................'], vel: 0.8 },
    ] },
    { name: 'eye of it', bars: 4, chords: 'Bb F Gm A', layers: [
      { inst: 'choir', pad: 'D4' }, { inst: 'pad', pad: 'A3' }, { inst: 'sub', steps: ['0_______________'], oct: 1 },
      { inst: 'piano', tune: 'D5/1.5 F5/.5 Bb5/2 | A5/1.5 F5/.5 C5/2 | D5/1.5 G5/.5 Bb5/2 | A5/2 C#5/2' },
      { inst: 'tom', steps: ['x.....o.....x...'], vel: 0.7 },
    ] },
    { name: 'climb', bars: 4, chords: 'Gm Gm A A', layers: [
      { inst: 'strings', pad: 'D5', vel: 0.7 }, { inst: 'bass', steps: ['0.0.0.0.0.0.0.0.', '0.0.0.0.0.0.0.0.', '0000000000000000', '0000000000000000'], oct: 1, vel: 0.9 },
      { inst: 'snare', steps: ['x...o...x...o...', 'x.o.x.o.x.o.x.o.', 'xoxoxoxoxoxoxoxo', 'xxxxxxxxxxxx....'], vel: 0.55 },
      { inst: 'kick', steps: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x...x...x.......'] },
      { inst: 'riser', steps: ['................', '................', '................', 'x_______________'] },
    ] },
    { name: 'everything', bars: 8, chords: THEME_CHORDS, layers: [
      { inst: 'lead', tune: THEME }, { inst: 'strings', tune: THEME, oct: 1, vel: 0.5 }, { inst: 'choir', pad: 'D4', vel: 0.8 },
      { inst: 'brass', steps: ['0_____0_0___2_0_'], oct: 2, vel: 0.8 }, { inst: 'bass', steps: GALLOP, oct: 1 },
      { inst: 'kick', steps: ['x..ox...x..ox.o.'] }, { inst: 'snare', steps: BACKBEAT }, { inst: 'hat', steps: ['xoxoxoxoxoxoxoxo'], vel: 0.8 },
      { inst: 'crash', steps: ['x...............', '................'], vel: 0.7 },
    ] },
  ],
};

/** The second battle track: broken rhythm, E minor, a tune that keeps reaching up. */
const STORM = `
  B4/1 E5/1 G5/1 F#5/1 | E5/3 B4/1 | C5/1 E5/1 G5/2 | A5/1.5 F#5/.5 D5/2 |
  B5/1 G5/1 E5/2 | D5/1 G5/1 B5/2 | A5/1 C6/1 A5/2 | F#5/1 D#5/1 B4/2`;
const STORM_CHORDS = 'Em Em C D Em G Am B';
const BROKEN = ['x..x..x...x..x..', 'x..x..x...x.x...'] as const;
const PULSE = ['0..0..0..0..0.0.', '0..0..0..0..3.2.'] as const;
const BATTLE_2: Song = {
  bpm: 150, loop: 1,
  sections: [
    { name: 'pulse', bars: 4, chords: 'Em', layers: [
      { inst: 'bass', steps: PULSE, oct: 1, vel: 0.9 }, { inst: 'tick', steps: ['x..x..x..x..x.x.'] }, { inst: 'impact', steps: ['x...............', '................', '................', '................'] },
      { inst: 'riser', steps: ['................', '................', '................', 'x_______________'], vel: 0.8 },
    ] },
    { name: 'broken', bars: 8, chords: STORM_CHORDS, layers: [
      { inst: 'bass', steps: PULSE, oct: 1 }, { inst: 'kick', steps: BROKEN }, { inst: 'snare', steps: ['....x.......x...', '....x..-....x.-o'] },
      { inst: 'hat', steps: ['x.o.x.o.x.o.x.o.'] }, { inst: 'pluck', steps: ['0..3..4..3..2.3.', '0..3..5..4..3.2.'], oct: 4, vel: 0.7 },
      { inst: 'strings', pad: 'B3', vel: 0.5 }, { inst: 'crash', steps: ['x...............', '................', '................', '................'], vel: 0.8 },
    ] },
    { name: 'reach', bars: 8, chords: STORM_CHORDS, layers: [
      { inst: 'lead', tune: STORM }, { inst: 'choir', pad: 'E4', vel: 0.6 }, { inst: 'bass', steps: PULSE, oct: 1 },
      { inst: 'kick', steps: BROKEN }, { inst: 'snare', steps: BACKBEAT }, { inst: 'hat', steps: ['x-o-x-o-x-o-x-o-'] },
      { inst: 'crash', steps: ['x...............', '................', '................', '................'], vel: 0.8 },
    ] },
    { name: 'vacuum', bars: 8, chords: 'C D Em Em C G Am B', layers: [
      { inst: 'pad', pad: 'B3' }, { inst: 'sub', steps: ['0_______0_______'], oct: 1 }, { inst: 'bell', tune: 'G5/2 E5/2 | F#5/2 A5/2 | B5/4 | G5/4 | E5/2 G5/2 | D5/4 | C5/2 E5/2 | D#5/4', vel: 0.8 },
      { inst: 'tick', steps: ['x..-..x..-..x.-.'] }, { inst: 'tom', steps: ['................', '........x..x..x.'], vel: 0.8 },
      { inst: 'riser', steps: ['................', '................', '................', '................', '................', '................', '................', 'x_______________'] },
    ] },
    { name: 'storm', bars: 8, chords: STORM_CHORDS, layers: [
      { inst: 'lead', tune: STORM }, { inst: 'strings', tune: STORM, oct: 1, vel: 0.5 }, { inst: 'brass', steps: ['0__0__0__0__0_0_'], oct: 2, vel: 0.7 },
      { inst: 'bass', steps: PULSE, oct: 1 }, { inst: 'kick', steps: BROKEN }, { inst: 'snare', steps: ['....x..-....x.-o'] }, { inst: 'hat', steps: ['xoxoxoxoxoxoxoxo'], vel: 0.8 },
      { inst: 'crash', steps: ['x...............', '................'], vel: 0.7 },
    ] },
  ],
};

/** The theme's shape, slowed down and pushed into the dark by an E flat. */
const DREAD = 'D4/3 F4/1 | A4/3 F4/1 | G4/2 Bb4/2 | A4/4 | D5/3 C5/1 | Bb4/2 D5/2 | Eb5/2 Bb4/1 G4/1 | A4/2 C#5/2';
const DREAD_CHORDS = 'Dm Dm Eb Dm Dm Bb Eb A';
const MARCH = ['x..x..x.x..x..x.', 'x..x..x.x.x.xoxo'] as const;
const BOSS: Song = {
  bpm: 104, loop: 1,
  sections: [
    { name: 'arrival', bars: 2, chords: 'Dm Eb', layers: [
      { inst: 'impact', steps: ['x...............'] }, { inst: 'brass', steps: ['0_______________'], oct: 1 }, { inst: 'choir', pad: 'A3' }, { inst: 'tom', steps: ['................', '........x.x.xxxx'] },
    ] },
    { name: 'march', bars: 8, chords: DREAD_CHORDS, layers: [
      { inst: 'brass', steps: ['0___..0_0___....', '0___..0_0_0_0_..'], oct: 2 }, { inst: 'bass', steps: ['0.0.0.000.0.0.00'], oct: 1 }, { inst: 'tom', steps: MARCH },
      { inst: 'kick', steps: ['x.......x.x.....'] }, { inst: 'snare', steps: ['........x.......'] }, { inst: 'choir', pad: 'A3', vel: 0.8 },
      { inst: 'crash', steps: ['x...............', '................', '................', '................'] },
    ] },
    { name: 'dread', bars: 8, chords: DREAD_CHORDS, layers: [
      { inst: 'brass', tune: DREAD }, { inst: 'choir', tune: DREAD, oct: 1, vel: 0.9 }, { inst: 'strings', steps: ['0.2.3.2.4.3.2.3.'], oct: 4, vel: 0.5 },
      { inst: 'bass', steps: ['0.0.0.000.0.0.00'], oct: 1 }, { inst: 'tom', steps: MARCH, vel: 0.8 }, { inst: 'kick', steps: ['x.....x.x.x.....'] }, { inst: 'snare', steps: ['........x.....-o'] },
      { inst: 'hat', steps: ['x.o.x.o.x.o.x.o.'], vel: 0.7 }, { inst: 'crash', steps: ['x...............', '................', '................', '................'] },
    ] },
    { name: 'breath', bars: 4, chords: 'Dm Eb Gm A', layers: [
      { inst: 'sub', steps: ['0_______________'], oct: 1 }, { inst: 'choir', pad: 'A3' }, { inst: 'bell', tune: 'D5/2 A5/2 | G5/2 Eb5/2 | D5/2 Bb4/2 | C#5/4', vel: 0.8 },
      { inst: 'tom', steps: ['x.......x.......', 'x.......x...x...', 'x...x...x...x...', 'x.x.x.x.xxxxxxxx'] }, { inst: 'riser', steps: ['................', '................', '................', 'x_______________'] },
    ] },
  ],
};

/** One beat is one second: the last riser peaks as the unit blows (BOOM_AT = 11). */
const VOID: Song = {
  bpm: 60, loop: 0,
  sections: [{ name: 'void', bars: 3, chords: 'Dm Dm Eb', layers: [
    { inst: 'sub', steps: ['0_______________'], oct: 1 }, { inst: 'pad', pad: 'A3', vel: 0.7 },
    { inst: 'bell', tune: '-/2.5 A5/1.5 | D6/1 -/1 F5/1.5 -/.5 | G5/1 -/3', vel: 0.7 },
    { inst: 'choir', steps: ['................', '0_______________', '0___________....'], oct: 3, vel: 0.9 },
    // A heartbeat, once the mothership is in sight.
    { inst: 'kick', steps: ['................', '........x.o.....', 'x.o.....x.o.....'], vel: 0.55 },
    { inst: 'riser', steps: ['................', '................', 'x___________....'] },
  ] }],
};

const ESCAPE: Song = {
  bpm: 60, loop: 1,
  sections: [
    { name: 'thrown', bars: 1, chords: 'Dm', layers: [
      { inst: 'impact', steps: ['x...............'], vel: 1.2 }, { inst: 'choir', pad: 'D4', vel: 0.9 }, { inst: 'strings', tune: 'A5/2 D6/2', vel: 0.6 },
      { inst: 'riser', steps: ['.........x______'] }, { inst: 'bell', tune: 'D6/4', vel: 0.5 },
    ] },
    { name: 'caught', bars: 1, chords: 'Bb', layers: [{ inst: 'choir', pad: 'D4' }, { inst: 'strings', tune: 'D6/2 F6/2', vel: 0.6 }] },
  ],
};

const CHASE: Song = {
  bpm: 164, loop: 0,
  sections: [{ name: 'chase', bars: 8, chords: 'Dm Dm Bb A Dm Dm Gm A', layers: [
    { inst: 'bass', steps: GALLOP, oct: 1 }, { inst: 'kick', steps: ['x..xx...x..xx.o.'] }, { inst: 'snare', steps: ['....x..-....x.-o'] }, { inst: 'hat', steps: ['xoxoxoxoxoxoxoxo'] },
    { inst: 'strings', steps: ['0.2.3.2.4.2.3.2.', '3.2.4.3.5.4.3.2.'], oct: 4, vel: 0.9 }, { inst: 'brass', steps: ['0__...0_0__.....', '......0_0_0_0_..'], oct: 2 },
    { inst: 'crash', steps: ['x...............', '................'] }, { inst: 'impact', steps: ['x...............', ...Array<string>(7).fill('................')] },
  ] }],
};

const CALL: Song = {
  bpm: 62, loop: 0,
  sections: [
    { name: 'signal', bars: 4, chords: 'Dm Bb F C', layers: [
      { inst: 'pad', pad: 'A3', vel: 0.8 }, { inst: 'piano', steps: ['0___2___4_______', '0___2___3_______'], oct: 3, vel: 0.8 }, { inst: 'sub', steps: ['0_______________'], oct: 1, vel: 0.7 },
    ] },
    { name: 'loss', bars: 8, chords: THEME_CHORDS, layers: [
      { inst: 'pad', pad: 'A3', vel: 0.8 }, { inst: 'piano', tune: THEME }, { inst: 'piano', steps: ['0_______2_______'], oct: 3, vel: 0.5 }, { inst: 'strings', tune: THEME_LOW, vel: 0.55 }, { inst: 'sub', steps: ['0_______________'], oct: 1, vel: 0.7 },
    ] },
  ],
};

const DRIFT: Song = {
  bpm: 94, loop: 0,
  sections: [
    { name: 'scan', bars: 8, chords: 'Dm Dm Gm Gm Bb Bb A A', layers: [
      { inst: 'pad', pad: 'A3', vel: 0.8 }, { inst: 'pluck', steps: ['0.2.4.2.3.2.5.2.'], oct: 3, vel: 0.9 }, { inst: 'sub', steps: ['0_____0_________'], oct: 1 }, { inst: 'tick', steps: ['x.-.x.-.x.-.x.-o'] },
      { inst: 'kick', steps: ['x.....o.........'], vel: 0.6 }, { inst: 'bell', tune: '-/6 A5/1 F5/1 | -/6 D5/1 G5/1 | -/6 F5/1 D5/1 | -/4 E5/2 C#5/2', vel: 0.7 },
    ] },
    { name: 'wary', bars: 8, chords: 'Dm Dm Gm Gm Bb Bb A A', layers: [
      { inst: 'pad', pad: 'A3' }, { inst: 'pluck', steps: ['0.2.4.2.3.2.5.2.', '3.2.4.2.5.4.3.2.'], oct: 3 }, { inst: 'bass', steps: ['0_..0_..0_....0_'], oct: 1, vel: 0.6 }, { inst: 'tick', steps: ['x-o-x-o-x-o-x-oo'] },
      { inst: 'kick', steps: ['x.....o.x.......'], vel: 0.7 }, { inst: 'tom', steps: ['................', '..........o.o.x.'], vel: 0.7 }, { inst: 'strings', tune: 'D5/4 | F5/4 | G5/4 | D5/4 | F5/4 | D5/4 | E5/4 | C#5/4', vel: 0.6 },
    ] },
  ],
};

const HUNTED: Song = {
  bpm: 142, loop: 0,
  sections: [battleRiff(8), BATTLE_1.sections[2]!, BATTLE_1.sections[5]!],
};

const HOME: Song = {
  bpm: 76, loop: 0,
  sections: [{ name: 'home', bars: 8, chords: 'F C Dm Bb F C Bb F', layers: [
    { inst: 'pad', pad: 'A3' }, { inst: 'choir', pad: 'C4', vel: 0.6 }, { inst: 'sub', steps: ['0_______________'], oct: 1 }, { inst: 'piano', steps: ['0___2___4___3___'], oct: 3, vel: 0.7 },
    { inst: 'strings', tune: 'C5/1.5 A4/.5 C5/1 D5/1 | E5/2 D5/1 C5/1 | A4/1 D5/1 F5/2 | D5/2 C5/1 Bb4/1 | A4/1.5 C5/.5 F5/2 | E5/1 D5/1 C5/2 | D5/1 F5/1 D5/2 | C5/4' },
  ] }],
};

export const SONGBOOK = {
  menu: MENU, battle1: BATTLE_1, battle2: BATTLE_2, boss: BOSS,
  void: VOID, escape: ESCAPE, chase: CHASE, call: CALL, drift: DRIFT, hunted: HUNTED, home: HOME,
} as const satisfies Record<string, Song>;
export type SongId = keyof typeof SONGBOOK;

/**
 * Volume of each song. Battle and boss match the loudness the game's effects
 * were balanced against; the story's quiet scenes sit well below them.
 */
export const SONG_LEVEL: Readonly<Record<SongId, number>> = {
  menu: 1, battle1: 0.72, battle2: 0.78, boss: 0.66, void: 0.66, escape: 0.8, chase: 0.58, call: 0.45, drift: 0.6, hunted: 0.72, home: 0.45,
};
