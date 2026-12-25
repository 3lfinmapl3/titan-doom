/**
 * Immediate-mode drawing for painted scenes: call `draw` for everything in the
 * picture, back to front, every frame. Images are reused between frames, so
 * nothing is created once a scene is running.
 */
import Phaser from 'phaser';

export interface Brush {
  w: number;
  h: number;
  angle?: number;
  tint?: number;
  alpha?: number;
  /** Light instead of paint: adds to what is behind it. */
  glow?: boolean;
  originX?: number;
  originY?: number;
}

export class Easel {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private used = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly depth: number) {}

  begin(): void {
    this.used = 0;
  }

  draw(key: string, x: number, y: number, b: Brush): void {
    const alpha = b.alpha ?? 1;
    if (alpha <= 0.004 || b.w === 0 || b.h === 0) return;
    let img = this.images[this.used];
    if (!img) {
      img = this.scene.add.image(0, 0, key).setDepth(this.depth);
      this.images.push(img);
    }
    this.used++;
    img.setTexture(key).setOrigin(b.originX ?? 0.5, b.originY ?? 0.5).setPosition(x, y).setDisplaySize(b.w, b.h)
      .setRotation(b.angle ?? 0).setTint(b.tint ?? 0xffffff).setAlpha(alpha)
      .setBlendMode(b.glow ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setVisible(true);
  }

  end(): void {
    for (let i = this.used; i < this.images.length; i++) this.images[i]!.setVisible(false);
  }

  destroy(): void {
    this.images.forEach((img) => img.destroy());
    this.images.length = 0;
  }
}
