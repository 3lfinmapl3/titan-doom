/**
 * Collects control intent from every input source (touch controls, keyboard)
 * into the single ControlIntent the simulation reads.
 *
 * The simulation depends on the ControlIntent shape only, never on how input
 * was gathered.
 */
import type { ControlIntent } from '../sim/types';

export interface IntentSource {
  /** Partial intent from this source; inactive sources return null. */
  read(): Partial<ControlIntent> | null;
}

export class InputHub {
  private readonly sources: IntentSource[] = [];

  add(source: IntentSource): () => void {
    this.sources.push(source);
    return () => {
      const i = this.sources.indexOf(source);
      if (i >= 0) this.sources.splice(i, 1);
    };
  }

  read(): ControlIntent {
    let moveX = 0;
    let moveY = 0;
    let fire = false;
    for (const src of this.sources) {
      const r = src.read();
      if (!r) continue;
      moveX += r.moveX ?? 0;
      moveY += r.moveY ?? 0;
      fire ||= r.fire ?? false;
    }
    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }
    return { moveX, moveY, fire };
  }
}
