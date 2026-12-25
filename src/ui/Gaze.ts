/**
 * Where the player looks in the hangar, -1..1 across and down. On a phone it
 * follows how the phone is tilted; on a computer, the mouse. Fingers never move
 * the view: they are there to press things.
 */
import Phaser from 'phaser';
import { tilt } from '../platform/tilt';

/** Seconds the view takes to catch up, so a shaky hand doesn't show. */
const EASE = 0.16;

export class Gaze {
  x = 0;
  y = 0;
  private mouse = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    tilt.start();
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) return;
      this.mouse = { x: (p.x / scene.scale.width - 0.5) * 2, y: (p.y / scene.scale.height - 0.5) * 2 };
    });
  }

  update(dt: number): void {
    if (tilt.live) tilt.view.update(dt);
    const goal = tilt.live ? tilt.view : this.mouse;
    const k = 1 - Math.exp(-dt / EASE);
    this.x += (goal.x - this.x) * k;
    this.y += (goal.y - this.y) * k;
  }
}
