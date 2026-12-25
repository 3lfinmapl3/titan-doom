/**
 * What plays where. The game has two soundtracks: the original score, played
 * live by the synthesizer (audio/score), and the recordings it began with. The
 * player picks one in Settings; the story always uses the score, because only
 * the score is written for its scenes.
 *
 * Everything outside this folder only names a part of the game (`play('menu')`)
 * and never needs to know which soundtrack is on.
 */
import { BATTLE_LEVEL, BATTLE_SONGS, BOSS_SONG, MENU_LEVEL, type MenuSong, type Soundtrack } from '../config/music';
import { menuPlaylist, Rotation } from './playlist';
import { ScorePlayer } from './score/ScorePlayer';
import type { SongId } from './score/songs';
import { SongPlayer } from './SongPlayer';

/** Songs written for one story scene each. */
type StoryTrack = Exclude<SongId, 'menu' | 'battle1' | 'battle2' | 'boss'>;
export type TrackId = 'menu' | 'battle' | 'boss' | StoryTrack;

const isRecorded = (id: TrackId | null): id is 'menu' | 'battle' | 'boss' => id === 'menu' || id === 'battle' || id === 'boss';

export class Music {
  private track: TrackId | null = null;
  private soundtrack: Soundtrack = 'score';
  private menuSong: MenuSong = 'mix';
  private readonly score = new ScorePlayer();
  private nextBattle: 'battle1' | 'battle2' = 'battle1';
  private readonly menu = new SongPlayer(menuPlaylist('mix'), MENU_LEVEL);
  private readonly rotation = new Rotation(BATTLE_SONGS);
  private readonly battle = new SongPlayer(this.rotation, BATTLE_LEVEL);

  /** Which recording plays in the menus, when the recordings are on. */
  setMenuSong(choice: MenuSong): void {
    if (choice === this.menuSong) return;
    this.menuSong = choice;
    this.menu.setList(menuPlaylist(choice));
  }

  /** Changes over on the spot, so the player hears what they picked. */
  setSoundtrack(choice: Soundtrack): void {
    if (choice === this.soundtrack) return;
    this.soundtrack = choice;
    const { track } = this;
    if (!isRecorded(track)) return;
    this.play(null);
    this.play(track);
  }

  /** Fetches the first menu song ahead of time. */
  preloadMenu(): void {
    if (this.soundtrack === 'recordings') this.menu.preload();
  }

  /** Switches to `id`, or stops with null. `fadeIn`: seconds for the menu music to swell in. */
  play(id: TrackId | null, fadeIn = 1.5): void {
    if (id === this.track) return;
    this.track = id;
    const recorded = this.soundtrack === 'recordings' && isRecorded(id) ? id : null;
    this.playRecording(recorded, fadeIn);
    if (id === null || recorded) this.score.stop();
    else this.playScore(id, fadeIn);
  }

  get current(): TrackId | null {
    return this.track;
  }

  private playScore(id: TrackId, fadeIn: number): void {
    if (id === 'menu') this.score.play('menu', fadeIn);
    else if (id === 'battle') {
      this.score.play(this.nextBattle);
      this.nextBattle = this.nextBattle === 'battle1' ? 'battle2' : 'battle1';
    } else if (id === 'escape' || id === 'chase') {
      // These two are cut to the picture.
      this.score.play(id, 0.01, 0.25);
    } else this.score.play(id, id === 'boss' ? 0.05 : 1, id === 'boss' ? 0.9 : 2.5);
  }

  private playRecording(id: 'menu' | 'battle' | 'boss' | null, fadeIn: number): void {
    if (id !== 'menu') this.menu.stop(0.9);
    if (id === 'menu' || id === null) this.battle.stop(0.9);
    if (id === 'menu') this.menu.start(fadeIn);
    if (id === 'boss' && this.battle.song !== BOSS_SONG) {
      this.rotation.cue(BOSS_SONG);
      this.battle.skip();
    }
    if (id === 'battle' || id === 'boss') this.battle.start(1);
  }
}

export const music = new Music();
