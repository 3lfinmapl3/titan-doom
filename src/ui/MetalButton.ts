/**
 * The standard button: the painted gunmetal plate with a coloured light strip
 * in its groove. The plate is 9-sliced and scaled by height, so its bevelled
 * corners keep their shape on buttons of any size. Plays a click on press.
 *
 * `buy`: the player can afford what it sells. It turns gold, breathes, and a
 * shine passes over it now and then.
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
  buy?: boolean;
  /** Sound for the press, in place of the normal click. */
  sound?: () => void;
}

/** Size of assets/v1/button.png and the corner part that must not stretch. */
const ART = { w: 525, h: 168 };
const CORNER = { x: 80, y: 76 };
/** The groove around the face, as a share of the plate's drawn corner size. */
const GROOVE = { x: 36, y: 33, cut: 22 };
const GOLD = 0xffc21a;
/** One pass of the shine and the wait until the next. */
const SHINE = { ms: 900, wait: 2300 };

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
    this.accent = opts.buy ? GOLD : opts.accent ?? 0x38e8ff;
    this.k = Math.min(this.bh / ART.h, this.bw / (CORNER.x * 2 + 8));
    this.plate = scene.renderer.type === Phaser.WEBGL
      ? scene.add.nineslice(0, 0, TEX.button, undefined, this.bw / this.k, this.bh / this.k, CORNER.x, CORNER.x, CORNER.y, CORNER.y).setScale(this.k)
      : scene.add.image(0, 0, TEX.button).setDisplaySize(this.bw, this.bh);
    this.strip = scene.add.graphics();
    this.label = scene.add.text(0, 0, text, { fontFamily: FONT, fontSize: `${opts.fontSize ?? 30}px`, color: '#eef6ff' }).setOrigin(0.5);
    this.label.setShadow(0, 2, '#05080d', 4, false, true);
    this.add([this.plate, this.strip, this.label]);
    if (opts.buy) this.invite();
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

  private invite(): void {
    const { scene, bw, bh, k } = this;
    const glow = scene.add.image(0, 0, TEX.glow).setTint(GOLD).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(bw * 1.35, bh * 2.5).setAlpha(0.2);
    this.addAt(glow, 0);
    this.label.setColor('#fff3cf').setShadow(0, 0, '#ffae00', 14, false, true);
    const face = scene.add.rectangle(0, 0, bw - GROOVE.x * 2 * k, bh - GROOVE.y * 2 * k, GOLD, 0.16).setBlendMode(Phaser.BlendModes.ADD);
    const shine = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.addAt(face, 2);
    this.add(shine);
    const x = bw / 2 - GROOVE.x * k;
    const y = bh / 2 - GROOVE.y * k;
    const band = Math.min(70, bw * 0.16);
    const at = (v: number) => Phaser.Math.Clamp(v, -x, x);
    const tweens = [
      scene.tweens.add({ targets: glow, alpha: 0.42, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
      scene.tweens.addCounter({
        from: -x - band - y, to: x + band + y, duration: SHINE.ms, repeat: -1, repeatDelay: SHINE.wait, delay: Math.random() * SHINE.wait,
        onUpdate: (t) => {
          const c = t.getValue() ?? 0;
          shine.clear();
          for (const [half, alpha] of [[band, 0.12], [band * 0.45, 0.28]] as const) {
            shine.fillStyle(0xfff0c0, alpha).fillPoints([
              new Phaser.Math.Vector2(at(c - half + y), -y), new Phaser.Math.Vector2(at(c + half + y), -y),
              new Phaser.Math.Vector2(at(c + half - y), y), new Phaser.Math.Vector2(at(c - half - y), y),
            ], true);
          }
        },
      }),
    ];
    this.once(Phaser.GameObjects.Events.DESTROY, () => tweens.forEach((t) => t.remove()));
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
    this.plate.setTint(pressed ? 0xa8b0ba : this.accent === GOLD ? 0xfff0d0 : 0xffffff);
    this.label.setY(pressed ? 2 : 0);
  }
}
