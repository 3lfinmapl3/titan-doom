/** Barrow's bill during the flight: every new line slides in under the hull bar, stays a moment, and is gone. */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import type { Bill } from '../story/Bill';

const X = 40;
const Y = 112;
const ROW = 46;
const STAY = 2600;
const PAPER = '#ffe0a8';

export class BillTicker {
  private shown = 0;
  private rows: Phaser.GameObjects.Text[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly bill: Bill, private readonly depth: number) {
    // Another try goes on with the old bill: only what is new slides in.
    this.shown = bill.lines.length;
  }

  update(): void {
    while (this.shown < this.bill.lines.length) this.add(this.bill.lines[this.shown++]!);
  }

  private add({ label, price }: { label: string; price: number }): void {
    const row = this.scene.add.text(X - 60, Y, `${label}   ${price}`, { fontFamily: FONT, fontSize: '26px', color: PAPER, backgroundColor: '#1a1008cc', padding: { x: 14, y: 7 } })
      .setDepth(this.depth).setAlpha(0);
    // The newest is on top.
    this.rows.forEach((r, i) => this.scene.tweens.add({ targets: r, y: Y + (this.rows.length - i) * ROW, duration: 160 }));
    this.rows.push(row);
    this.scene.tweens.add({ targets: row, x: X, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: row, alpha: 0, duration: 400, delay: STAY,
      onComplete: () => {
        this.rows = this.rows.filter((r) => r !== row);
        row.destroy();
      },
    });
  }
}
