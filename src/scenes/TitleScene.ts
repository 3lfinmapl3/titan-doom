/**
 * Studio title card: on plain black, the Elfinmaple logo slowly fades in with
 * PRESENTS beneath it, holds, fades out, and the main menu opens.
 * A tap skips ahead.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { audio } from '../audio/AudioEngine';
import { studioChime } from '../audio/sounds';
import { TEX } from '../render/textures';
import type { MenuData } from '../ui/screen';

const FADE_IN = 1800;
const HOLD = 2600;
const FADE_OUT = 1100;

export class TitleScene extends Phaser.Scene {
  private done = false;

  constructor() {
    super('title');
  }

  create(data: MenuData): void {
    this.done = false;
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#000000');
    const logo = this.add.image(width / 2, height / 2 - 50, TEX.studioLogo).setAlpha(0).setScale(0.95);
    const presents = this.add.text(width / 2, height / 2 + 140, 'P R E S E N T S', {
      fontFamily: FONT, fontSize: '30px', color: '#c9d3de',
    }).setOrigin(0.5).setAlpha(0);

    this.tweens.chain({
      tweens: [
        { targets: logo, alpha: 1, duration: FADE_IN, ease: 'Sine.easeInOut', onStart: () => studioChime() },
        { targets: presents, alpha: 1, duration: 700, ease: 'Sine.easeOut', hold: HOLD },
        { targets: [logo, presents], alpha: 0, duration: FADE_OUT, ease: 'Sine.easeInOut' },
      ],
      onComplete: () => this.next(data),
    });
    this.input.on('pointerdown', () => {
      audio.unlock();
      this.next(data);
    });
  }

  handleBack(): 'exit' | 'handled' {
    return 'exit';
  }

  private next(data: MenuData): void {
    if (this.done) return;
    this.done = true;
    this.time.delayedCall(250, () => this.scene.start('menu', data));
  }
}
