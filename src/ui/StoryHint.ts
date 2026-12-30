/**
 * Shows a new control until the player has done the thing: a retro arrow steps
 * along where the stick is dragged, a ring pulses round a button, each with a
 * short pixel caption.
 */
import Phaser from 'phaser';
import { PixelTexture } from '../render/pixelTexture';
import { GLYPH_WIDTH, drawText } from '../story/pixel/font';
import { PixelGrid } from '../story/pixel/PixelGrid';
import type { Hint } from '../story/StoryMission';
import { pulse } from './pulse';

const PIXEL = 6;
const BUTTON = 122;
const CAPTION_PIXEL = 4;
const ARROW = 'story-arrow';
const COLOR = 0xffd23c;
const INK = 0x1a0f05;
/** Steps of the arrow's little walk, then a blink. */
const STEPS = 5;
const STEP_SECONDS = 0.13;

const CAPTIONS = { steer: 'DRAG TO FLY', fire: 'HOLD TO FIRE', charge: 'KEEP HOLDING', release: 'LET GO!', tap: 'LET GO, THEN TAP' } as const;
type Caption = keyof typeof CAPTIONS;

export interface HintTargets {
  stick: { x: number; y: number };
  fire: { x: number; y: number };
  /** The salvo is ready. */
  charged: boolean;
}

/** The arrow, pointing up. */
function arrowTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(ARROW)) return ARROW;
  const g = new PixelGrid(17, 17);
  g.poly([[8, 1], [15, 8.5], [11, 8.5], [11, 15], [5, 15], [5, 8.5], [1, 8.5]], [0xd98a12, COLOR, 0xfff3a8], (u, v) => 0.55 - u * 0.35 - v * 0.2);
  g.outline(INK);
  const tex = new PixelTexture(scene, ARROW, g.width, g.height);
  tex.show(g);
  return tex.key;
}

export class StoryHint {
  private readonly arrow: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly captions: Record<Caption, Phaser.GameObjects.Image>;
  private clock = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    this.arrow = scene.add.image(0, 0, arrowTexture(scene)).setScale(PIXEL).setDepth(depth).setVisible(false);
    this.ring = scene.add.graphics().setDepth(depth);
    this.captions = Object.fromEntries((Object.keys(CAPTIONS) as Caption[]).map((k) => {
      const words = CAPTIONS[k];
      const c = new PixelGrid(words.length * GLYPH_WIDTH + 3, 11);
      drawText(words, 2, 2, (x, y) => c.set(x, y, k === 'release' ? 0xffffff : COLOR));
      c.outline(INK);
      const t = new PixelTexture(scene, `story-caption-${k}`, c.width, c.height);
      t.show(c);
      return [k, scene.add.image(0, 0, t.key).setScale(CAPTION_PIXEL).setDepth(depth).setVisible(false)];
    })) as Record<Caption, Phaser.GameObjects.Image>;
  }

  update(dt: number, hint: Hint | null, at: HintTargets): void {
    this.clock = hint ? this.clock + dt : 0;
    const cycle = Math.floor(this.clock / STEP_SECONDS);
    const step = cycle % (STEPS + 2);
    const on = hint !== null && step < STEPS;
    const caption: Caption | null = hint === 'charge' && at.charged ? 'release' : hint;
    for (const k of Object.keys(this.captions) as Caption[]) this.captions[k].setVisible(k === caption);
    this.arrow.setVisible(on && hint === 'steer');
    this.ring.clear();
    if (!hint || !caption) return;
    const walk = step * PIXEL * 2;
    if (hint === 'steer') {
      // Up twice, then left twice.
      const left = Math.floor(cycle / (STEPS + 2)) % 4 >= 2;
      this.arrow.setAngle(left ? -90 : 0).setPosition(at.stick.x - (left ? 20 + walk : 0), at.stick.y - (left ? 0 : 20 + walk));
      this.captions.steer.setPosition(at.stick.x, at.stick.y - 215);
    } else {
      pulse(this.ring, at.fire.x, at.fire.y, BUTTON, this.clock);
      // A long caption stays on the screen.
      const image = this.captions[caption];
      image.setPosition(Math.min(at.fire.x, this.arrow.scene.scale.width - image.displayWidth / 2 - 24), at.fire.y - 300);
    }
  }
}
