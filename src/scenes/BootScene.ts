/**
 * Boot: loads just the studio logo, reads the profile and audio settings, then
 * hands over to TitleScene, which loads everything else under the logo.
 */
import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { music } from '../audio/Music';
import { saveStorages } from '../platform/host';
import { createProfileStore } from '../platform/profile';
import { TEX } from '../render/textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    this.load.image(TEX.studioLogo, 'assets/v1/studio_logo.png');
  }

  create(): void {
    const store = createProfileStore(...saveStorages());
    const profile = store.load();
    store.save(profile); // a new pilot's ID, or an older save in today's format
    audio.setVolumes(profile.settings.sfxVolume, profile.settings.musicVolume);
    music.setSoundtrack(profile.settings.soundtrack);
    music.setMenuSong(profile.settings.menuSong);
    // WebViews may allow audio straight away; browsers wait for the first tap.
    audio.unlock();
    window.addEventListener('pointerdown', () => audio.unlock());
    this.scene.start('title', { store, profile });
  }
}
