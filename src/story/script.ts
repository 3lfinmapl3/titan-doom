/**
 * Small tools for writing a story mission as one readable script.
 *
 * A script is a generator that yields waits. The runner resumes it when the
 * current wait is over, so a mission reads top to bottom like a screenplay:
 *
 *   yield wait(3);
 *   yield until(() => kills >= 2);
 */
/** Called every update with the seconds passed; true = carry on. */
export type Wait = (dt: number) => boolean;
export type Script = Generator<Wait, void, void>;

export function wait(seconds: number): Wait {
  let left = seconds;
  return (dt) => (left -= dt) <= 0;
}

/** Waits for a condition, or for `timeout` seconds if that comes first. */
export function until(condition: () => boolean, timeout = Infinity): Wait {
  let left = timeout;
  return (dt) => (left -= dt) <= 0 || condition();
}

export class ScriptRunner {
  private current: Wait | null = null;
  done = false;

  constructor(private readonly script: Script) {}

  update(dt: number): void {
    // Several finished waits may follow each other in one update.
    for (let guard = 0; !this.done && guard < 50; guard++) {
      if (this.current && !this.current(guard === 0 ? dt : 0)) return;
      const next = this.script.next();
      this.done = next.done === true;
      this.current = next.done ? null : next.value;
    }
  }
}
