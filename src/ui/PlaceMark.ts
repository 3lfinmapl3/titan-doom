/**
 * Points out a place in the world: the retro arrow bobbing over it while it is
 * on screen, a small yellow one at the edge while it isn't.
 */
import type Phaser from 'phaser';
import { ARROW_PIXEL, arrowTexture } from './StoryHint';
import { GpsPointer } from './GpsPointer';

const STEP_SECONDS = 0.13;
const STEPS = 5;
/** Height over the place, in screen pixels. */
const OVER = 120;
const MARGIN = 90;

export class PlaceMark {
  private readonly arrow: Phaser.GameObjects.Image;
  private readonly edge: GpsPointer;
  private clock = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    this.arrow = scene.add.image(0, 0, arrowTexture(scene)).setScale(ARROW_PIXEL).setAngle(180).setDepth(depth).setVisible(false);
    this.edge = new GpsPointer(scene, depth);
  }

  update(dt: number, place: { x: number; y: number } | null, camera: Phaser.Cameras.Scene2D.Camera, width: number, height: number): void {
    this.clock += dt;
    const view = camera.worldView;
    const x = place ? ((place.x - view.x) / view.width) * width : 0;
    const y = place ? ((place.y - view.y) / view.height) * height : 0;
    const seen = place !== null && x > MARGIN && x < width - MARGIN && y > MARGIN && y < height - MARGIN;
    const step = Math.floor(this.clock / STEP_SECONDS) % (STEPS + 2);
    this.arrow.setVisible(seen && step < STEPS).setPosition(x, y - OVER + step * ARROW_PIXEL);
    this.edge.update(dt, place !== null && !seen, Math.atan2(y - height / 2, x - width / 2), Infinity, null, width, height);
  }
}
