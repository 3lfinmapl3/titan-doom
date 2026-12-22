/**
 * Brushed-metal plate button with hazard-stripe end caps and a glowing edge.
 * Plays a click on press. Drawn in code (scales cleanly to any size).
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { uiClick } from '../audio/sounds';

export interface MetalButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  accent?: number;
}

export class MetalButton extends Phaser.GameObjects.Container {
  /** Event emitted on a real press, just before the click handler runs. */
  static readonly PRESSED = 'pressed';

  private readonly plate: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly bw: number;
  private readonly bh: number;
  private readonly accent: number;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, onClick: () => void, opts: MetalButtonOptions = {}) {
    super(scene, x, y);
    this.bw = opts.width ?? 360;
    this.bh = opts.height ?? 84;
    this.accent = opts.accent ?? 0x38e8ff;
    this.plate = scene.add.graphics();
    this.label = scene.add.text(0, 0, text, { fontFamily: FONT, fontSize: `${opts.fontSize ?? 30}px`, color: '#e8f4ff' }).setOrigin(0.5);
    this.add([this.plate, this.label]);
    this.draw(false);

    this.setSize(this.bw, this.bh);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => this.draw(true));
    this.on('pointerout', () => this.draw(false));
    this.on('pointerup', () => {
      this.draw(false);
      uiClick();
      // Announced before the action runs, so listeners (the tutorial) hear it even if the action switches screens.
      this.emit(MetalButton.PRESSED);
      onClick();
    });
    scene.add.existing(this);
  }

  /** The button text (the tutorial finds buttons by it). */
  get caption(): string {
    return this.label.text;
  }

  /** The plate's rectangle on screen (works inside containers). */
  screenRect(): Phaser.Geom.Rectangle {
    const m = this.getWorldTransformMatrix();
    const sx = Math.hypot(m.a, m.b);
    const sy = Math.hypot(m.c, m.d);
    return new Phaser.Geom.Rectangle(m.tx - (this.bw * sx) / 2, m.ty - (this.bh * sy) / 2, this.bw * sx, this.bh * sy);
  }

  setLabel(text: string): this {
    this.label.setText(text);
    return this;
  }

  private draw(pressed: boolean): void {
    const w = this.bw;
    const h = this.bh;
    const g = this.plate;
    g.clear();
    g.fillStyle(pressed ? 0x2b3442 : 0x3c4656, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 8);
    g.fillStyle(0xffffff, 0.06).fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h * 0.35);
    // Hazard stripes on both ends (small buttons skip them to keep the label clear).
    for (const side of w >= 160 ? [-1, 1] : []) {
      const x0 = side < 0 ? -w / 2 + 6 : w / 2 - 34;
      g.fillStyle(0x111111, 1).fillRect(x0, -h / 2 + 8, 28, h - 16);
      g.fillStyle(0xffc21a, 1);
      for (let y = -h / 2 + 8; y < h / 2 - 8; y += 14) {
        g.fillTriangle(x0, y, x0 + 14, y, x0, y + 14);
        g.fillTriangle(x0 + 14, y, x0 + 28, y, x0 + 14, y + 14);
      }
    }
    g.lineStyle(3, this.accent, pressed ? 1 : 0.75).strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
  }
}
