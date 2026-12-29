/** The world through the pilot's own visor: the rim of the helmet, which lags a little behind where they look, and the flicker of it waking up. */
import Phaser from 'phaser';
import { TEX } from '../render/textures';

/** The rim stands this much over the screen's edge, so looking around never shows its end. */
const OVER = 1.05;
const SWAY = { x: 26, y: 16 } as const;

export class HelmetView {
  readonly parts: Phaser.GameObjects.GameObject[];
  private readonly rim: Phaser.GameObjects.Image;
  private readonly dark: Phaser.GameObjects.Rectangle;
  private readonly sheen: Phaser.GameObjects.Rectangle;

  constructor(private readonly scene: Phaser.Scene, depth: number) {
    const { width, height } = scene.scale;
    this.dark = scene.add.rectangle(0, 0, width, height, 0x000000).setOrigin(0).setDepth(depth);
    this.sheen = scene.add.rectangle(0, 0, width, height, 0x7fe9ff).setOrigin(0).setDepth(depth).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.rim = scene.add.image(width / 2, height / 2, TEX.helmet).setDisplaySize(width * OVER, height * OVER).setDepth(depth + 1).setAlpha(0);
    this.parts = [this.dark, this.sheen, this.rim];
  }

  update(x: number, y: number): void {
    const { width, height } = this.scene.scale;
    this.rim.setPosition(width / 2 + x * SWAY.x, height / 2 + y * SWAY.y);
  }

  /** Dead, a flash, dead again, then all there. */
  wake(): void {
    const { scene } = this;
    scene.tweens.killTweensOf(this.dark);
    scene.tweens.chain({
      targets: this.dark,
      tweens: [{ alpha: 0.55, duration: 60 }, { alpha: 1, duration: 90 }, { alpha: 1, duration: 260 }, { alpha: 0.3, duration: 50 }, { alpha: 0.9, duration: 120 }, { alpha: 0, duration: 700, ease: 'Sine.easeOut' }],
    });
    scene.tweens.add({ targets: this.sheen, alpha: { from: 0.22, to: 0 }, duration: 900, delay: 480 });
    scene.tweens.add({ targets: this.rim, alpha: 1, duration: 500, delay: 300 });
  }

  /** To black, or back from it. `rim`: false when nobody wears it. */
  fade(to: number, ms: number, rim = true): void {
    this.scene.tweens.killTweensOf(this.dark);
    this.scene.tweens.add({ targets: this.dark, alpha: to, duration: ms, ease: 'Sine.easeInOut' });
    this.scene.tweens.add({ targets: this.rim, alpha: rim ? 1 - to : 0, duration: ms });
  }
}
