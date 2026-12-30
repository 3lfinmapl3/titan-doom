/**
 * Somebody who stands in a picture and takes another pose now and then. The
 * poses share one canvas and one floor line (tools/process-art-v7.ps1), so a
 * new one is laid over the old one and nobody jumps.
 */
import type Phaser from 'phaser';
import { TEX } from '../render/textures';
import type { Pose, Standing } from '../story/poses';
import type { ToScreen } from './VisorSearch';

/** Where the soles stand in a pose, as a share of its height. */
const SOLE = 800 / 840;
/** Seconds one pose takes to turn into the next. */
const TURN = 0.22;

export class Figure {
  readonly parts: Phaser.GameObjects.GameObject[];
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private now: Phaser.GameObjects.Image;
  private before: Phaser.GameObjects.Image;
  private pose: Pose | null = null;
  private turned = 1;
  private clock = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    const image = (): Phaser.GameObjects.Image => scene.add.image(0, 0, '__WHITE').setOrigin(0.5, SOLE).setDepth(depth).setVisible(false);
    this.shadow = scene.add.ellipse(0, 0, 10, 10, 0x000000, 0.5).setDepth(depth).setVisible(false);
    this.before = image();
    this.now = image();
    this.parts = [this.shadow, this.before, this.now];
  }

  /** `tint`: the light in the room. `talking`: a small movement, so nobody looks like a poster. */
  update(dt: number, who: Standing | null, alpha: number, tint: number, talking: boolean, at: ToScreen): void {
    this.clock += dt;
    this.turned = Math.min(1, this.turned + dt / TURN);
    for (const img of [this.shadow, this.before, this.now]) img.setVisible(who !== null);
    if (!who) {
      this.pose = null;
      return;
    }
    if (who.pose !== this.pose) {
      [this.before, this.now] = [this.now, this.before];
      this.now.setTexture(TEX.pose(who.pose));
      // Whoever has just come in doesn't turn out of anything.
      this.turned = this.pose === null ? 1 : 0;
      this.pose = who.pose;
    }
    const { x, y, unit } = at(who.x, who.y);
    const breath = 1 + 0.003 * Math.sin(this.clock * 1.6) + (talking ? 0.0035 * Math.sin(this.clock * 9) : 0);
    for (const img of [this.before, this.now]) {
      img.setPosition(x, y).setTint(tint);
      const scale = (who.height * unit) / (img.height * SOLE);
      img.setScale(scale, scale * breath);
    }
    // The old one stays under the new one until that is all there: no hole in between.
    this.now.setAlpha(alpha * this.turned).setDepth(this.shadow.depth + 0.2);
    this.before.setAlpha(this.turned < 1 ? alpha * Math.min(1, 2 - this.turned * 2) : 0).setDepth(this.shadow.depth + 0.1);
    this.shadow.setPosition(x, y).setSize(who.height * unit * 0.46, who.height * unit * 0.05).setAlpha(alpha);
  }
}
