/**
 * Barrow's translator: a scratched, yellow-green panel. What the Wreckers say
 * comes as signs, scratched one after the other, and each flickers and turns
 * into a letter a moment later. What the pilot says to them turns the other way.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { ROW, rows } from './scratch';

const SICKLY = 0xc8f03c;
export const SCRATCH_SIZE = { width: 1000, height: 212 } as const;
/** A letter's cell. */
const CELL = { width: 38, height: 62 } as const;
/** Seconds a sign stands before it turns, and flickers while it does. */
export const TURN_AFTER = 0.7;
const MOST = 60;

/** The same letter is always the same sign: a few scratches between nine points. */
function sign(ch: string): readonly (readonly [number, number, number, number])[] {
  let seed = ch.charCodeAt(0) * 7919;
  const next = (n: number): number => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  const strokes: [number, number, number, number][] = [];
  let [x, y] = [next(3), next(3)];
  for (let i = 0; i < 3 + next(3); i++) {
    const to = [next(3), next(3)] as const;
    if (to[0] === x && to[1] === y) continue;
    strokes.push([x / 2 - 0.5, y / 2 - 0.5, to[0] / 2 - 0.5, to[1] / 2 - 0.5]);
    if (next(3) > 0) [x, y] = to;
    else [x, y] = [next(3), next(3)];
  }
  return strokes;
}

export class ScratchPanel {
  readonly root: Phaser.GameObjects.Container;
  private readonly signs: Phaser.GameObjects.Graphics;
  private readonly name: Phaser.GameObjects.Text;
  private readonly letters: Phaser.GameObjects.Text[];

  constructor(scene: Phaser.Scene) {
    const { width: w, height: h } = SCRATCH_SIZE;
    const g = scene.add.graphics();
    g.fillStyle(0x10140a, 0.94).fillRect(-w / 2, -h / 2, w, h);
    // Nothing about its frame is straight.
    for (const [x1, y1, x2, y2] of [[-1, -1, 0.4, -0.97], [0.36, -1.02, 1, -0.98], [1, -1, 0.99, 1], [1.01, 1, -0.3, 0.97], [-0.26, 1.03, -1, 0.98], [-1, 1, -0.99, -1]] as const) {
      g.lineStyle(5, SICKLY, 0.8).lineBetween((x1 * w) / 2, (y1 * h) / 2, (x2 * w) / 2, (y2 * h) / 2);
    }
    for (let i = 0; i < 16; i++) {
      const [x, y] = [(((i * 137) % 100) / 100 - 0.5) * w * 0.94, (((i * 61) % 100) / 100 - 0.5) * h * 0.86];
      g.lineStyle(2, SICKLY, 0.09).lineBetween(x, y, x + 40 + ((i * 29) % 50), y - 24 + ((i * 17) % 36));
    }
    for (const x of [-w / 2 + 16, w / 2 - 16]) for (const y of [-h / 2 + 16, h / 2 - 16]) g.fillStyle(0x5c6a24, 1).fillCircle(x, y, 6);
    this.signs = scene.add.graphics();
    this.name = scene.add.text(-w / 2 + 36, -h / 2 + 15, '', { fontFamily: FONT, fontSize: '20px', color: '#a8c23a' });
    this.letters = Array.from({ length: MOST }, () => scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '42px', color: '#e8ff8a' }).setOrigin(0.5).setVisible(false));
    this.root = scene.add.container(0, 0, [g, this.signs, this.name, ...this.letters]);
  }

  /** `written` letters are there, and `turned` of them have changed. `ours`: from our language into theirs. */
  draw(v: { name: string; text: string; written: number; turned: number; ours: boolean; clock: number }): void {
    const at = rows(v.text);
    const last = at[at.length - 1]?.row ?? 0;
    this.name.setText(v.name).setColor(v.ours ? '#7fe9ff' : '#a8c23a');
    this.signs.clear();
    this.letters.forEach((letter, i) => {
      const ch = v.text[i];
      const shown = ch !== undefined && ch !== ' ' && i < v.written;
      letter.setVisible(false);
      if (!shown) return;
      const long = at.filter((p) => p.row === at[i]!.row).length;
      const x = (at[i]!.column - (Math.min(long, ROW + 1) - 1) / 2) * CELL.width;
      const y = 14 + (at[i]!.row - last / 2) * CELL.height;
      const turned = i < v.turned;
      // It can't decide for a moment.
      const turning = i >= v.turned - 2 && i < v.turned + 1 && v.turned < v.text.length && Math.sin(v.clock * 47 + i * 2) > 0;
      if ((turned !== turning) !== v.ours) letter.setVisible(true).setText(ch).setPosition(x, y).setColor(v.ours ? '#c8f6ff' : '#e8ff8a');
      else this.scratch(ch, x, y, v.clock);
    });
  }

  private scratch(ch: string, x: number, y: number, clock: number): void {
    if (!/[A-Z]/i.test(ch)) {
      this.signs.fillStyle(SICKLY, 0.9).fillCircle(x, y + 14, 4);
      return;
    }
    const shake = Math.sin(clock * 9 + x) * 0.8;
    for (const [x1, y1, x2, y2] of sign(ch.toUpperCase())) {
      this.signs.lineStyle(5, SICKLY, 0.95).lineBetween(x + x1 * 24 + shake, y + y1 * 38, x + x2 * 24, y + y2 * 38 + shake);
    }
  }
}
