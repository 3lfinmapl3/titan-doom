/**
 * The soundtrack: which recordings play where. The menu has its own songs
 * (chosen in Settings), battles rotate through the battle tracks, and a boss
 * always arrives to its own. Changes between parts of the game cross-fade.
 */
import { BATTLE_LEVEL, BATTLE_SONGS, BOSS_SONG, MENU_LEVEL, type MenuSong } from '../config/music';
import { menuPlaylist, Rotation } from './playlist';
import { SongPlayer } from './SongPlayer';

export type TrackId = 'menu' | 'battle' | 'boss';

export class Music {
  private track: TrackId | null = null;
  private menuSong: MenuSong = 'mix';
  private readonly menu = new SongPlayer(menuPlaylist('mix'), MENU_LEVEL);
  private readonly rotation = new Rotation(BATTLE_SONGS);
  private readonly battle = new SongPlayer(this.rotation, BATTLE_LEVEL);

  /** Which recording plays in the menus. */
  setMenuSong(choice: MenuSong): void {
    if (choice === this.menuSong) return;
    this.menuSong = choice;
    this.menu.setList(menuPlaylist(choice));
  }

  /** Fetches the first menu song ahead of time. */
  preloadMenu(): void {
    this.menu.preload();
  }

  /** Switches to `id`, or stops with null. `menuFadeIn`: seconds for the menu song to swell in. */
  play(id: TrackId | null, menuFadeIn = 1.5): void {
    if (id === this.track) return;
    this.track = id;
    if (id !== 'menu') this.menu.stop(0.9);
    if (id === 'menu' || id === null) this.battle.stop(0.9);
    if (id === 'menu') this.menu.start(menuFadeIn);
    if (id === 'boss' && this.battle.song !== BOSS_SONG) {
      this.rotation.cue(BOSS_SONG);
      this.battle.skip();
    }
    if (id === 'battle' || id === 'boss') this.battle.start(1);
  }

  get current(): TrackId | null {
    return this.track;
  }
}

export const music = new Music();
