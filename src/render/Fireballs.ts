/**
 * Painted explosions: a burst that swells, breaks up and dies as embers. Each
 * is played by blending from one painted frame to the next, so nine pictures
 * look like a film, and it runs on game time, so it slows down with a kill.
 */
import Phaser from 'phaser';
import { SHEETS, TEX } from './textures';

interface Fireball {
  now: Phaser.GameObjects.Image;
  next: Phaser.GameObjects.Image;
  age: number;
  life: number;
  size: number;
  spin: number;
}

const MAX = 24;
const FRAMES = SHEETS.fire.frames;
/** The bright frames go by fast, the embers hang: age share to frame. */
const PACE = 0.72;

export class Fireballs {
  private readonly live: Fireball[] = [];
  private readonly free: Fireball[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly depth: number) {}

  /** `size`: width of the fire at its widest. */
  add(x: number, y: number, size: number, life: number): void {
    if (this.live.length >= MAX) return;
    const image = (): Phaser.GameObjects.Image => this.scene.add.image(0, 0, TEX.fire, 0).setDepth(this.depth).setBlendMode(Phaser.BlendModes.ADD);
    const b = this.free.pop() ?? { now: image(), next: image(), age: 0, life, size, spin: 0 };
    Object.assign(b, { age: 0, life, size, spin: (Math.random() - 0.5) * 0.5 });
    const turn = Math.random() * Math.PI * 2;
    for (const img of [b.now, b.next]) img.setPosition(x, y).setRotation(turn).setVisible(true);
    this.live.push(b);
    this.draw(b, 0);
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i]!;
      b.age += dt;
      if (b.age < b.life) {
        this.draw(b, dt);
        continue;
      }
      b.now.setVisible(false);
      b.next.setVisible(false);
      this.live.splice(i, 1);
      this.free.push(b);
    }
  }

  private draw(b: Fireball, dt: number): void {
    const k = b.age / b.life;
    const at = Math.pow(k, PACE) * FRAMES;
    const frame = Math.min(FRAMES - 1, Math.floor(at));
    const blend = at - frame;
    // Frames are painted at one size; the swelling comes from here.
    const size = b.size * (256 / 220) * (0.55 + 0.5 * (1 - Math.pow(1 - k, 4)));
    for (const [img, f, alpha] of [[b.now, frame, 1 - blend], [b.next, frame + 1, blend]] as const) {
      img.setVisible(f < FRAMES).setAlpha(alpha).setDisplaySize(size, size);
      if (f < FRAMES) img.setFrame(f);
      img.rotation += b.spin * dt;
    }
  }
}
