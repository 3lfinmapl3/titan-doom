/**
 * Turns the game's name into the Alien Tech crystal and back, like a projector
 * losing its signal: both pictures are cut into horizontal bands that tear
 * sideways, flicker and cross over one by one. Colours never change.
 */
import Phaser from 'phaser';
import { TEX } from '../render/textures';

const BANDS = 18;
/** The picture jumps this often, so it reads as a bad signal rather than a slide. */
const JUMP_MS = 34;
/** Share of the change each band takes to cross over. */
const CROSS = 0.3;

interface Band {
  word: Phaser.GameObjects.Image;
  crystal: Phaser.GameObjects.Image;
  /** Point of the change (0..1) at which this band starts to cross. */
  at: number;
}

export class GlitchMorph {
  readonly root: Phaser.GameObjects.Container;
  private readonly bands: Band[] = [];
  private readonly reach: number;

  /** `word`: texture key of the finished lettering. Both pictures are centred on (0, 0). */
  constructor(private readonly scene: Phaser.Scene, word: string, crystalSize: number) {
    const w = scene.textures.getFrame(word);
    const c = scene.textures.getFrame(TEX.tech);
    const k = crystalSize / c.height;
    const height = Math.max(w.height, crystalSize);
    this.reach = crystalSize * 0.16;
    this.root = scene.add.container(0, 0).setVisible(false);
    for (let i = 0; i < BANDS; i++) {
      const top = (i / BANDS - 0.5) * height;
      const bottom = ((i + 1) / BANDS - 0.5) * height;
      const slice = (key: string, fw: number, fh: number, scale: number) => {
        const img = scene.add.image(0, 0, key).setScale(scale);
        const y0 = Phaser.Math.Clamp(top / scale + fh / 2, 0, fh);
        const y1 = Phaser.Math.Clamp(bottom / scale + fh / 2, 0, fh);
        return img.setCrop(0, y0, fw, y1 - y0).setVisible(y1 > y0);
      };
      const band = { word: slice(word, w.width, w.height, 1), crystal: slice(TEX.tech, c.width, c.height, k), at: Math.random() * (1 - CROSS) };
      this.bands.push(band);
      this.root.add([band.word, band.crystal]);
    }
  }

  /** Runs the change over `ms`; `to`: what is left standing. */
  play(to: 'word' | 'crystal', ms: number, onDone: () => void): void {
    this.draw(to === 'crystal' ? 0 : 1);
    this.root.setVisible(true);
    let last = -Infinity;
    this.scene.tweens.addCounter({
      from: 0, to: 1, duration: ms, ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const now = this.scene.time.now;
        if (now - last < JUMP_MS) return;
        last = now;
        const k = tw.getValue() ?? 1;
        this.draw(to === 'crystal' ? k : 1 - k);
      },
      onComplete: () => {
        this.draw(to === 'crystal' ? 1 : 0);
        onDone();
      },
    });
  }

  /** `k`: 0 = the word, 1 = the crystal. The signal is worst half-way. */
  private draw(k: number): void {
    const storm = Math.sin(Math.PI * k);
    const roll = (Math.random() - 0.5) * this.reach * 0.4 * storm;
    for (const b of this.bands) {
      const p = Phaser.Math.Clamp((k - b.at) / CROSS, 0, 1);
      const torn = Math.random() < 0.55 * storm ? (Math.random() - 0.5) * 2 * this.reach * storm : 0;
      const light = 1 - Math.random() * 0.6 * storm;
      b.word.setX(roll + torn).setAlpha((1 - p) * light);
      b.crystal.setX(roll - torn).setAlpha(p * light);
    }
  }
}

/** Keeps `paint`'s canvas as a texture under `key` (once) and returns the key. */
export function wordTexture(scene: Phaser.Scene, key: string, width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void): string {
  if (scene.textures.exists(key)) return key;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  paint(canvas.getContext('2d')!);
  scene.textures.addCanvas(key, canvas);
  return key;
}
