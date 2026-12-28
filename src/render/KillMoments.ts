/**
 * Which kills get a slow-motion shot of their own, and how it is filmed.
 *
 * Four moments, each with its name on screen: a big ship breaking up, a chain
 * of kills, the last shot of a level and the fall of a boss. Ordinary kills
 * get none, a level never has more than three, and the same kind never comes
 * twice in a row. Pure rules; CameraDirector does the filming.
 */
import type { KillCamReason } from '../sim/events';

export interface Shot {
  title: string;
  /** Real seconds. */
  seconds: number;
  /** How slowly time runs. */
  scale: number;
  zoom: number;
  /** Where the camera looks: 0 the player's ship, 1 the kill. */
  share: number;
}

export const SHOTS: Readonly<Record<KillCamReason, Shot>> = {
  bigKill: { title: 'BREAK-UP', seconds: 2.3, scale: 0.28, zoom: 1.5, share: 0.8 },
  multiKill: { title: 'CHAIN', seconds: 1.5, scale: 0.3, zoom: 1.16, share: 0.5 },
  lastKill: { title: 'FINAL SHOT', seconds: 2.4, scale: 0.18, zoom: 1.6, share: 0.85 },
  boss: { title: 'TITANFALL', seconds: 4.4, scale: 0.28, zoom: 1.22, share: 1 },
  story: { title: '', seconds: 1.7, scale: 0.25, zoom: 1.45, share: 0.5 },
};

/** Real seconds between two of the optional ones. */
const REST = 20;
/** Optional moments per level. A boss level keeps a place free for its boss, so three is the most there ever are. */
const OPTIONAL = 2;

export class KillMoments {
  private last: KillCamReason | null = null;
  private used = 0;
  private rest = 6;

  newLevel(): void {
    this.used = 0;
  }

  tick(seconds: number): void {
    this.rest = Math.max(0, this.rest - seconds);
  }

  /** Whether this kill gets its shot. Saying yes uses it up. */
  allow(reason: KillCamReason, bossLevel: boolean): boolean {
    if (reason === 'bigKill' || reason === 'multiKill') {
      if (reason === this.last || this.rest > 0 || this.used >= OPTIONAL - (bossLevel ? 1 : 0)) return false;
      this.used++;
    }
    this.last = reason;
    this.rest = REST;
    return true;
  }
}
