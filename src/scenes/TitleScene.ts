/**
 * Studio title card and asset loading. On plain black, the Elfinmaple logo
 * fades in with PRESENTS beneath it and a thin loading bar under that, while
 * the rest of the game's art loads. Once loading is done and the logo has had
 * its moment, everything fades out and the game's own title follows. A tap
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
const FADE_OUT = 1100;
const BAR_W = 520;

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
    const barY = height / 2 + 190;
    const track = this.add.rectangle(cx, barY, BAR_W, 4, 0x2a2f38).setAlpha(0);
    const bar = this.add.rectangle(cx - BAR_W / 2, barY, 1, 4, 0xd63a3a).setOrigin(0, 0.5).setAlpha(0);

    this.prompt = this.add.text(cx, barY, 'TAP TO CONTINUE', { fontFamily: FONT, fontSize: '22px', color: '#8fa0b3' }).setOrigin(0.5).setAlpha(0);

    this.tweens.add({ targets: logo, alpha: 1, duration: FADE_IN, ease: 'Sine.easeInOut', onStart: () => studioChime() });
    this.tweens.add({ targets: [presents, track, bar], alpha: 1, duration: 700, delay: FADE_IN * 0.6 });
    this.time.delayedCall(FADE_IN + HOLD, () => {
      this.held = true;
      this.tryLeave(data, [logo, presents, track, bar]);
    });

    // Load the game under the logo.
    this.load.on('progress', (p: number) => bar.setSize(Math.max(1, BAR_W * p), 4));
    this.load.once('complete', async () => {
      generateTextures(this);
      await sounds;
      try {
        await document.fonts.load(`32px "${FONT}"`);
      } catch {
        /* fall back to the default font */
      }
      this.loaded = true;
      this.tweens.add({ targets: [track, bar], alpha: 0, duration: 400 });
      this.tryLeave(data, [logo, presents, track, bar]);
    });
    const sounds = samples.load();
    music.preloadMenu(data.profile.settings.menuSong);
    preloadAssets(this, SHIP_ORDER, Object.keys(ALIENS) as AlienId[]);
    this.load.start();

    this.input.on('pointerdown', () => {
      this.held = true;
      this.tapped = true;
      this.tryLeave(data, [logo, presents, track, bar]);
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
