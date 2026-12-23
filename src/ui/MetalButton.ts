/**
 * The standard button: the painted gunmetal plate with a coloured light strip
 * in its groove. The plate is 9-sliced and scaled by height, so its bevelled
 * corners keep their shape on buttons of any size. Plays a click on press.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { uiClick } from '../audio/sounds';
import { TEX } from '../render/textures';

export interface MetalButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  accent?: number;
  /** Sound for the press, in place of the normal click. */
  sound?: () => void;
}

/** Size of assets/v1/button.png and the corner part that must not stretch. */
const ART = { w: 525, h: 168 };
const CORNER = { x: 80, y: 76 };
/** The groove around the face, as a share of the plate's drawn corner size. */
const GROOVE = { x: 36, y: 33, cut: 22 };

export class MetalButton extends Phaser.GameObjects.Container {
  /** Event emitted on a real press, just before the click handler runs. */
  static readonly PRESSED = 'pressed';

  private readonly plate: Phaser.GameObjects.NineSlice | Phaser.GameObjects.Image;
  private readonly strip: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly bw: number;
  private readonly bh: number;
  /** Art pixels to screen units. */
  private readonly k: number;
  private readonly accent: number;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, onClick: () => void, opts: MetalButtonOptions = {}) {
    super(scene, x, y);
    this.bw = opts.width ?? 360;
    this.bh = opts.height ?? 84;
    this.accent = opts.accent ?? 0x38e8ff;
    this.k = Math.min(this.bh / ART.h, this.bw / (CORNER.x * 2 + 8));
    this.plate = scene.renderer.type === Phaser.WEBGL
      ? scene.add.nineslice(0, 0, TEX.button, undefined, this.bw / this.k, this.bh / this.k, CORNER.x, CORNER.x, CORNER.y, CORNER.y).setScale(this.k)
      : scene.add.image(0, 0, TEX.button).setDisplaySize(this.bw, this.bh);
    this.strip = scene.add.graphics();
    this.label = scene.add.text(0, 0, text, { fontFamily: FONT, fontSize: `${opts.fontSize ?? 30}px`, color: '#eef6ff' }).setOrigin(0.5);
    this.label.setShadow(0, 2, '#05080d', 4, false, true);
    this.add([this.plate, this.strip, this.label]);
    this.fitLabel();
    this.draw(false);

    this.setSize(this.bw, this.bh);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => this.draw(true));
    this.on('pointerout', () => this.draw(false));
    this.on('pointerup', () => {
      this.draw(false);
      (opts.sound ?? uiClick)();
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
    this.fitLabel();
    return this;
  }

  /** Long captions shrink to stay on the face of the plate. */
  private fitLabel(): void {
    const room = this.bw - (GROOVE.x * 2 + 16) * this.k;
    this.label.setScale(Math.min(1, room / Math.max(1, this.label.width)));
  }

  private draw(pressed: boolean): void {
    const { k } = this;
    const x = this.bw / 2 - GROOVE.x * k;
    const y = this.bh / 2 - GROOVE.y * k;
    const c = GROOVE.cut * k;
    const pts = [
      [-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c],
    ].map(([px, py]) => new Phaser.Math.Vector2(px, py));
    const g = this.strip;
    g.clear();
    if (pressed) g.fillStyle(this.accent, 0.16).fillPoints(pts, true);
    g.lineStyle(7, this.accent, pressed ? 0.35 : 0.16).strokePoints(pts, true, true);
    g.lineStyle(2, this.accent, pressed ? 1 : 0.85).strokePoints(pts, true, true);
    this.plate.setTint(pressed ? 0xa8b0ba : 0xffffff);
    this.label.setY(pressed ? 2 : 0);
  }
}
