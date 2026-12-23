/**
 * Hangar blast doors: two painted halves that slam shut over the screen
 * (before the results panel) or slide open (revealing a new screen).
 */
import Phaser from 'phaser';
import { doorClose, doorOpen } from '../audio/sounds';
import { TEX } from '../render/textures';

export class Doors {
  private readonly left: Phaser.GameObjects.Image;
  private readonly right: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene, depth: number) {
    this.left = scene.add.image(0, 0, TEX.doorLeft).setOrigin(1, 0).setDepth(depth).setScrollFactor(0);
    this.right = scene.add.image(0, 0, TEX.doorRight).setOrigin(0, 0).setDepth(depth).setScrollFactor(0);
    this.fit();
  }

  /** Closes the doors over `duration` ms, then calls `done`. */
  close(duration: number, done: () => void): void {
    const { width } = this.fit();
    const half = width / 2;
    doorClose(duration);
    this.left.x = 0;
    this.right.x = width;
    this.scene.tweens.add({ targets: this.left, x: half, duration, ease: 'Cubic.easeIn' });
    this.scene.tweens.add({
      targets: this.right, x: half, duration, ease: 'Cubic.easeIn',
      onComplete: () => {
        this.scene.cameras.main.shake(160, 0.006);
        done();
      },
    });
  }

  /** Starts shut and slides apart over `duration` ms, then removes itself. */
  open(duration: number, delay = 0, done?: () => void): void {
    const { width } = this.fit();
    const half = width / 2;
    this.left.x = half;
    this.right.x = half;
    doorOpen();
    this.scene.tweens.add({ targets: this.left, x: 0, duration, delay, ease: 'Cubic.easeInOut' });
    this.scene.tweens.add({
      targets: this.right, x: width, duration, delay, ease: 'Cubic.easeInOut',
      onComplete: () => {
        this.destroy();
        done?.();
      },
    });
  }

  destroy(): void {
    this.left.destroy();
    this.right.destroy();
  }

  /** Each half covers half the screen, full height. */
  private fit(): { width: number; height: number } {
    const { width, height } = this.scene.scale;
    this.left.setDisplaySize(width / 2 + 2, height);
    this.right.setDisplaySize(width / 2 + 2, height);
    return { width, height };
  }
}
