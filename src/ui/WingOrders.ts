/** The two orders for Barrow, beside FIRE: stay with me, or charge in. The one that counts is lit; a ring points them out the first time. */
import Phaser from 'phaser';
import { uiClick } from '../audio/sounds';
import { FONT } from '../config/display';
import type { WingOrder } from '../sim/types';
import { pulse } from './pulse';

const RADIUS = 66;
const AMBER = 0xffa02e;
/** From the middle of FIRE. */
const PLACES: Readonly<Record<WingOrder, { x: number; y: number; label: string }>> = {
  with: { x: -196, y: 112, label: 'WITH\nME' }, on: { x: -212, y: -92, label: 'ON\nTHEM' },
};

export class WingOrders {
  private readonly buttons: Record<WingOrder, { root: Phaser.GameObjects.Container; ring: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text }>;
  private readonly hint: Phaser.GameObjects.Graphics;
  private shown = 0;
  private clock = 0;

  constructor(scene: Phaser.Scene, depth: number, onOrder: (order: WingOrder) => void) {
    const make = (order: WingOrder) => {
      const ring = scene.add.graphics();
      const label = scene.add.text(0, 0, PLACES[order].label, { fontFamily: FONT, fontSize: '21px', color: '#ffe9d0', align: 'center' }).setOrigin(0.5);
      const root = scene.add.container(0, 0, [ring, label]).setDepth(depth).setVisible(false);
      root.setInteractive(new Phaser.Geom.Circle(0, 0, RADIUS * 1.25), Phaser.Geom.Circle.Contains);
      root.on('pointerdown', () => {
        uiClick();
        onOrder(order);
      });
      return { root, ring, label };
    };
    this.buttons = { with: make('with'), on: make('on') };
    this.hint = scene.add.graphics().setDepth(depth);
  }

  update(dt: number, orders: { now: WingOrder; hint: boolean } | null, fire: { x: number; y: number }): void {
    this.clock += dt;
    this.shown = Phaser.Math.Clamp(this.shown + (orders ? dt : -dt) * 4, 0, 1);
    for (const order of ['with', 'on'] as const) {
      const { root, ring, label } = this.buttons[order];
      const { x, y } = PLACES[order];
      root.setVisible(this.shown > 0).setAlpha(this.shown).setPosition(fire.x + x + (1 - this.shown) * 120, fire.y + y);
      const lit = orders?.now === order;
      ring.clear().fillStyle(lit ? 0x5a3208 : 0x10141c, 0.62).fillCircle(0, 0, RADIUS);
      ring.lineStyle(lit ? 6 : 3, AMBER, lit ? 0.95 : 0.4).strokeCircle(0, 0, RADIUS);
      label.setAlpha(lit ? 1 : 0.7);
    }
    const { root } = this.buttons.on;
    this.hint.clear();
    if (orders?.hint) pulse(this.hint, root.x, root.y, RADIUS + 12, this.clock);
  }
}
