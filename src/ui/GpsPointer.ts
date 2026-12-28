/**
 * The yellow GPS arrow: sits near the edge of the screen in the direction of
 * the base, with the distance left. Two chevrons run ahead of it so it reads as
 * "this way" and not as one more thing to shoot at.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { clamp } from '../core/math';

const YELLOW = 0xffd23c;
const EDGE = 0x3a2404;
const MARGIN_X = 150;
const MARGIN_Y = 110;
const SIZE = 34;
const CHEVRONS = 2;
const RUN = 46;
/** World distance within which the base itself is on screen. */
const IN_SIGHT = 900;

export class GpsPointer {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private shown = 0;
  private clock = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth);
    this.label = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '28px', color: '#ffd23c' }).setOrigin(0.5).setDepth(depth).setStroke('#1a0f05', 6);
  }

  update(dt: number, on: boolean, bearing: number, distance: number, km: number | null, width: number, height: number): void {
    this.clock += dt;
    this.shown = clamp(this.shown + (on && distance > IN_SIGHT ? dt : -dt) * 2.5, 0, 1);
    this.g.clear();
    this.label.setAlpha(this.shown);
    if (this.shown === 0) return;
    const cos = Math.cos(bearing);
    const sin = Math.sin(bearing);
    // On an ellipse, so it glides round the screen without jumping at the corners.
    const x = width / 2 + cos * (width / 2 - MARGIN_X);
    const y = height / 2 + sin * (height / 2 - MARGIN_Y);
    const beat = 1 + Math.sin(this.clock * 5) * 0.06;
    this.arrow(x, y, cos, sin, SIZE * beat * (1.6 - 0.6 * this.shown), this.shown);
    for (let i = 0; i < CHEVRONS; i++) {
      const t = (this.clock * 1.3 + i / CHEVRONS) % 1;
      this.chevron(x + cos * (20 + t * RUN), y + sin * (20 + t * RUN), cos, sin, SIZE * 0.6, (1 - t) * this.shown);
    }
    this.label.setText(km === null ? '' : `BASE  ${km} KM`).setPosition(x - cos * 100, y - sin * 62);
  }

  private arrow(x: number, y: number, cos: number, sin: number, size: number, alpha: number): void {
    const at = (f: number, s: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + (cos * f - sin * s) * size, y + (sin * f + cos * s) * size);
    const shape = [at(1, 0), at(-0.75, 0.85), at(-0.35, 0), at(-0.75, -0.85)];
    this.g.fillStyle(YELLOW, alpha).fillPoints(shape, true);
    this.g.lineStyle(4, EDGE, alpha).strokePoints(shape, true, true);
  }

  private chevron(x: number, y: number, cos: number, sin: number, size: number, alpha: number): void {
    const at = (f: number, s: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + (cos * f - sin * s) * size, y + (sin * f + cos * s) * size);
    this.g.lineStyle(7, YELLOW, alpha * 0.8).strokePoints([at(-0.4, 0.8), at(0.4, 0), at(-0.4, -0.8)], false);
  }
}
