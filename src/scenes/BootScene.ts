/**
 * Boot: loads images and the font, generates procedural textures, loads the
 * profile, then starts the battle sandbox.
 */
import Phaser from 'phaser';
import { ALIENS, type AlienId } from '../config/aliens';
import { FONT } from '../config/display';
import { SHIP_ORDER } from '../config/ships';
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
    this.scene.start('battle', { store, profile, shipId: profile.lastShip });
  }
}
