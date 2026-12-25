/**
 * A character on the radio: the painted suit, and the light behind the visor
 * that shows a mood. The paintings have dark visors; two bars of light narrow,
 * slant, flicker and blink on top, and pulse while the character talks.
 */
import Phaser from 'phaser';
import { CAST, VISOR_MOODS, type CastId, type Mood } from '../story/cast';
import { TEX } from '../render/textures';

/** Where things are in a painting, in its own pixels. */
interface Bust {
  key: string;
  crop: { x: number; y: number; size: number };
  /** Middle of each bar of light, and the size of one. */
  eyes: readonly [{ x: number; y: number }, { x: number; y: number }];
  bar: { width: number; height: number };
  /** How the head is held, radians. */
  tilt: number;
}

const BUSTS: Readonly<Record<CastId, Bust>> = {
  pilot: {
    key: TEX.portrait('pilot'), crop: { x: 72, y: 0, size: 512 }, eyes: [{ x: 272, y: 246 }, { x: 366, y: 224 }], bar: { width: 58, height: 12 }, tilt: -0.2,
  },
  voss: {
    key: TEX.portrait('voss'), crop: { x: 76, y: 0, size: 480 }, eyes: [{ x: 278, y: 214 }, { x: 342, y: 210 }], bar: { width: 42, height: 10 }, tilt: 0,
  },
};

const BLINK_EVERY = 4.3;
const BLINK = 0.13;

export class SuitPortrait {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private readonly light: Phaser.GameObjects.Graphics;

  /** `side` is the edge of the square picture. */
  constructor(scene: Phaser.Scene, private readonly side: number) {
    this.body = scene.add.image(0, 0, '__WHITE');
    this.light = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.root = scene.add.container(0, 0, [this.body, this.light]);
  }

  /** `clock` runs all the time; `talking` while the line is still typing. */
  draw(who: CastId, mood: Mood, clock: number, talking: boolean): void {
    const bust = BUSTS[who];
    this.body.setTexture(bust.key);
    const { width, height } = this.body;
    const { x, y, size } = bust.crop;
    const k = this.side / size;
    this.body.setCrop(x, y, size, size).setScale(k).setOrigin((x + size / 2) / width, (y + size / 2) / height);

    const m = VISOR_MOODS[mood];
    const blinking = clock % BLINK_EVERY < BLINK;
    const pulse = talking ? 0.78 + 0.22 * Math.sin(clock * 21) * Math.sin(clock * 13.3) : 0.9;
    const flicker = m.flicker > 0 && Math.sin(clock * 47) * Math.sin(clock * 31) > 0.55 ? 1 - m.flicker * 2 : 1;
    const glow = m.glow * pulse * flicker;
    const w = bust.bar.width * m.width * k;
    const h = bust.bar.height * (blinking ? 0.25 : m.height * (talking ? 1.12 : 1)) * k;
    const color = CAST[who].light;
    const g = this.light.clear();
    bust.eyes.forEach((e, i) => {
      const at = { x: (e.x - x - size / 2) * k, y: (e.y - y - size / 2) * k };
      const slant = bust.tilt + (i === 0 ? m.slant : -m.slant);
      for (const [grow, alpha] of [[2.6, 0.1], [1.7, 0.22], [1, 0.95]] as const) bar(g, at, w * (1 + (grow - 1) * 0.3), h * grow, slant, color, alpha * glow);
      bar(g, at, w * 0.78, h * 0.4, slant, 0xffffff, 0.75 * glow);
    });
  }
}

function bar(g: Phaser.GameObjects.Graphics, at: { x: number; y: number }, w: number, h: number, angle: number, color: number, alpha: number): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const points = ([[-0.5, 0], [-0.38, -0.5], [0.38, -0.5], [0.5, 0], [0.38, 0.5], [-0.38, 0.5]] as const)
    .map(([u, v]) => new Phaser.Math.Vector2(at.x + u * w * cos - v * h * sin, at.y + u * w * sin + v * h * cos));
  g.fillStyle(color, Phaser.Math.Clamp(alpha, 0, 1)).fillPoints(points, true);
}
