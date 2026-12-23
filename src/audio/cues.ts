/** When the battle's one-off sounds should fire. Pure logic, unit tested. */

/** Alarm starts at this share of hull and resets above the second, so it can't stutter on the line. */
const CRITICAL_AT = 0.3;
const SAFE_AT = 0.38;
/** Seconds between reminders while the hull stays critical. */
const REMIND_EVERY = 9;

export class CriticalCue {
  private critical = false;
  private wait = 0;

  /** `live`: the player is flying (not paused, down, or between levels). */
  update(dt: number, hull: number, live: boolean): 'play' | 'remind' | 'stop' | null {
    if (!live || (this.critical && hull >= SAFE_AT)) {
      const was = this.critical;
      // A pause only silences the alarm; it sounds again on the way back in.
      this.critical = false;
      return was ? 'stop' : null;
    }
    if (hull > CRITICAL_AT && !this.critical) return null;
    if (!this.critical) {
      this.critical = true;
      this.wait = REMIND_EVERY;
      return 'play';
    }
    this.wait -= dt;
    if (this.wait > 0) return null;
    this.wait = REMIND_EVERY;
    return 'remind';
  }
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Share (0-1) of a square of side `size` around x,y that lies inside the view. */
export function shareInView(x: number, y: number, size: number, view: Rect): number {
  const w = Math.min(x + size / 2, view.x + view.width) - Math.max(x - size / 2, view.x);
  const h = Math.min(y + size / 2, view.y + view.height) - Math.max(y - size / 2, view.y);
  return w <= 0 || h <= 0 ? 0 : (w * h) / (size * size);
}

/** Reports each boss once: the first time a tenth of it is on screen. */
export class BossSighting {
  private readonly seen = new Set<number>();

  check(id: number, x: number, y: number, size: number, view: Rect): boolean {
    if (this.seen.has(id) || shareInView(x, y, size, view) < 0.1) return false;
    this.seen.add(id);
    return true;
  }
}
