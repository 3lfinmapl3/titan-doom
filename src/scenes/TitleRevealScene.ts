/**
 * Game title reveal, once per start, between the studio logo and the menu: on
 * plain black, the Alien Tech crystal warms up to a bright emerald, then
 * flickers and tears over into TITAN DOOM, which stands alone before it fades
 * with the sound. The menu then fades in by itself. A tap skips ahead.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { samples } from '../audio/Samples';
import { displayGlitch, titleReveal } from '../audio/sounds';
import { TEX } from '../render/textures';
import { GlitchMorph, wordTexture } from '../ui/GlitchMorph';
import type { MenuData } from '../ui/screen';

/** Milliseconds. The sound swells at about 0.5 s and is gone at about 3.5 s. */
const BLACK = 1400;
const ICON_IN = 1200;
const MORPH_AT = 1350;
const MORPH = 900;
const OUT_AT = 3500;
const OUT = 1300;

export class TitleRevealScene extends Phaser.Scene {
  private leaving = false;

  constructor() {
    super('reveal');
  }

  create(data: MenuData): void {
    this.leaving = false;
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#000000');
    const size = height * 0.52;
    const crystal = this.add.image(0, 0, TEX.tech).setDisplaySize(size, size).setAlpha(0);
    const name = this.make.text({ text: 'TITAN DOOM', style: { fontFamily: FONT, fontSize: '170px', color: '#f1fbff', padding: { x: 20, y: 20 } } }, false);
    const morph = new GlitchMorph(this, wordTexture(this, 'reveal-word', name.width, name.height, (ctx) => ctx.drawImage(name.canvas, 0, 0)), size);
    name.destroy();
    const root = this.add.container(width / 2, height / 2, [crystal, morph.root]);
    this.input.on('pointerdown', () => this.leave(data, root, 350));

    this.time.delayedCall(BLACK, () => {
      if (this.leaving) return;
      titleReveal();
      this.tweens.add({ targets: root, scale: { from: 0.96, to: 1.05 }, duration: OUT_AT + OUT, ease: 'Sine.easeOut' });
      // The crystal starts as a black shape and lights up from inside.
      this.tweens.addCounter({
        from: 0, to: 1, duration: ICON_IN, ease: 'Sine.easeInOut',
        onUpdate: (tw) => {
          const k = tw.getValue() ?? 1;
          const c = Math.round(255 * k);
          crystal.setAlpha(Math.min(1, k * 2)).setTint(Phaser.Display.Color.GetColor(c, c, c));
        },
      });
      this.time.delayedCall(MORPH_AT, () => {
        if (this.leaving) return;
        crystal.setVisible(false);
        displayGlitch();
        morph.play('word', MORPH, () => undefined);
      });
      this.time.delayedCall(OUT_AT, () => this.leave(data, root, OUT));
    });
  }

  handleBack(): 'exit' | 'handled' {
    return 'exit';
  }

  private leave(data: MenuData, root: Phaser.GameObjects.Container, fade: number): void {
    if (this.leaving) return;
    this.leaving = true;
    // Skipped: take the sound down with the picture. Otherwise it is fading already.
    if (fade < OUT) samples.fadeStage(fade / 1000);
    this.tweens.add({ targets: root, alpha: 0, duration: fade, ease: 'Sine.easeIn', onComplete: () => this.scene.start('menu', { ...data, reveal: true }) });
  }
}
