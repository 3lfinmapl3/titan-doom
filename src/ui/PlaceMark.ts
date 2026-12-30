/**
 * Points out a place in the world: a ring that pulses round it while it is on
 * screen, a small yellow arrow at the edge while it isn't.
 */
import type Phaser from 'phaser';
import { GpsPointer } from './GpsPointer';
import { pulse } from './pulse';

const RADIUS = 78;
const MARGIN = 90;

export class PlaceMark {
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly edge: GpsPointer;
  private clock = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    this.ring = scene.add.graphics().setDepth(depth);
    this.edge = new GpsPointer(scene, depth);
  }

  update(dt: number, place: { x: number; y: number } | null, camera: Phaser.Cameras.Scene2D.Camera, width: number, height: number): void {
    this.clock += dt;
    const view = camera.worldView;
    const x = place ? ((place.x - view.x) / view.width) * width : 0;
    const y = place ? ((place.y - view.y) / view.height) * height : 0;
    const seen = place !== null && x > MARGIN && x < width - MARGIN && y > MARGIN && y < height - MARGIN;
    this.ring.clear();
    if (seen) pulse(this.ring, x, y, RADIUS, this.clock);
    this.edge.update(dt, place !== null && !seen, Math.atan2(y - height / 2, x - width / 2), Infinity, null, width, height);
  }
}
