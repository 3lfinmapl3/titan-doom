/**
 * A character on the radio: the painted suit, and the light behind the visor
 * that shows a mood. The paintings have dark visors; two bars of light narrow,
 * slant, flicker and blink on top, and pulse while the character talks.
 */
import Phaser from 'phaser';
import { CAST, VISOR_MOODS, type CastId, type Mood } from '../story/cast';
import { drawPilot } from '../story/pixel/pilot';
import { smooth } from '../story/pixel/SmoothGrid';
import { gridTexture } from '../render/pixelTexture';
import { TEX } from '../render/textures';

/** Where things are in a painting, in its own pixels. */
interface Bust {
  key: string;
  /** Makes the texture, if it isn't a loaded picture. */
  make?: (scene: Phaser.Scene, key: string) => void;
  crop: { x: number; y: number; size: number };
  /** Middle of each bar of light, and the size of one. */
  eyes: readonly [{ x: number; y: number }, { x: number; y: number }];
  bar: { width: number; height: number };
}

const PILOT_SCALE = 4;

const BUSTS: Readonly<Record<CastId, Bust>> = {
  pilot: {
    key: 'suit-pilot',
    make: (scene, key) => gridTexture(scene, key, drawPilot(0.2, smooth(PILOT_SCALE, 0.07))),
    crop: { x: 0, y: 0, size: 384 }, eyes: [{ x: 148, y: 162 }, { x: 232, y: 162 }], bar: { width: 44, height: 9 },
  },
  voss: {
    key: 'suit-voss', make: darkVisor,
    crop: { x: 213, y: 7, size: 214 }, eyes: [{ x: 303, y: 100 }, { x: 338, y: 100 }], bar: { width: 21, height: 4.6 },
  },
};

const BLINK_EVERY = 4.3;
const BLINK = 0.13;

export class SuitPortrait {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private readonly light: Phaser.GameObjects.Graphics;

  /** `side` is the edge of the square picture. */
  constructor(private readonly scene: Phaser.Scene, private readonly side: number) {
    this.body = scene.add.image(0, 0, '__WHITE');
    this.light = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.root = scene.add.container(0, 0, [this.body, this.light]);
  }

  /** `clock` runs all the time; `talking` while the line is still typing. */
  draw(who: CastId, mood: Mood, clock: number, talking: boolean): void {
    const bust = BUSTS[who];
    if (bust.make && !this.scene.textures.exists(bust.key)) bust.make(this.scene, bust.key);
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
      const slant = i === 0 ? m.slant : -m.slant;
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

/** The commander's painting has its visor lights painted in; this puts them out. */
function darkVisor(scene: Phaser.Scene, key: string): void {
  const src = scene.textures.get(TEX.commander).getSourceImage() as HTMLImageElement;
  const tex = scene.textures.createCanvas(key, src.width, src.height);
  if (!tex) return;
  const c = tex.context;
  c.drawImage(src, 0, 0);
  for (const [x, y, turn] of [[302, 112, 0.72], [340.5, 111.5, -0.72]] as const) {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.filter = 'blur(1.2px)';
    c.fillStyle = '#0a0709';
    c.beginPath();
    c.ellipse(0, 0, 11.5, 4.6, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  tex.refresh();
}
