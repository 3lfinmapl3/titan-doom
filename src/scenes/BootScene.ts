/**
 * Boot: loads images and the font, generates procedural textures, loads the
 * profile, sets audio volumes, then plays the studio title card.
 */
import Phaser from 'phaser';
import { ALIENS, type AlienId } from '../config/aliens';
import { FONT } from '../config/display';
import { SHIP_ORDER } from '../config/ships';
import { audio } from '../audio/AudioEngine';
import { createProfileStore } from '../platform/profile';
import { generateTextures, preloadAssets } from '../render/textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    const { width, height } = this.scale;
    const bar = this.add.graphics();
    this.load.on('progress', (p: number) => {
      bar.clear();
      bar.fillStyle(0x38e8ff, 0.9).fillRect(width * 0.3, height / 2, width * 0.4 * p, 6);
    });
    preloadAssets(this, SHIP_ORDER, Object.keys(ALIENS) as AlienId[]);
  }

  async create(): Promise<void> {
    generateTextures(this);
    try {
      await document.fonts.load(`32px "${FONT}"`);
    } catch {
      /* fall back to the default font */
    }
    const store = createProfileStore(window.localStorage);
    const profile = store.load();
    audio.setVolumes(profile.settings.sfxVolume, profile.settings.musicVolume);
    // WebViews may allow audio straight away; browsers wait for the first tap.
    audio.unlock();
    window.addEventListener('pointerdown', () => audio.unlock());
    this.scene.start('title', { store, profile });
  }
}
