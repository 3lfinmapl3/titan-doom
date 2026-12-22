/**
 * Studio title card: the Elfinmaple Entertainment logo glows in over a slow
 * starfield, "presents", then the TITAN DOOM title, then the main menu.
 * Any tap skips ahead.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { audio } from '../audio/AudioEngine';
import { studioChime } from '../audio/sounds';
import { TEX } from '../render/textures';
import type { MenuData } from '../ui/screen';

export class TitleScene extends Phaser.Scene {
  private done = false;

  constructor() {
    super('title');
  }

  create(data: MenuData): void {
    this.done = false;
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;
    this.cameras.main.setBackgroundColor('#000000');
    const stars = this.add.tileSprite(0, 0, width, height, TEX.starsFar).setOrigin(0).setAlpha(0.5);
    this.tweens.add({ targets: stars, tilePositionX: 300, duration: 9000 });

    const logo = this.add.image(cx, cy - 40, TEX.studioLogo).setAlpha(0).setScale(0.95);
    const glow = this.add.image(cx, cy - 40, TEX.glow).setTint(0xff2a2a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(20, 8);
    const style = (size: number, color: string) => ({ fontFamily: FONT, fontSize: `${size}px`, color });
    const ent = this.add.text(cx, cy + 150, 'E N T E R T A I N M E N T', style(34, '#ffd9d9')).setOrigin(0.5).setAlpha(0);
    const presents = this.add.text(cx, cy + 230, 'presents', style(24, '#9fb3c8')).setOrigin(0.5).setAlpha(0);

    const name = this.add.text(cx, cy, 'TITAN DOOM', style(150, '#e8f4ff')).setOrigin(0.5).setAlpha(0).setScale(1.25);
    name.setShadow(0, 0, '#38e8ff', 30, true, true);
    const crystal = this.add.image(cx, cy - 170, TEX.tech).setDisplaySize(130, 130).setAlpha(0);
    const tap = this.add.text(cx, height - 80, 'TAP TO CONTINUE', style(24, '#7f9bbd')).setOrigin(0.5).setAlpha(0);

    this.tweens.chain({
      tweens: [
        { targets: [logo, glow], alpha: { from: 0, to: 1 }, scale: '+=0.04', duration: 1100, ease: 'Sine.easeOut', onStart: () => studioChime() },
        { targets: ent, alpha: 1, duration: 500 },
        { targets: presents, alpha: 1, duration: 400, hold: 900 },
        { targets: [logo, glow, ent, presents], alpha: 0, duration: 500 },
        { targets: [name, crystal], alpha: 1, scale: { from: 1.25, to: 1 }, duration: 700, ease: 'Back.easeOut' },
        { targets: tap, alpha: { from: 0, to: 1 }, duration: 400, hold: 1400 },
      ],
      onComplete: () => this.next(data),
    });
    this.tweens.add({ targets: glow, alpha: { from: 0.6, to: 1 }, duration: 900, yoyo: true, repeat: -1, delay: 1100 });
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
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('menu', data));
  }
}
