/** Look here: a ring that breathes, and another that runs outwards from it. Used instead of arrows, which only ever lead the way. */
import type Phaser from 'phaser';

const YELLOW = 0xffd23c;
const INK = 0x1a0f05;

export function pulse(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, clock: number): void {
  const beat = 0.5 + 0.5 * Math.sin(clock * 5);
  const r = radius * (1 + 0.05 * beat);
  const run = (clock * 0.9) % 1;
  g.lineStyle(9, INK, 0.45).strokeCircle(x, y, r);
  g.lineStyle(5, YELLOW, 0.65 + 0.35 * beat).strokeCircle(x, y, r);
  g.lineStyle(4, YELLOW, 0.8 * (1 - run)).strokeCircle(x, y, r * (1 + 0.45 * run));
}
