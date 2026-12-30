/**
 * Plays lines of dialogue one after another: each types itself out at the pace of
 * speech, with a breath at commas and a pause between sentences, then stays long
 * enough to be read, then makes room for the next after a moment of quiet. A tap
 * finishes the typing, a second tap moves on.
 *
 * A | in a line is a pause of the speaker's own, and |0.5| one of that many seconds;
 * neither is ever shown. The numbers are explained to the author in docs/story/SCRIPT.md: change both.
 */
import type { Speaker } from './cast';

/** `call`: the big panel at the top, while nothing else is going on. `field`: a smaller one at the bottom, during play. */
export type CommLayout = 'call' | 'field';

export interface Line {
  speaker: Speaker;
  text: string;
  layout: CommLayout;
  /** Through the translator: their signs that turn into letters, or our letters that turn into signs. */
  box?: 'in' | 'out';
}

const TYPE_RATE = 16;
const PAUSE: Readonly<Record<string, number>> = { ',': 0.35, '-': 0.35, '.': 0.8, '!': 0.8, '?': 0.8 };
/** Trailing off: every dot of a "...." takes its time. */
const DOT = 0.3;
const HOLD_BASE = 1.8;
const HOLD_PER_CHAR = 0.03;
/** Quiet before the next line: when someone else answers, when the same one goes on, and for a player who taps. */
const GAP = { answer: 0.5, same: 0.25, tapped: 0.12 } as const;
const MARK = /\|(?:([\d.]+)\|)?/;
const MARK_SECONDS = 1.4;

/** What is shown of a line as it was written. */
export const shownText = (written: string): string => written.split(MARK).filter((_, i) => i % 2 === 0).join('');

/** Seconds at which each shown character of a line has been said. */
export function speech(written: string): number[] {
  const text = shownText(written);
  const out: number[] = [];
  let t = 0;
  // Every other piece is the length of the pause before it, undefined for a plain |.
  written.split(MARK).forEach((piece, n) => {
    if (n % 2) {
      t += piece === undefined ? MARK_SECONDS : Number(piece);
      return;
    }
    for (const ch of piece) {
      const i = out.length;
      t += ch === '.' && (text[i + 1] === '.' || text[i - 1] === '.') ? DOT : 1 / TYPE_RATE;
      out.push(t);
      // Only between words, so not after the last one.
      if (text[i + 1] === ' ') t += PAUSE[ch] ?? 0;
    }
  });
  return out;
}

export class Dialogue {
  private readonly queue: { line: Line; timing: number[] }[] = [];
  current: Line | null = null;
  /** Seconds the current line has been open. */
  age = 0;
  private skipped = false;
  private timing: number[] = [];
  /** Seconds of quiet left, and who spoke before it. */
  private gap = 0;
  private last: Line | null = null;

  /** Puts a line in the queue; returns a check for "everything so far has been said". */
  say(written: Line): () => boolean {
    const line = { ...written, text: shownText(written.text) };
    this.queue.push({ line, timing: speech(written.text) });
    return () => this.current !== line && !this.queue.some((q) => q.line === line);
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

  /** Letters that had been said this many seconds ago. */
  shownBefore(seconds: number): number {
    if (!this.current) return 0;
    const next = this.timing.findIndex((at) => at > this.age - seconds);
    return next < 0 ? this.current.text.length : next;
  }

  tap(): void {
    if (!this.current) return;
    if (this.shown < this.current.text.length) this.skipped = true;
    else this.finish(GAP.tapped);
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
      if (this.age > this.timing[n - 1]! + HOLD_BASE + n * HOLD_PER_CHAR) this.finish(GAP.answer);
    } else this.gap -= dt;
    const next = this.queue[0];
    if (this.current || !next) return;
    const quiet = next.line.speaker.who === this.last?.speaker.who ? GAP.answer - GAP.same : 0;
    if (this.gap > quiet) return;
    this.queue.shift();
    this.current = this.last = next.line;
    this.timing = next.timing;
    this.age = 0;
    this.skipped = false;
  }

  private finish(gap: number): void {
    this.current = null;
    this.gap = gap;
  }
}
