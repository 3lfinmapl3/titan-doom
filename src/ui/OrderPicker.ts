/** Three orders to choose one from, above LAUNCH. The picked one is lit. */
import Phaser from 'phaser';
import { uiClick } from '../audio/sounds';
import { COLORS } from '../config/display';
import { orderById } from '../config/orders';
import { text } from './screen';

const ROW = 58;
export const ORDERS_HEIGHT = ROW * 3 + 40;

export class OrderPicker {
  private readonly rows: { id: string; g: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; pay: Phaser.GameObjects.Text }[];

  /** `x`, `y` is the top left corner. */
  constructor(scene: Phaser.Scene, private readonly x: number, private readonly y: number, private readonly width: number, offer: readonly string[], private picked: string, onPick: (id: string) => void) {
    text(scene, x, y, 'PICK AN ORDER', 18, COLORS.uiDim);
    this.rows = offer.flatMap((id, i) => {
      const order = orderById(id);
      if (!order) return [];
      const top = this.top(i);
      const g = scene.add.graphics();
      const label = text(scene, x + 52, top + 25, order.text, 21).setOrigin(0, 0.5);
      const pay = text(scene, x + width - 18, top + 25, `+${order.exp} EXP`, 21, COLORS.comm).setOrigin(1, 0.5);
      scene.add.zone(x, top - 4, width, ROW).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        if (this.picked === id) return;
        uiClick();
        this.picked = id;
        onPick(id);
        this.draw();
      });
      return [{ id, g, label, pay }];
    });
    this.draw();
  }

  private top(i: number): number {
    return this.y + 34 + i * ROW;
  }

  private draw(): void {
    this.rows.forEach(({ id, g, label, pay }, i) => {
      const on = id === this.picked;
      const top = this.top(i);
      g.clear().fillStyle(on ? 0x2a2208 : 0x060b14, on ? 0.92 : 0.7).fillRoundedRect(this.x, top, this.width, ROW - 8, 10);
      g.lineStyle(2, on ? 0xffc21a : 0x38e8ff, on ? 1 : 0.28).strokeRoundedRect(this.x, top, this.width, ROW - 8, 10);
      g.lineStyle(2, on ? 0xffc21a : 0x7f9bbd, 0.9).strokeCircle(this.x + 27, top + 25, 9);
      if (on) g.fillStyle(0xffc21a, 1).fillCircle(this.x + 27, top + 25, 5);
      label.setAlpha(on ? 1 : 0.7);
      pay.setAlpha(on ? 1 : 0.6);
    });
  }
}
