/**
 * What plays where. Everything outside this folder only names a part of the
 * game (`play('menu')`); config/music.ts says which recordings that means.
 */
import { BATTLE, BATTLE_LEVEL, BOSS_SONGS, MENU_LEVEL, STORY_CUES, STORY_FADE, THEMES, type StoryTrack } from '../config/music';
import { Repeat, Rotation } from './playlist';
import { SongPlayer } from './SongPlayer';

type FightTrack = 'battle' | 'boss' | 'titan';
export type TrackId = 'menu' | FightTrack | StoryTrack;

const isStory = (id: TrackId): id is StoryTrack => id in STORY_CUES;
/** Seconds for one part of the game's music to make way for another. */
const OUT = 0.9;

export class Music {
  private track: TrackId | null = null;
  private readonly menu = new SongPlayer(new Rotation(THEMES), MENU_LEVEL);
  private readonly rotation = new Rotation(BATTLE);
  private readonly battle = new SongPlayer(this.rotation, BATTLE_LEVEL);
  private readonly story = new SongPlayer(new Repeat(STORY_CUES.void.song), 0);

  /** Fetches the first menu song ahead of time. */
  preloadMenu(): void {
    this.menu.preload();
  }

  /** Switches to `id`, or stops with null. `fadeIn`: seconds for the menu music to swell in. */
  play(id: TrackId | null, fadeIn = 1.5): void {
    if (id === this.track) return;
    const before = this.track;
    this.track = id;
    const story = id !== null && isStory(id);
    const fight = id === 'battle' || id === 'boss' || id === 'titan';
    if (id !== 'menu') this.menu.stop(OUT);
    if (!fight) this.battle.stop(OUT);
    if (!story) this.story.stop(id === null ? STORY_FADE : OUT);
    if (id === 'menu') this.menu.start(fadeIn);
    else if (story) this.playStory(id);
    else if (fight) this.playFight(id, before);
  }

  /** Breaks off, as if someone had pulled the plug. */
  cut(): void {
    this.track = null;
    for (const p of [this.menu, this.battle, this.story]) p.stop(0.05);
  }

  get current(): TrackId | null {
    return this.track;
  }

  private playFight(id: FightTrack, before: TrackId | null): void {
    if (id === 'battle') {
      if (before === 'boss' || before === 'titan' || !this.battle.playing) this.battle.setList(this.rotation);
    } else {
      const song = BOSS_SONGS[id];
      if (this.battle.song !== song) this.battle.setList(new Repeat(song));
    }
    this.battle.start(1);
  }

  private playStory(id: StoryTrack): void {
    const cue = STORY_CUES[id];
    this.story.level = cue.level;
    this.story.setList(new Repeat(cue.song), cue.fadeOut, cue.fadeIn);
    this.story.start(cue.fadeIn);
    if ('next' in cue) this.story.prepare(cue.next);
  }
}

export const music = new Music();
