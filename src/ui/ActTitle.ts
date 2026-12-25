/**
 * The name of an act, shown before its first scene. The green light of the
 * Alien Tech follows the outline of every letter (no blob behind the word).
 * Letters come up one after another; at the end they drift apart and melt into
 * the scene that is already fading in behind them.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';

const SIZE = 84;
const PAD = 60;
const GLOW = '#3dff8a';
/** Seconds: letters arriving, staying, and dissolving. */
const IN = 1.5;
const HOLD = 2;
const OUT = 2.4;
/** From the start until the scene behind may begin. */
export const ACT_TITLE_SECONDS = IN + HOLD;

export class ActTitle {
  constructor(scene: Phaser.Scene, text: string, depth: number, done: () => void) {
    const { width, height } = scene.scale;
    const size = Math.min(SIZE, (width * 0.86) / (text.length * 0.66));
    const style = { fontFamily: FONT, fontSize: `${size}px`, color: '#eafff2' };
    const measure = scene.make.text({ text: '', style }, false);
    const widthOf = (s: string): number => measure.setText(s).width;
    const total = widthOf(text);
    const letters = Array.from(text).flatMap((ch, i) => {
      if (ch === ' ') return [];
      const x = width / 2 - total / 2 + widthOf(text.slice(0, i)) + widthOf(ch) / 2;
      const y = height * 0.47;
      const body = scene.add.text(x, y, ch, style).setOrigin(0.5).setDepth(depth + 1).setAlpha(0);
      // Three passes of a blurred outline: tight and bright, then wide and faint.
      const halo = scene.add.text(x, y, ch, { ...style, color: 'rgba(0,0,0,0)', stroke: GLOW, strokeThickness: 2, padding: { x: PAD, y: PAD } })
        .setOrigin(0.5).setDepth(depth).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD).setShadow(0, 0, GLOW, 22, true, false);
      const wide = scene.add.text(x, y, ch, { ...style, color: 'rgba(0,0,0,0)', stroke: GLOW, strokeThickness: 1, padding: { x: PAD, y: PAD } })
        .setOrigin(0.5).setDepth(depth).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD).setShadow(0, 0, GLOW, 46, true, false);
      return [{ body, halo, wide, x, k: (x - width / 2) / (total / 2) }];
    });
    measure.destroy();

    letters.forEach(({ body, halo, wide, x, k }, i) => {
      const delay = (i / letters.length) * IN * 600;
      scene.tweens.add({ targets: body, alpha: 1, duration: 700, delay, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: halo, alpha: 0.6, duration: 900, delay, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: wide, alpha: 0.45, duration: 1300, delay: delay + 150, ease: 'Sine.easeOut' });
      // The letters go first; their light hangs on a little and drifts off into space.
      const leave = ACT_TITLE_SECONDS * 1000 + Math.abs(k) * 350;
      const drift = { x: x + k * 70, y: body.y - 14 };
      scene.tweens.add({ targets: body, alpha: 0, ...drift, duration: OUT * 650, delay: leave, ease: 'Sine.easeIn' });
      scene.tweens.add({ targets: [halo, wide], alpha: 0, ...drift, scale: 1.12, duration: OUT * 850, delay: leave, ease: 'Sine.easeInOut' });
    });
    scene.time.delayedCall((ACT_TITLE_SECONDS + OUT) * 1000 + 400, () => {
      letters.forEach((l) => [l.body, l.halo, l.wide].forEach((o) => o.destroy()));
      done();
    });
  }
}
