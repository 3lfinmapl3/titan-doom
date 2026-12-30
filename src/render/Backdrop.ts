/**
 * Parallax space backdrop: one wide painted battle scene far away, plus two
 * tiled star layers closer in.
 *
 * The painting is a single image (no tiling, so no mirror seams). It is
 * scaled to cover the screen plus the distance it can drift, and drifts a
 * little as the camera moves; the arena is bounded by comms range, so the
 * drift is bounded too.
 */
import Phaser from 'phaser';
import { COMMS_RANGE } from '../config/arena';
import { DEPTH } from '../config/display';
import { clamp } from '../core/math';
import { TEX } from './textures';

const PAINTING_RATE = 0.05;
/** Skies 2 to 4 have rocks painted into them: darker, so nobody dodges or trusts one. */
const SKY_TINT = [0xffffff, 0x85858f, 0x7e7e8a, 0x7e7e8a] as const;
/** Extra on every side, for when the camera pulls back at speed or shakes. */
const SPARE = 0.06;
const STAR_LAYERS = [
  { key: TEX.starsFar, rate: 0.35, alpha: 0.7 },
  { key: TEX.stars, rate: 0.6, alpha: 0.85 },
] as const;

/** What of a camera the sky needs to know. */
export type SkyView = Pick<Phaser.Cameras.Scene2D.Camera, 'scrollX' | 'scrollY'> & { readonly midPoint: { readonly x: number; readonly y: number }; readonly zoom?: number };

/** How a sky's painting lies behind the battle, for films that end on it. */
export function skyCover(scene: Phaser.Scene, index: number): { width: number; height: number; scale: number; tint: number; rate: number; drift: number } {
  const { width, height } = scene.textures.getFrame(TEX.battleBg(index));
  const drift = COMMS_RANGE * PAINTING_RATE;
  return { width, height, scale: Math.max((scene.scale.width + drift * 2) / width, (scene.scale.height + drift * 2) / height) * (1 + 2 * SPARE), tint: SKY_TINT[index] ?? 0xffffff, rate: PAINTING_RATE, drift };
}

export class Backdrop {
  private readonly painting: Phaser.GameObjects.Image;
  private readonly stars: { sprite: Phaser.GameObjects.TileSprite; rate: number }[] = [];
  private readonly drift = COMMS_RANGE * PAINTING_RATE;
  /** What it covers beyond the screen right now, on every side. */
  private spare = SPARE;

  constructor(private readonly scene: Phaser.Scene, private index: number) {
    const backgroundIndex = index;
    this.painting = scene.add.image(0, 0, TEX.battleBg(backgroundIndex)).setScrollFactor(0).setDepth(DEPTH.background);
    for (const l of STAR_LAYERS) {
      const sprite = scene.add
        .tileSprite(0, 0, scene.scale.width, scene.scale.height, l.key)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(DEPTH.stars)
        .setAlpha(l.alpha);
      this.stars.push({ sprite, rate: l.rate });
    }
    this.setBackground(backgroundIndex);
  }

  /** Swap the painting (a new level gets a new sky). */
  setBackground(index: number): void {
    this.index = index;
    this.painting.setTexture(TEX.battleBg(index)).setTint(SKY_TINT[index] ?? 0xffffff);
    this.resize(this.scene.scale.width, this.scene.scale.height);
  }

  resize(width: number, height: number): void {
    const { spare } = this;
    for (const l of this.stars) l.sprite.setPosition(-width * spare, -height * spare).setSize(width * (1 + 2 * spare), height * (1 + 2 * spare));
    this.painting.setScale(skyCover(this.scene, this.index).scale * ((1 + 2 * spare) / (1 + 2 * SPARE)));
  }

  /** A camera that pulls back further than usual sees more sky, not its edges. */
  private cover(zoom: number): void {
    const spare = Math.max(SPARE, (1 / zoom - 1) / 2 + 0.01);
    if (Math.abs(spare - this.spare) < 0.002 && spare !== SPARE) return;
    if (spare === this.spare) return;
    this.spare = spare;
    this.resize(this.scene.scale.width, this.scene.scale.height);
  }

  destroy(): void {
    this.painting.destroy();
    this.stars.forEach((s) => s.sprite.destroy());
  }

  update(camera: SkyView): void {
    const { width, height } = this.scene.scale;
    this.cover(camera.zoom ?? 1);
    const cx = camera.midPoint.x;
    const cy = camera.midPoint.y;
    this.painting.setPosition(
      width / 2 - clamp(cx * PAINTING_RATE, -this.drift, this.drift),
      height / 2 - clamp(cy * PAINTING_RATE, -this.drift, this.drift),
    );
    for (const l of this.stars) {
      l.sprite.tilePositionX = camera.scrollX * l.rate - (this.spare - SPARE) * width;
      l.sprite.tilePositionY = camera.scrollY * l.rate - (this.spare - SPARE) * height;
    }
  }
}
