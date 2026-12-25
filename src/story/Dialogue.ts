/**
 * Plays lines of dialogue one after another: each types itself out, stays long
 * enough to be read, then makes room for the next. A tap finishes the typing,
 * a second tap moves on.
 */
import type { CommLayout, Speaker } from './pixel/commPanel';

export interface Line {
  speaker: Speaker;
  text: string;
  layout: CommLayout;
}

const TYPE_RATE = 32;
const HOLD_BASE = 1.3;
const HOLD_PER_CHAR = 0.028;

export class Dialogue {
  private readonly queue: Line[] = [];
  current: Line | null = null;
  /** Seconds the current line has been open. */
  age = 0;
  private skipped = false;

  /** Puts a line in the queue; returns a check for "everything so far has been said". */
  say(line: Line): () => boolean {
    this.queue.push(line);
    return () => this.current !== line && !this.queue.includes(line);
  }

  get idle(): boolean {
    return !this.current && this.queue.length === 0;
  }

  get shown(): number {
    if (!this.current) return 0;
    return this.skipped ? this.current.text.length : Math.min(this.current.text.length, Math.floor(this.age * TYPE_RATE));
  }

  tap(): void {
    if (!this.current) return;
    if (this.shown < this.current.text.length) this.skipped = true;
    else this.current = null;
  }

  update(dt: number): void {
    if (this.current) {
      this.age += dt;
      const n = this.current.text.length;
      if (this.age > n / TYPE_RATE + HOLD_BASE + n * HOLD_PER_CHAR) this.current = null;
    }
    if (!this.current && this.queue.length > 0) {
      this.current = this.queue.shift()!;
      this.age = 0;
      this.skipped = false;
    }
  }
}
