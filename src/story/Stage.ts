/** What mission 3 puts into its world besides ships: the runway, haulers, lights between the wrecks, the lamp and the cable. render/StageProps.ts draws it. */
import type { Tow } from './Tow';

export interface Hauler {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  /** Which of the station's ships it is (textures.ts, TRAFFIC). */
  look: number;
  /** Dead, dark and slowly turning. */
  broken: boolean;
  /** Seconds until its lamps greet again. */
  phase: number;
}

export interface Drifter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
}

export class Stage {
  /** The Base under the ships: the end of the deck (y), or null once it is gone. The way out is up. */
  deck: { edge: number } | null = null;
  haulers: Hauler[] = [];
  /** Yellow-green lights coming on in the dark, with the second each does. */
  eyes: { x: number; y: number; at: number }[] = [];
  /** Sable's lamp: loose, or on the front of whoever wears it. */
  lamp: Drifter | null = null;
  /** Something is on fire: where, and how badly, 0..1. */
  readonly fumes = new Map<string, { x: number; y: number; power: number }>();
  tow: Tow | null = null;
  /** The front of Sable's ship, on the Hammer's cable. */
  nose: Tow | null = null;
  clock = 0;

  step(dt: number): void {
    this.clock += dt;
    for (const o of [...this.haulers, ...(this.lamp ? [this.lamp] : [])]) {
      o.x += o.vx * dt;
      o.y += o.vy * dt;
    }
    if (this.lamp) this.lamp.angle += this.lamp.spin * dt;
    this.tow?.step(dt);
    this.nose?.step(dt);
  }
}
