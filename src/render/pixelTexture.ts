/** Bridges between story pixel art (PixelGrid) and Phaser textures. */
import Phaser from 'phaser';
import { PixelGrid, posterize } from '../story/pixel/PixelGrid';

/** A texture that shows a PixelGrid with hard pixel edges. Call `show` again to change the picture. */
export class PixelTexture {
  private readonly tex: Phaser.Textures.CanvasTexture;

  constructor(scene: Phaser.Scene, readonly key: string, width: number, height: number) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    this.tex = scene.textures.createCanvas(key, width, height)!;
    this.tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    scene.events.once('shutdown', () => scene.textures.remove(key));
  }

  show(g: PixelGrid): void {
    this.tex.context.putImageData(new ImageData(g.data, g.width, g.height), 0, 0);
    this.tex.refresh();
  }
}

/** A permanent, smooth-scaled texture of a grid (the painted look). */
export function gridTexture(scene: Phaser.Scene, key: string, g: PixelGrid): void {
  const tex = scene.textures.createCanvas(key, g.width, g.height);
  if (!tex) return;
  tex.context.putImageData(new ImageData(g.data, g.width, g.height), 0, 0);
  tex.refresh();
}

export interface Reduction {
  width: number;
  height: number;
  /** Colour steps per channel, and how strongly they are dithered. */
  levels: number;
  dither: number;
  brightness?: number;
  /** Darkest value allowed; keeps near-black areas flat instead of speckled. */
  floor?: number;
}

/** Reduces a loaded picture to story pixels, so scenes share the game's own art. */
export function pixelsFrom(scene: Phaser.Scene, key: string, r: Reduction): PixelGrid {
  const g = new PixelGrid(r.width, r.height);
  const canvas = document.createElement('canvas');
  canvas.width = r.width;
  canvas.height = r.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(scene.textures.get(key).getSourceImage() as HTMLImageElement, 0, 0, r.width, r.height);
  const { data } = ctx.getImageData(0, 0, r.width, r.height);
  const gain = r.brightness ?? 1;
  const floor = r.floor ?? 0;
  for (let i = 0; i < data.length; i++) if (i % 4 !== 3) data[i] = Math.max(floor, data[i]! * gain);
  posterize(data, r.width, r.levels, r.dither);
  g.data.set(data);
  return g;
}
