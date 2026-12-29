/** The hangar as Barrow's ship monitor sees it: a small green name, a blinking dot, scan lines, and a slow pan of its own. */
import Phaser from 'phaser';
import { FONT } from '../config/display';

const GREEN = 0x4dff9a;
const LINE_GAP = 5;
/** Seconds for one pan there and back. */
const PAN = 26;

export class ShipMonitor {
  readonly parts: Phaser.GameObjects.GameObject[];
  private readonly name: Phaser.GameObjects.Text;
  private readonly dot: Phaser.GameObjects.Arc;
  private clock = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    const { width, height } = scene.scale;
    const g = scene.add.graphics();
    g.fillStyle(0x0a2a1a, 0.16).fillRect(0, 0, width, height);
    g.fillStyle(0x000000, 0.2);
    for (let y = 0; y < height; y += LINE_GAP) g.fillRect(0, y, width, 2);
    this.name = scene.add.text(width - 60, 52, "BARROW'S SHIP MONITOR", { fontFamily: FONT, fontSize: '24px', color: '#4dff9a' }).setOrigin(1, 0.5);
    this.dot = scene.add.circle(width - 84 - this.name.width, 51, 8, GREEN);
    this.parts = [g, this.name, this.dot];
    for (const p of this.parts) (p as Phaser.GameObjects.Graphics).setDepth(depth).setVisible(false);
  }

  /** Where it looks, -1..1, like the pilot's eyes. */
  get pan(): { x: number; y: number } {
    return { x: Math.sin((this.clock / PAN) * Math.PI * 2) * 0.8, y: 0.1 };
  }

  update(dt: number, on: boolean): void {
    if (on) this.clock += dt;
    for (const p of this.parts) (p as Phaser.GameObjects.Graphics).setVisible(on);
    this.dot.setAlpha(this.clock % 2 < 1 ? 1 : 0.15);
  }
}
