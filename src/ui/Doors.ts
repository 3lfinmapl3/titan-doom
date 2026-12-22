/**
 * Hangar blast doors that slam shut over the screen before the results
 * panel. Drawn in code for now; Milestone 3 swaps in the door artwork.
 */
import Phaser from 'phaser';

export class Doors {
  private readonly left: Phaser.GameObjects.Graphics;
  private readonly right: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene, depth: number) {
    this.left = scene.add.graphics().setDepth(depth);
    this.right = scene.add.graphics().setDepth(depth);
  }

  /** Closes the doors over `duration` ms, then calls `done`. */
  close(duration: number, done: () => void): void {
    const { width, height } = this.scene.scale;
    const half = width / 2;
    this.paint(this.left, half, height, 1);
    this.paint(this.right, half, height, -1);
    this.left.setPosition(-half, 0);
    this.right.setPosition(width, 0);
    this.scene.tweens.add({ targets: this.left, x: 0, duration, ease: 'Cubic.easeIn' });
    this.scene.tweens.add({
      targets: this.right, x: half, duration, ease: 'Cubic.easeIn',
      onComplete: () => {
        this.scene.cameras.main.shake(160, 0.006);
        done();
      },
    });
  }

  destroy(): void {
    this.left.destroy();
    this.right.destroy();
  }

  private paint(g: Phaser.GameObjects.Graphics, w: number, h: number, side: 1 | -1): void {
    g.clear();
    g.fillStyle(0x2a313c, 1).fillRect(0, 0, w, h);
    // Panels and rivets.
    for (let y = 60; y < h; y += 180) {
      g.lineStyle(3, 0x1a1f27, 1).lineBetween(0, y, w, y);
      for (let x = 30; x < w; x += 90) g.fillStyle(0x5a6574, 1).fillCircle(x, y + 14, 4);
    }
    g.fillStyle(0xffffff, 0.05).fillRect(0, 0, w, h * 0.4);
    // Hazard stripe along the meeting edge.
    const edge = side === 1 ? w - 60 : 0;
    g.fillStyle(0x111111, 1).fillRect(edge, 0, 60, h);
    g.fillStyle(0xffc21a, 1);
    for (let y = -60; y < h; y += 60) g.fillTriangle(edge, y, edge + 60, y + 30, edge, y + 60);
    g.fillStyle(0xff3b3b, 1).fillCircle(side === 1 ? w - 90 : 90, h / 2, 10);
  }
}
