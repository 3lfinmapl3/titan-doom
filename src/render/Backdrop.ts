/**
 * Parallax space backdrop: a painted nebula far away plus two star layers.
 * Fixed to the camera; layers scroll at different rates to give depth.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import { TEX } from './textures';

const LAYERS = [
  { key: 'bg', rate: 0.15, alpha: 0.75 },
  { key: TEX.starsFar, rate: 0.35, alpha: 0.8 },
  { key: TEX.stars, rate: 0.6, alpha: 0.9 },
] as const;

export class Backdrop {
  private readonly layers: { sprite: Phaser.GameObjects.TileSprite; rate: number }[] = [];

  constructor(private readonly scene: Phaser.Scene, backgroundIndex: number) {
    for (const l of LAYERS) {
      const key = l.key === 'bg' ? TEX.bgTile(backgroundIndex) : l.key;
      if (!scene.textures.exists(key)) continue;
      const sprite = scene.add
        .tileSprite(0, 0, scene.scale.width, scene.scale.height, key)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(l.key === 'bg' ? DEPTH.background : DEPTH.stars)
        .setAlpha(l.alpha);
      // The painted nebula is drawn large so its mirrored tiling isn't noticeable.
      if (l.key === 'bg') sprite.setTileScale(2.2, 2.2);
      this.layers.push({ sprite, rate: l.rate });
    }
  }

  resize(width: number, height: number): void {
    for (const l of this.layers) l.sprite.setSize(width, height);
  }

  update(camera: Phaser.Cameras.Scene2D.Camera): void {
    for (const l of this.layers) {
      // tilePosition is in texture pixels, so undo the tile scale to keep the parallax rate exact.
      l.sprite.tilePositionX = (camera.scrollX * l.rate) / l.sprite.tileScaleX;
      l.sprite.tilePositionY = (camera.scrollY * l.rate) / l.sprite.tileScaleY;
    }
  }
}
