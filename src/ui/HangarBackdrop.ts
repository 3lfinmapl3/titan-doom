/**
 * The space-station hangar behind every menu screen, built from the four
 * painted menu layers:
 *   1 starfield and planets  ->  2 station (outside the bay)  ->
 *   3 hangar interior (open bay door)  ->  4 foreground frame and railings.
 *
 * Layers move against each other as the phone is tilted (Gaze.ts) and drift on their own; ships fly past
 * outside the bay door; warning lights blink. `calm` mode dims it for
 * sub-screens so panels stay readable.
 */
import Phaser from 'phaser';
import { SHIP_ORDER } from '../config/ships';
import { flyby } from '../audio/sounds';
import { TEX } from '../render/textures';
import { Gaze } from './Gaze';

interface Layer {
  img: Phaser.GameObjects.Image;
  depth: number;
  baseX: number;
  baseY: number;
}

/** The middle of the painted runway where a ship stands, between its yellow lines: a fraction of layer 3's width. */
const RUNWAY = 0.526;

export class HangarBackdrop {
  private readonly layers: Layer[] = [];
  private readonly flyers: Phaser.GameObjects.Image[] = [];
  /** Blinking glows over the painted warning lamps, placed as fractions of the foreground layer. */
  private readonly lights: { img: Phaser.GameObjects.Image; fx: number; fy: number }[] = [];
  private frame!: Phaser.GameObjects.Image;
  private bay!: Layer;
  private readonly gaze: Gaze;
  /** Where someone else looks, -1..1; null = the player. */
  pan: { x: number; y: number } | null = null;
  private flyTimer = 1.5;
  /** Seconds before another fly-by may be heard. */
  private hush = 6;

  constructor(private readonly scene: Phaser.Scene, private readonly calm = false) {
    const { width, height } = scene.scale;
    this.gaze = new Gaze(scene);
    // Cover the screen with a little margin for parallax movement.
    const cover = (key: string, extra: number) => {
      const tex = scene.textures.get(key).getSourceImage();
      return Math.max((width * extra) / tex.width, (height * extra) / tex.height);
    };
    const add = (key: string, depth: number, extra: number, y = 0.5) => {
      const img = scene.add.image(width / 2, height * y, key).setScale(cover(key, extra));
      this.layers.push({ img, depth, baseX: img.x, baseY: img.y });
      return img;
    };
    add(TEX.menu(1), 0.015, 1.08);
    const station = add(TEX.menu(2), 0.035, 0.5, 0.4);
    scene.tweens.add({ targets: station, angle: { from: -1.2, to: 1.2 }, duration: 9000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // Flyers pass between the station and the hangar wall.
    for (let i = 0; i < 3; i++) this.flyers.push(scene.add.image(-500, 0, TEX.ship(SHIP_ORDER[0]!, 0)).setVisible(false));
    add(TEX.menu(3), 0.06, 1.1);
    this.bay = this.layers[this.layers.length - 1]!;
    this.frame = add(TEX.menu(4), 0.1, 1.14);

    // Blinking warning lights along the foreground railing.
    for (const [fx, fy] of [[0.222, 0.838], [0.721, 0.84], [0.889, 0.744]] as const) {
      const img = scene.add.image(0, 0, TEX.glow).setTint(0xff3030).setBlendMode(Phaser.BlendModes.ADD).setScale(1.3);
      scene.tweens.add({ targets: img, alpha: { from: 0.1, to: 0.95 }, duration: 600 + Math.random() * 500, yoyo: true, repeat: -1 });
      this.lights.push({ img, fx, fy });
    }

    if (calm) scene.add.rectangle(width / 2, height / 2, width, height, 0x03050c, 0.62);
  }

  /** Where a ship stands across the screen. */
  get runway(): number {
    return this.bay.baseX + (RUNWAY - 0.5) * this.bay.img.displayWidth;
  }

  /** How far the hangar floor has moved on the screen, and where the player looks (-1..1). */
  get view(): { shiftX: number; shiftY: number; x: number; y: number } {
    const { bay } = this;
    const gaze = this.pan ?? this.gaze;
    return { shiftX: bay.img.x - bay.baseX, shiftY: bay.img.y - bay.baseY, x: gaze.x, y: gaze.y };
  }

  update(time: number, dt: number): void {
    const { width, height } = this.scene.scale;
    const t = time / 1000;
    this.gaze.update(dt);
    const gaze = this.pan ?? this.gaze;
    for (const l of this.layers) {
      const sway = Math.sin(t * 0.25 + l.depth * 40) * l.depth * 120;
      l.img.x = l.baseX - gaze.x * l.depth * width + sway;
      l.img.y = l.baseY - gaze.y * l.depth * height * 0.6;
    }
    const f = this.frame;
    for (const l of this.lights) l.img.setPosition(f.x + (l.fx - 0.5) * f.displayWidth, f.y + (l.fy - 0.5) * f.displayHeight);
    this.hush -= dt;
    this.flyTimer -= dt;
    if (this.flyTimer <= 0) {
      this.flyTimer = 2.5 + Math.random() * 3.5;
      this.launchFlyer(width, height);
    }
  }

  /**
   * A ship flies past outside the bay door. It starts off-screen (hidden
   * behind the hangar wall), comes in from far away (small, growing as it
   * closes in) and leaves off the other side, so ships never pop into view.
   */
  private launchFlyer(width: number, height: number): void {
    const img = this.flyers.find((f) => !f.visible);
    if (!img) return;
    const id = SHIP_ORDER[Math.floor(Math.random() * SHIP_ORDER.length)]!;
    const leftToRight = Math.random() < 0.5;
    const fromX = leftToRight ? -width * 0.12 : width * 1.12;
    const toX = leftToRight ? width * 1.12 : -width * 0.12;
    const fromY = height * (0.22 + Math.random() * 0.2);
    const toY = fromY + height * (0.05 + Math.random() * 0.15);
    const size = 50 + Math.random() * 40;
    const heading = Math.atan2(toY - fromY, toX - fromX) + Math.PI / 2;
    img.setTexture(TEX.ship(id, Math.floor(Math.random() * 4))).setDisplaySize(size * 0.45, size * 0.45).setVisible(true)
      .setPosition(fromX, fromY).setRotation(heading).setAlpha(this.calm ? 0.55 : 0.95);
    // Now and then one is heard passing (main menu only), at the middle of its run.
    const duration = 3600 + Math.random() * 2200;
    if (!this.calm && this.hush <= 0) {
      this.hush = 14 + Math.random() * 16;
      this.scene.time.delayedCall(duration * 0.3, flyby);
    }
    const grow = { k: 0.45 };
    this.scene.tweens.add({
      targets: img, x: toX, y: toY, duration, ease: 'Linear',
      onUpdate: (tw) => {
        grow.k = 0.45 + 0.9 * tw.progress;
        img.setDisplaySize(size * grow.k, size * grow.k);
      },
      onComplete: () => img.setVisible(false),
    });
  }
}
