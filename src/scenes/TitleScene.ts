/**
 * Studio title card and asset loading. On plain black, the Elfinmaple logo
 * fades in with PRESENTS beneath it and stays, breathing slowly, for as long
 * as the rest of the game takes to load. Then it fades out slowly and the
 * game's own title follows. A tap
 * skips the wait (but never the loading). Browsers keep sound off until the
 * first tap, so there the card ends on TAP TO CONTINUE.
 */
import Phaser from 'phaser';
import { ALIENS, type AlienId } from '../config/aliens';
import { FONT } from '../config/display';
import { SHIP_ORDER } from '../config/ships';
import { audio } from '../audio/AudioEngine';
import { music } from '../audio/Music';
import { samples } from '../audio/Samples';
import { studioChime } from '../audio/sounds';
import { generateTextures, preloadAssets, TEX } from '../render/textures';
import type { MenuData } from '../ui/screen';

const FADE_IN = 1800;
/** The logo stays at least this long after fading in. */
const HOLD = 2600;
const FADE_OUT = 1800;

export class TitleScene extends Phaser.Scene {
  private loaded = false;
  private held = false;
  private leaving = false;
  private tapped = false;
  private prompt!: Phaser.GameObjects.Text;

  constructor() {
    super('title');
  }

  create(data: MenuData): void {
    this.loaded = false;
    this.held = false;
    this.leaving = false;
    this.tapped = false;
    const { width, height } = this.scale;
    const cx = width / 2;
    this.cameras.main.setBackgroundColor('#000000');
    const logo = this.add.image(cx, height / 2 - 70, TEX.studioLogo).setAlpha(0).setScale(0.95);
    const presents = this.add.text(cx, height / 2 + 120, 'P R E S E N T S', {
      fontFamily: FONT, fontSize: '30px', color: '#c9d3de',
    }).setOrigin(0.5).setAlpha(0);
    this.prompt = this.add.text(cx, height / 2 + 190, 'TAP TO CONTINUE', { fontFamily: FONT, fontSize: '22px', color: '#8fa0b3' }).setOrigin(0.5).setAlpha(0);

    this.tweens.add({ targets: logo, alpha: 1, duration: FADE_IN, ease: 'Sine.easeInOut', onStart: () => studioChime() });
    this.tweens.add({ targets: logo, scale: 1, duration: 3200, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
    this.tweens.add({ targets: presents, alpha: 1, duration: 700, delay: FADE_IN * 0.6 });
    this.time.delayedCall(FADE_IN + HOLD, () => {
      this.held = true;
      this.tryLeave(data, [logo, presents]);
    });

    // Load the game under the logo.
    this.load.once('complete', async () => {
      generateTextures(this);
      await sounds;
      try {
        await document.fonts.load(`32px "${FONT}"`);
      } catch {
        /* fall back to the default font */
      }
      this.loaded = true;
      this.tryLeave(data, [logo, presents]);
    });
    const sounds = samples.load();
    music.preloadMenu();
    preloadAssets(this, SHIP_ORDER, Object.keys(ALIENS) as AlienId[]);
    this.load.start();

    this.input.on('pointerdown', () => {
      this.held = true;
      this.tapped = true;
      this.tryLeave(data, [logo, presents]);
    });
  }

  handleBack(): 'exit' | 'handled' {
    return 'exit';
  }

  private tryLeave(data: MenuData, items: Phaser.GameObjects.GameObject[]): void {
    if (!this.loaded || !this.held || this.leaving) return;
    if (!audio.running && !this.tapped) {
      this.tweens.add({ targets: this.prompt, alpha: { from: 0, to: 1 }, duration: 900, yoyo: true, repeat: -1, hold: 500 });
      return;
    }
    this.leaving = true;
    this.tweens.killTweensOf(this.prompt);
    this.tweens.add({
      targets: [...items, this.prompt], alpha: 0, duration: FADE_OUT, ease: 'Sine.easeInOut',
      onComplete: () => this.scene.start('reveal', data),
    });
  }
}
