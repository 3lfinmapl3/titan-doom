/** The whole picture breaks up for a moment: torn bars, a colour slip and a crackle. For cuts that nobody saw coming. */
import Phaser from 'phaser';
import { displayGlitch } from '../audio/sounds';

const BARS = 26;
/** Seconds between two jumps. */
const JUMP = 1 / 24;
const COLORS = [0x4dff9a, 0x38e8ff, 0xff4d7a, 0xffffff, 0x000000] as const;

export class ScreenGlitch {
  readonly root: Phaser.GameObjects.Graphics;
  private next = 0;
  private on = false;

  constructor(private readonly scene: Phaser.Scene, depth: number) {
    this.root = scene.add.graphics().setDepth(depth).setVisible(false);
  }

  update(dt: number, on: boolean): void {
    if (on !== this.on) {
      this.on = on;
      this.root.setVisible(on);
      this.next = 0;
      if (on) displayGlitch();
    }
    if (!on || (this.next -= dt) > 0) return;
    this.next = JUMP;
    const { width, height } = this.scene.scale;
    const g = this.root.clear();
    g.fillStyle(0x000000, 0.25 + Math.random() * 0.4).fillRect(0, 0, width, height);
    for (let i = 0; i < BARS; i++) {
      const h = 2 + Math.random() ** 3 * height * 0.12;
      const w = width * (0.15 + Math.random());
      g.fillStyle(COLORS[Math.floor(Math.random() * COLORS.length)]!, 0.08 + Math.random() * 0.4);
      g.fillRect(Math.random() * width - w / 2, Math.random() * height, w, h);
    }
  }
}
