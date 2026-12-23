/**
 * Small battle readouts in the top-right corner: one neon icon per free revive
 * left, and the button that switches between the normal and the close view.
 */
import Phaser from 'phaser';
import { uiClick } from '../audio/sounds';
import { TEX } from '../render/textures';

const ICON = 44;

export class ReviveIcons {
  private icons: Phaser.GameObjects.Image[] = [];
  private x = 0;
  private y = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly depth: number) {}

  layout(right: number, y: number): void {
    this.x = right;
    this.y = y;
    this.icons.forEach((icon, i) => icon.setPosition(this.slot(i), y));
  }

  /** Shows `count` icons; one that was just used flares and fades. */
  set(count: number): void {
    while (this.icons.length > count) {
      const icon = this.icons.pop()!;
      this.scene.tweens.add({ targets: icon, scale: icon.scale * 2.2, alpha: 0, duration: 600, ease: 'Cubic.easeOut', onComplete: () => icon.destroy() });
    }
    while (this.icons.length < count) {
      const icon = this.scene.add.image(this.slot(this.icons.length), this.y, TEX.revive).setDisplaySize(ICON, ICON).setAlpha(0.72)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(this.depth);
      this.icons.push(icon);
    }
  }

  private slot(i: number): number {
    return this.x - ICON / 2 - i * (ICON + 6);
  }
}

export class ZoomButton {
  private readonly root: Phaser.GameObjects.Container;
  private readonly glass: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, depth: number, private readonly isClose: () => boolean, private readonly onToggle: () => void) {
    this.glass = scene.add.graphics();
    this.root = scene.add.container(0, 0, [this.glass]).setDepth(depth).setSize(84, 84).setInteractive({ useHandCursor: true });
    this.root.on('pointerup', () => this.toggle());
    this.draw();
  }

  layout(x: number, y: number): void {
    this.root.setPosition(x, y);
  }

  toggle(): void {
    uiClick();
    this.onToggle();
    this.draw();
  }

  /** A magnifier with + (go closer) or - (back out). */
  private draw(): void {
    const close = this.isClose();
    const g = this.glass;
    const color = close ? 0xffc21a : 0xd8ecff;
    g.clear();
    g.fillStyle(0x060b14, 0.5).fillCircle(0, 0, 34);
    g.lineStyle(2, color, 0.5).strokeCircle(0, 0, 34);
    g.lineStyle(4, color, 0.95).strokeCircle(-4, -4, 13);
    g.lineBetween(6, 6, 16, 16);
    g.lineStyle(3, color, 0.95).lineBetween(-10, -4, 2, -4);
    if (!close) g.lineBetween(-4, -10, -4, 2);
  }
}
