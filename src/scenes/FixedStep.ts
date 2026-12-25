/**
 * Turns uneven frames into whole 60 Hz simulation steps. In slow motion each
 * step is shortened instead of skipped, so slowed movement stays fluid.
 */
import type Phaser from 'phaser';
import type { ViewRect } from '../sim/types';

const STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;

export class FixedStep {
  private accumulator = 0;

  run(realDt: number, timeScale: number, step: (dt: number) => void): void {
    this.accumulator += realDt;
    let steps = 0;
    while (this.accumulator >= STEP && steps < MAX_STEPS_PER_FRAME) {
      step(STEP * timeScale);
      this.accumulator -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0; // device too slow: drop time rather than spiral
  }
}

/** What the simulation counts as "on screen": the unzoomed view, so nothing appears in sight during a kill-cam zoom. */
export const unzoomedView = (cam: Phaser.Cameras.Scene2D.Camera): ViewRect => ({
  x: cam.midPoint.x - cam.width / 2, y: cam.midPoint.y - cam.height / 2, width: cam.width, height: cam.height,
});
