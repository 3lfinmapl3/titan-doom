/**
 * Plays lines of dialogue one after another: each types itself out at the pace of
 * speech, with a breath at commas and a pause between sentences, then stays long
 * enough to be read, then makes room for the next. A tap finishes the typing,
 * a second tap moves on.
 */
import type { Speaker } from './cast';

/** `call`: the big panel at the top, while nothing else is going on. `field`: a smaller one at the bottom, during play. */
export type CommLayout = 'call' | 'field';

export interface Line {
  speaker: Speaker;
  text: string;
  layout: CommLayout;
}

const TYPE_RATE = 34;
const PAUSE: Readonly<Record<string, number>> = { ',': 0.16, '.': 0.42, '!': 0.38, '?': 0.42 };
/** Trailing off: every dot of a "...." takes its time. */
const DOT = 0.26;
const HOLD_BASE = 1.2;
const HOLD_PER_CHAR = 0.02;

/** Seconds at which each character of a line has been said. */
export function speech(text: string): number[] {
  let t = 0;
  return Array.from(text, (ch, i) => {
    t += ch === '.' && (text[i + 1] === '.' || text[i - 1] === '.') ? DOT : 1 / TYPE_RATE;
    const said = t;
    // Only between words, so not after the last one.
    if (text[i + 1] === ' ') t += PAUSE[ch] ?? 0;
    return said;
  });
}

export class Dialogue {
  private readonly queue: Line[] = [];
  current: Line | null = null;
  /** Seconds the current line has been open. */
  age = 0;
  private skipped = false;
  private timing: number[] = [];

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
    if (this.skipped) return this.current.text.length;
    const next = this.timing.findIndex((at) => at > this.age);
    return next < 0 ? this.current.text.length : next;
  }

  tap(): void {
    if (!this.current) return;
    if (this.shown < this.current.text.length) this.skipped = true;
    else this.current = null;
  }

  /** Everything stops, in the middle of the word if need be. */
  cut(): void {
    this.queue.length = 0;
    this.current = null;
  }

  /** The current line has been typed out, whether it has been read or not. */
  get spoken(): boolean {
    return this.current !== null && this.shown >= this.current.text.length;
  }

  update(dt: number): void {
    if (this.current) {
      this.age += dt;
      const n = this.current.text.length;
      if (this.age > this.timing[n - 1]! + HOLD_BASE + n * HOLD_PER_CHAR) this.current = null;
    }
    if (!this.current && this.queue.length > 0) {
      this.current = this.queue.shift()!;
      this.age = 0;
      this.timing = speech(this.current.text);
      this.skipped = false;
    }
  }
}
