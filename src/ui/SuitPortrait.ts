/**
 * A character on the radio: the painted suit with its dark visor, and two lamps
 * behind the glass. The lamps are part of the helmet, so they follow its shape
 * and stay where they are; what a character feels shows in how they burn
 * (story/visor.ts).
 */
import Phaser from 'phaser';
import { CAST, type CastId, type Mood } from '../story/cast';
import { lean, moodLight, settle, type VisorLight } from '../story/visor';
import { TEX } from '../render/textures';

type Point = readonly [x: number, y: number];

/** Where things are in a painting, in its own pixels. */
interface Bust {
  key: string;
  crop: { x: number; y: number; size: number };
  /** Each lamp as a curve along the glass: outer end, bend, inner end. The nearer one is longer. */
  lamps: readonly (readonly [Point, Point, Point])[];
  /** Thickest part of a lamp. */
  thick: number;
}

const BUSTS: Readonly<Record<CastId, Bust>> = {
  // The head is turned and tipped: the middle of the visor runs from (250, 210) to (305, 330).
  pilot: {
    key: TEX.portrait('pilot'), crop: { x: 72, y: 0, size: 512 }, thick: 11,
    lamps: [[[217, 224], [230, 238], [250, 242]], [[366, 200], [330, 224], [284, 235]]],
  },
  voss: {
    key: TEX.portrait('voss'), crop: { x: 76, y: 0, size: 480 }, thick: 9,
    lamps: [[[255, 193], [270, 209], [293, 216]], [[369, 190], [348, 208], [321, 216]]],
  },
  barrow: {
    key: TEX.portrait('barrow'), crop: { x: 80, y: 0, size: 500 }, thick: 13,
    lamps: [[[262, 196], [284, 212], [318, 214]], [[446, 192], [424, 210], [388, 214]]],
  },
  watch: {
    key: TEX.portrait('watch'), crop: { x: 0, y: 0, size: 512 }, thick: 10,
    lamps: [[[194, 166], [212, 181], [241, 187]], [[322, 166], [304, 181], [275, 187]]],
  },
  hauler: {
    key: TEX.portrait('hauler'), crop: { x: 0, y: 0, size: 512 }, thick: 11,
    lamps: [[[228, 160], [246, 174], [272, 178]], [[350, 160], [334, 174], [306, 178]]],
  },
  little: {
    key: TEX.portrait('little'), crop: { x: 0, y: 0, size: 512 }, thick: 14,
    lamps: [[[186, 252], [206, 270], [234, 272]], [[326, 252], [306, 270], [278, 272]]],
  },
  // Never seen on the panel: see ui/ScratchPanel.
  wrecker: { key: TEX.trophyWrecker, crop: { x: 0, y: 0, size: 512 }, thick: 1, lamps: [] },
};

type Layer = 'lamp' | 'spill';

export class SuitPortrait {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private readonly layers: Record<Layer, Phaser.GameObjects.Image>;
  private who: CastId | null = null;
  private light: VisorLight = { lamp: 0, spill: 0 };
  private clock = 0;

  /** `side` is the edge of the square picture. */
  constructor(private readonly scene: Phaser.Scene, private readonly side: number) {
    const image = (): Phaser.GameObjects.Image => scene.add.image(0, 0, '__WHITE');
    this.body = image();
    this.layers = { spill: image().setBlendMode(Phaser.BlendModes.ADD), lamp: image().setBlendMode(Phaser.BlendModes.ADD) };
    this.root = scene.add.container(0, 0, [this.body, this.layers.spill, this.layers.lamp]);
  }

  /** `clock` runs all the time; `talking` while the line is still typing; `age`: seconds since it began. */
  draw(who: CastId, mood: Mood, clock: number, talking: boolean, age: number): void {
    const goal = moodLight(mood, clock, talking, age);
    if (who !== this.who) {
      this.show(who);
      this.light = goal;
    }
    this.light = settle(this.light, goal, Phaser.Math.Clamp(clock - this.clock, 0, 0.25));
    this.clock = clock;
    this.layers.lamp.setAlpha(this.light.lamp);
    this.layers.spill.setAlpha(this.light.spill);
    this.sway(lean(mood, clock));
  }

  /** Mockery: the light leans over to one side and back, while the lamps stay where they are. */
  private sway(by: number): void {
    for (const img of [this.layers.lamp, this.layers.spill]) {
      const a = img.alpha;
      const [left, right] = [a * (1 - Math.max(0, by)), a * (1 - Math.max(0, -by))];
      if (by !== 0) img.setAlpha(left, right, left, right);
    }
  }

  private show(who: CastId): void {
    this.who = who;
    const bust = BUSTS[who];
    const { x, y, size } = bust.crop;
    const place = (img: Phaser.GameObjects.Image, key: string): void => {
      img.setTexture(key);
      img.setCrop(x, y, size, size).setScale(this.side / size).setOrigin((x + size / 2) / img.width, (y + size / 2) / img.height);
    };
    place(this.body, bust.key);
    for (const layer of ['spill', 'lamp'] as const) place(this.layers[layer], lampTexture(this.scene, who, layer, this.body.width, this.body.height));
  }
}

/** The lamps of a helmet on black, painted once: the lamps themselves, or the light around them. */
function lampTexture(scene: Phaser.Scene, who: CastId, layer: Layer, width: number, height: number): string {
  const key = `visor-${who}-${layer}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, width, height)!;
  const ctx = tex.getContext();
  const { lamps, thick } = BUSTS[who];
  const color = `#${CAST[who].light.toString(16).padStart(6, '0')}`;
  for (const curve of lamps) {
    if (layer === 'spill') {
      ctx.shadowColor = color;
      for (const [blur, alpha] of [[70, 0.5], [30, 0.6], [14, 0.6]] as const) {
        ctx.shadowBlur = blur;
        ctx.globalAlpha = alpha;
        blade(ctx, curve, thick * 1.3, color);
      }
      continue;
    }
    ctx.shadowColor = color;
    ctx.shadowBlur = 7;
    blade(ctx, curve, thick, color);
    ctx.shadowBlur = 3;
    ctx.shadowColor = '#ffffff';
    blade(ctx, curve, thick * 0.36, '#ffffff');
  }
  tex.refresh();
  return key;
}

/** A curve that is thickest towards its inner end and runs out to a point at the other. */
function blade(ctx: CanvasRenderingContext2D, [a, b, c]: readonly [Point, Point, Point], thick: number, color: string): void {
  const upper: Point[] = [];
  const lower: Point[] = [];
  const STEPS = 24;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const s = 1 - t;
    const x = s * s * a[0] + 2 * s * t * b[0] + t * t * c[0];
    const y = s * s * a[1] + 2 * s * t * b[1] + t * t * c[1];
    const dx = s * (b[0] - a[0]) + t * (c[0] - b[0]);
    const dy = s * (b[1] - a[1]) + t * (c[1] - b[1]);
    const len = Math.hypot(dx, dy) || 1;
    const half = (thick / 2) * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75) * 0.94 + 0.02), 0.6);
    upper.push([x - (dy / len) * half, y + (dx / len) * half]);
    lower.push([x + (dy / len) * half, y - (dx / len) * half]);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  [...upper, ...lower.reverse()].forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
}
