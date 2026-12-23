/**
 * Old-terminal text: a list of text objects types itself out one after the
 * other behind a block cursor. Stops by itself if the texts are destroyed.
 */
import type Phaser from 'phaser';

export interface TypeLine {
  label: Phaser.GameObjects.Text;
  text: string;
}

export class Typewriter {
  private timer: Phaser.Time.TimerEvent | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  /** Clears every line, then types them in order at `rate` characters per second. */
  type(lines: readonly TypeLine[], rate = 90, done?: () => void): void {
    this.stop();
    lines.forEach((l) => l.label.setText(''));
    const start = this.scene.time.now;
    const total = lines.reduce((n, l) => n + l.text.length, 0);
    this.timer = this.scene.time.addEvent({
      delay: 25,
      loop: true,
      callback: () => {
        if (lines.some((l) => !l.label.active)) {
          this.stop();
          return;
        }
        let left = Math.floor(((this.scene.time.now - start) / 1000) * rate);
        const finished = left >= total;
        for (const l of lines) {
          const n = Math.max(0, Math.min(l.text.length, left));
          const typing = left > 0 && n < l.text.length;
          const next = l.text.slice(0, n) + (typing ? '█' : '');
          if (l.label.text !== next) l.label.setText(next);
          left -= l.text.length;
        }
        if (finished) {
          this.stop();
          done?.();
        }
      },
    });
  }

  stop(): void {
    this.timer?.remove();
    this.timer = null;
  }
}

const GLYPHS = '#%&@$/\\|=+*<>[]01';
/** Replaces some characters with noise (keeps spaces, so the line holds its shape). */
export const scramble = (text: string, amount: number): string =>
  [...text].map((c) => (c !== ' ' && Math.random() < amount ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)]! : c)).join('');
