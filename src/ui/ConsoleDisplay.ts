/**
 * The wall-sized console behind the blast doors. It fills the door frame, so
 * opening the doors reveals it as the next screen. Content goes into `body`,
 * a container centred on the glass; `boot()` switches the screen on.
 */
import Phaser from 'phaser';
import { displayOn } from '../audio/sounds';
import { TEX } from '../render/textures';
import { CONSOLE_SLICE as SLICE, clipRows, glassOutline, rowSpans, type Pt } from './consoleGlass';
import { Typewriter, type TypeLine } from './retroText';

/** Frame thickness content has to stay clear of, in art pixels. */
const FRAME = { x: 154, top: 148, bottom: 146 };
const SCANLINE_GAP = 5;
/** The layout is drawn for this much glass and scaled down on smaller screens. */
export const CONSOLE_W = 1600;
export const CONSOLE_H = 780;

export class ConsoleDisplay {
  readonly body: Phaser.GameObjects.Container;
  private readonly root: Phaser.GameObjects.Container;
  private readonly glass: Phaser.GameObjects.Graphics;
  private readonly outline: Pt[];
  private readonly typer: Typewriter;
  private readonly lines: TypeLine[] = [];

  constructor(private readonly scene: Phaser.Scene, depth: number, private readonly tint = 0x2fd6a4) {
    const { width, height } = scene.scale;
    this.typer = new Typewriter(scene);
    const nineSlice = scene.renderer.type === Phaser.WEBGL;
    this.outline = glassOutline(width, height, nineSlice);
    const frame = nineSlice
      ? scene.add.nineslice(width / 2, height / 2, TEX.console, undefined, width, height, SLICE.x, SLICE.x, SLICE.y, SLICE.y)
      : scene.add.image(width / 2, height / 2, TEX.console).setDisplaySize(width, height);
    const blocker = scene.add.zone(width / 2, height / 2, width, height).setInteractive();
    this.glass = scene.add.graphics();
    const w = width - FRAME.x * 2;
    const h = height - FRAME.top - FRAME.bottom;
    const k = Math.min(1, w / (CONSOLE_W + 20), h / CONSOLE_H);
    this.body = scene.add.container(width / 2, FRAME.top + h / 2).setScale(k).setAlpha(0);
    this.root = scene.add.container(0, 0, [frame, blocker, this.glass, this.body]).setDepth(depth);
  }

  /** Adds an object to the screen. */
  add<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.body.add(o);
    return o;
  }

  /** Adds text that types itself out when the console boots. */
  type(label: Phaser.GameObjects.Text): Phaser.GameObjects.Text {
    this.lines.push({ label, text: label.text });
    label.setText('');
    return this.add(label);
  }

  /** Power-on: a bright line opens into the full picture, then the text types out. */
  boot(done?: () => void): void {
    displayOn();
    this.scene.tweens.addCounter({
      from: 0, to: 1, duration: 420, ease: 'Cubic.easeOut',
      onUpdate: (t) => {
        if (!this.glass.active) return;
        this.drawGlass(t.getValue() ?? 1);
      },
      onComplete: () => {
        if (!this.root.active) return;
        this.scene.tweens.add({ targets: this.body, alpha: 1, duration: 200 });
        this.typer.type(this.lines, 260, done);
      },
    });
  }

  /** Tint and scanlines, clipped to the painted glass; `k` 0-1 is how far the picture has opened. */
  private drawGlass(k: number): void {
    const ys = this.outline.map((p) => p.y);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const cy = (top + bottom) / 2;
    const half = Math.max(2, ((bottom - top) / 2) * k);
    const shape = k >= 1 ? this.outline : clipRows(this.outline, cy - half, cy + half);
    const g = this.glass;
    g.clear();
    g.fillStyle(0x031012, 0.55 * k).fillPoints(shape as Phaser.Math.Vector2[], true);
    g.fillStyle(this.tint, 0.05 + 0.5 * (1 - k)).fillPoints(shape as Phaser.Math.Vector2[], true);
    g.lineStyle(1, this.tint, 0.09);
    for (let y = cy - half + 0.5; y < cy + half; y += SCANLINE_GAP) {
      for (const [from, to] of rowSpans(this.outline, y)) g.lineBetween(from, y, to, y);
    }
  }

  destroy(): void {
    this.typer.stop();
    this.root.destroy();
  }
}
