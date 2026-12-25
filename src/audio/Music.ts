/**
 * What plays where. The game's soundtrack is its recordings. Settings also
 * offers the first recordings, and a synthesized score (audio/score).
 *
 * Everything outside this folder only names a part of the game (`play('menu')`)
 * and never needs to know which soundtrack is on.
 */
import { BATTLE_LEVEL, BATTLE_SETS, MENU_LEVEL, STORY_CUES, STORY_FADE, THEMES, type MenuSong, type Song, type Soundtrack, type StoryTrack } from '../config/music';
import { menuPlaylist, Repeat, Rotation, type Playlist } from './playlist';
import { ScorePlayer } from './score/ScorePlayer';
import { SongPlayer } from './SongPlayer';

type FightTrack = 'battle' | 'boss' | 'titan';
export type TrackId = 'menu' | FightTrack | StoryTrack;

const isStory = (id: TrackId): id is StoryTrack => id in STORY_CUES;
/** Seconds for one part of the game's music to make way for another. */
const OUT = 0.9;

export class Music {
  private track: TrackId | null = null;
  private soundtrack: Soundtrack = 'recordings';
  private menuSong: MenuSong = 'mix';
  private readonly score = new ScorePlayer();
  private nextBattle: 'battle1' | 'battle2' = 'battle1';
  private readonly menu = new SongPlayer(new Rotation(THEMES), MENU_LEVEL);
  private rotation: Playlist = new Rotation(BATTLE_SETS.recordings.battle);
  private readonly battle = new SongPlayer(this.rotation, BATTLE_LEVEL);
  private readonly story = new SongPlayer(new Repeat(STORY_CUES.void.song), 0);

  /** Which classic song plays in the menus, when the classic recordings are on. */
  setMenuSong(choice: MenuSong): void {
    if (choice === this.menuSong) return;
    this.menuSong = choice;
    if (this.soundtrack === 'classic') this.menu.setList(menuPlaylist(choice));
  }

  /** Changes over on the spot, so the player hears what they picked. */
  setSoundtrack(choice: Soundtrack): void {
    if (choice === this.soundtrack) return;
    const { track } = this;
    this.play(null);
    this.soundtrack = choice;
    if (choice !== 'score') {
      this.menu.setList(choice === 'classic' ? menuPlaylist(this.menuSong) : new Rotation(THEMES));
      this.rotation = new Rotation(BATTLE_SETS[choice].battle);
      this.battle.setList(this.rotation);
    }
    this.play(track);
  }

  /** Fetches the first menu song ahead of time. */
  preloadMenu(): void {
    if (this.soundtrack !== 'score') this.menu.preload();
  }

  /** Switches to `id`, or stops with null. `fadeIn`: seconds for the menu music to swell in. */
  play(id: TrackId | null, fadeIn = 1.5): void {
    if (id === this.track) return;
    const before = this.track;
    this.track = id;
    const recorded = id !== null && this.isRecorded(id);
    this.playRecording(recorded ? id : null, before, fadeIn);
    if (id === null || recorded) this.score.stop();
    else this.playScore(id, fadeIn);
  }

  get current(): TrackId | null {
    return this.track;
  }

  /** The classic recordings have nothing for the story. */
  private isRecorded(id: TrackId): boolean {
    return this.soundtrack === 'recordings' || (this.soundtrack === 'classic' && !isStory(id));
  }

  private playScore(id: TrackId, fadeIn: number): void {
    if (id === 'menu') this.score.play('menu', fadeIn);
    else if (id === 'battle') {
      this.score.play(this.nextBattle);
      this.nextBattle = this.nextBattle === 'battle1' ? 'battle2' : 'battle1';
    } else if (id === 'boss' || id === 'titan') this.score.play('boss', 0.05, 0.9);
    // These two are cut to the picture.
    else if (id === 'escape' || id === 'chase') this.score.play(id, 0.01, 0.25);
    else this.score.play(id, 1, 2.5);
  }

  private playRecording(id: TrackId | null, before: TrackId | null, fadeIn: number): void {
    const story = id !== null && isStory(id);
    const fight = id === 'battle' || id === 'boss' || id === 'titan';
    if (id !== 'menu') this.menu.stop(OUT);
    if (!fight) this.battle.stop(OUT);
    if (!story) this.story.stop(id === null ? STORY_FADE : OUT);
    if (id === 'menu') this.menu.start(fadeIn);
    else if (story) this.playStory(id);
    else if (fight) this.playFight(id, before);
  }

  private playFight(id: FightTrack, before: TrackId | null): void {
    if (id === 'battle') {
      if (before === 'boss' || before === 'titan' || !this.battle.playing) this.battle.setList(this.rotation);
    } else {
      const song: Song = BATTLE_SETS[this.soundtrack === 'classic' ? 'classic' : 'recordings'][id];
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
