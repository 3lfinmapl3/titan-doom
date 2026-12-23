/**
 * Specks of dust drifting past the camera, some nearer than the ship and some
 * further away. They stretch into short streaks with speed, which is what
 * makes the ship read as flying rather than sitting over a picture.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import { approach } from '../core/math';

const COUNT = 80;
/** Seconds of travel each streak shows. */
const SMEAR = 0.05;
const MAX_STREAK = 80;
/** Camera speed at which dust is fully visible. */
const FULL_SPEED = 420;

interface Speck {
  x: number;
  y: number;
  /** 1 = moves with the world; more = closer to the camera. */
  near: number;
  size: number;
}

export class SpaceDust {
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  private readonly specks: Speck[] = [];
  private lastX: number | null = null;
  private lastY = 0;
  private vx = 0;
  private vy = 0;

  constructor(scene: Phaser.Scene) {
    this.back = scene.add.graphics().setDepth(DEPTH.stars + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.front = scene.add.graphics().setDepth(DEPTH.effects + 2).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < COUNT; i++) {
      const near = 0.65 + (i / COUNT) * 0.95;
      this.specks.push({ x: Math.random(), y: Math.random(), near, size: 1 + near * 0.9 });
    }
  }

  update(camera: Phaser.Cameras.Scene2D.Camera, dt: number): void {
    const { x: cx, y: cy } = camera.midPoint;
    const w = camera.displayWidth + 200;
    const h = camera.displayHeight + 200;
    if (this.lastX === null) {
      this.lastX = cx;
      this.lastY = cy;
    }
    const dx = cx - this.lastX;
    const dy = cy - this.lastY;
    this.lastX = cx;
    this.lastY = cy;
    if (dt > 0) {
      this.vx = approach(this.vx, dx / dt, 14, dt);
      this.vy = approach(this.vy, dy / dt, 14, dt);
    }
    const speed = Math.hypot(this.vx, this.vy);
    const k = Math.min(1, speed / FULL_SPEED);

    this.back.clear();
    this.front.clear();
    for (const s of this.specks) {
      // Positions are fractions of the view, so zooming never empties it.
      s.x = Phaser.Math.Wrap(s.x - (dx * s.near) / w, 0, 1);
      s.y = Phaser.Math.Wrap(s.y - (dy * s.near) / h, 0, 1);
      const x = cx + (s.x - 0.5) * w;
      const y = cy + (s.y - 0.5) * h;
      const len = Math.min(MAX_STREAK, speed * SMEAR * s.near);
      const ux = speed > 1 ? this.vx / speed : 1;
      const uy = speed > 1 ? this.vy / speed : 0;
      const inFront = s.near > 1.25;
      const alpha = (inFront ? 0.05 + 0.2 * k : 0.12 + 0.4 * k) * (0.6 + 0.4 * s.near);
      (inFront ? this.front : this.back).lineStyle(s.size, 0xbfe4ff, alpha).lineBetween(x, y, x + ux * (len + 1.5), y + uy * (len + 1.5));
    }
  }
}
