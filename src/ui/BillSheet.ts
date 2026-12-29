/** Barrow's bill at the end: everything the player hit, the total, a line through it, and the note by hand. */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { billed, medalSlam } from '../audio/sounds';
import type { Bill } from '../story/Bill';
import { BILL_END, BILL_ROW_SECONDS } from '../story/HangarVisit';

const W = 620;
const ROW = 50;
const PAPER = 0xf0dcae;
const INK = '#3a2614';
const PEN = '#b3361c';
const MOST = 9;

export const billRows = (bill: Bill): number => rowsOf(bill).length;

function rowsOf(bill: Bill): [string, string][] {
  const rows = bill.summary.slice(0, MOST - 1).map((l): [string, string] => [l.count > 1 ? `${l.label}  x${l.count}` : l.label, String(l.price)]);
  return [...rows, ['SOUP', 'FREE']];
}

export class BillSheet {
  readonly root: Phaser.GameObjects.Container;

  constructor(private readonly scene: Phaser.Scene, bill: Bill, x: number, depth: number) {
    const rows = rowsOf(bill);
    const h = 230 + rows.length * ROW + (bill.knocks > 0 ? 150 : 190);
    const { height } = scene.scale;
    const g = scene.add.graphics();
    this.root = scene.add.container(x, height / 2, [g]).setDepth(depth).setAngle(-1.6);
    const top = -h / 2;
    const text = (tx: number, y: number, s: string, size: number, color = INK): Phaser.GameObjects.Text =>
      scene.add.text(tx, y, s, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0, 0.5);
    const show = (at: number, items: Phaser.GameObjects.GameObject[], sound?: () => void): void => {
      this.root.add(items);
      items.forEach((o) => (o as Phaser.GameObjects.Text).setAlpha(0));
      scene.time.delayedCall(at * 1000, () => {
        if (!this.root.active) return;
        sound?.();
        scene.tweens.add({ targets: items, alpha: 1, duration: 120 });
      });
    };
    // Unrolls from the top.
    scene.tweens.addCounter({
      from: 0, to: 1, duration: 420, ease: 'Cubic.easeOut',
      onUpdate: (t) => {
        if (g.active) this.paper(g, top, h * (t.getValue() ?? 1));
      },
    });
    show(0.2, [text(-W / 2 + 44, top + 62, "BARROW'S REPAIRS", 34), text(-W / 2 + 44, top + 104, 'NO REFUNDS', 19)]);
    rows.forEach(([label, price], i) => {
      const y = top + 164 + i * ROW;
      show((i + 1) * BILL_ROW_SECONDS, [text(-W / 2 + 44, y, label, 26), text(W / 2 - 44, y, price, 26).setOrigin(1, 0.5)], billed);
    });
    const end = rows.length * BILL_ROW_SECONDS;
    const y = top + 190 + rows.length * ROW;
    const total = text(W / 2 - 44, y, String(bill.total), 36).setOrigin(1, 0.5);
    const rule = scene.add.rectangle(0, y - 32, W - 88, 3, 0x3a2614);
    show(end + BILL_END.total, [rule, text(-W / 2 + 44, y, 'TOTAL', 36), total]);
    const strike = scene.add.rectangle(W / 2 - 44 - total.width - 14, y + 4, total.width + 28, 6, 0xb3361c).setOrigin(0, 0.5).setAngle(-5).setScale(0, 1);
    this.root.add(strike);
    scene.time.delayedCall((end + BILL_END.strike) * 1000, () => scene.tweens.add({ targets: strike, scaleX: 1, duration: 200 }));
    const paid = text(0, y + (bill.knocks > 0 ? 86 : 106), bill.knocks > 0 ? 'PAID IN FULL.\nA DEAL IS A DEAL.' : 'NOT A SCRATCH.\nCOMPLIMENTARY\nBOWL OF SOUP.', 34, PEN).setOrigin(0.5).setAlign('center').setAngle(-6);
    show(end + BILL_END.paid, [paid], medalSlam);
    // A long bill still fits on a short screen.
    this.root.setScale(Math.min(1, (height - 60) / h));
  }

  leave(): void {
    this.scene.tweens.add({ targets: this.root, y: -900, duration: 420, ease: 'Cubic.easeIn', onComplete: () => this.root.destroy() });
  }

  private paper(g: Phaser.GameObjects.Graphics, top: number, h: number): void {
    g.clear();
    g.fillStyle(0x000000, 0.4).fillRect(-W / 2 + 12, top + 14, W, h);
    g.fillStyle(PAPER, 1).fillRect(-W / 2, top, W, h);
    g.fillStyle(0xc9ae78, 0.5).fillRect(-W / 2, top, 16, h).fillRect(W / 2 - 16, top, 16, h).fillRect(-W / 2, top + h - 12, W, 12);
  }
}
