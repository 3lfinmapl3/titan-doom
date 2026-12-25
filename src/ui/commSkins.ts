/**
 * The two looks of the story's comms panel. Both show the same CommView; which
 * one is used follows the look chosen for the story scenes.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { PixelTexture, gridTexture } from '../render/pixelTexture';
import { COMM_SHAPE, drawComm, speakerColor, type CommLayout, type CommView } from '../story/pixel/commPanel';
import { drawHoffman, talkingFace, type Face, type Mood } from '../story/pixel/hoffman';
import { drawPilot } from '../story/pixel/pilot';
import { SIGN_FPS, SIGN_FRAMES, drawSign, type Sign } from '../story/pixel/signal';
import { smooth } from '../story/pixel/SmoothGrid';

const PIXEL: Readonly<Record<CommLayout, number>> = { call: 4, field: 3 };
/** Size on screen, the same for both looks. */
export const commSize = (layout: CommLayout): { width: number; height: number } => ({
  width: COMM_SHAPE[layout].width * PIXEL[layout], height: COMM_SHAPE[layout].height * PIXEL[layout],
});

export interface CommSkin {
  /** The panel, centred on its position. */
  readonly root: Phaser.GameObjects.Container;
  draw(view: CommView): void;
}

export class PixelComm implements CommSkin {
  readonly root: Phaser.GameObjects.Container;
  private readonly tex: PixelTexture;

  constructor(scene: Phaser.Scene, layout: CommLayout) {
    const { width, height } = COMM_SHAPE[layout];
    this.tex = new PixelTexture(scene, `story-comm-${layout}`, width, height);
    this.root = scene.add.container(0, 0, [scene.add.image(0, 0, this.tex.key).setScale(PIXEL[layout])]);
  }

  draw(view: CommView): void {
    this.tex.show(drawComm(view));
  }
}

const FACE_SCALE = 4;
const FACE_GRAIN = 0.07;
const EDGE = 0x38e8ff;
/** Every face he can make, most needed first. */
const FACES: readonly Face[] = (['alert', 'stern', 'grief'] as const).flatMap((mood) => [
  ...([0, 1, 2] as const).map((mouth) => ({ mood, mouth, blink: false })), { mood, mouth: 0 as const, blink: true },
]);

export class PaintedComm implements CommSkin {
  readonly root: Phaser.GameObjects.Container;
  private readonly face: Phaser.GameObjects.Image;
  private readonly name: Phaser.GameObjects.Text;
  private readonly line: Phaser.GameObjects.Text;
  private readonly sheen: Phaser.GameObjects.Rectangle;
  private readonly side: number;

  constructor(private readonly scene: Phaser.Scene, private readonly layout: CommLayout) {
    const { width: w, height: h } = commSize(layout);
    const pad = layout === 'call' ? 20 : 12;
    this.side = h - pad * 2;
    const g = scene.add.graphics();
    g.fillGradientStyle(0x0b2032, 0x081726, 0x050c16, 0x050c16, 0.94).fillRect(-w / 2, -h / 2, w, h);
    g.lineStyle(2, EDGE, 0.75).strokeRect(-w / 2, -h / 2, w, h);
    g.lineStyle(6, EDGE, 1).lineBetween(-w / 2, -h / 2, -w / 2 + 70, -h / 2).lineBetween(w / 2 - 70, h / 2, w / 2, h / 2);
    const px = -w / 2 + pad + this.side / 2;
    g.fillGradientStyle(0x16405c, 0x0c2238, 0x081828, 0x081828, 1).fillRect(px - this.side / 2, -this.side / 2, this.side, this.side);
    g.lineStyle(2, EDGE, 0.35).strokeRect(px - this.side / 2, -this.side / 2, this.side, this.side);
    this.face = scene.add.image(px, 0, '__WHITE');
    this.sheen = scene.add.rectangle(px, 0, this.side, 26, EDGE, 0.07);
    const x = px + this.side / 2 + pad * 1.6;
    const size = layout === 'call' ? 36 : 30;
    const top = -h / 2 + pad + (layout === 'call' ? 16 : 6);
    this.name = scene.add.text(x, top, '', { fontFamily: FONT, fontSize: `${size * 0.8}px`, color: '#ffd27a' });
    this.line = scene.add.text(x, top + size * 1.5, '', { fontFamily: FONT, fontSize: `${size}px`, color: '#e6faff', lineSpacing: 8, wordWrap: { width: w / 2 - x - pad * 1.5 } });
    this.root = scene.add.container(0, 0, [g, this.face, this.sheen, this.name, this.line]);
    // Drawn one at a time before he is needed, so none holds up a frame while he talks.
    let next = 0;
    scene.time.addEvent({ delay: 70, repeat: FACES.length - 1, callback: () => this.hoffmanKey(FACES[next++]!) });
  }

  draw(v: CommView): void {
    const talking = v.shown < v.text.length;
    const s = v.speaker;
    const key = s.who === 'hoffman' ? this.hoffman(v.clock, talking, s.mood) : s.who === 'pilot' ? this.pilot(v.clock) : this.sign(s.sign, v.clock);
    const { crop } = COMM_SHAPE[this.layout];
    const k = this.face.setTexture(key).width / 96;
    // Crop to the panel's part of the bust, then centre that part.
    const zoom = this.side / (crop.w * k);
    this.face.setCrop(crop.x * k, crop.y * k, crop.w * k, crop.h * k).setScale(zoom);
    this.face.setOrigin((crop.x + crop.w / 2) / 96, (crop.y + crop.h / 2) / 96);
    // The picture settles as the line opens.
    this.face.setAlpha(v.age < 0.3 ? 0.35 + 0.65 * Math.abs(Math.sin(v.age * 34)) : 1);
    this.sheen.y = ((v.clock * 70) % (this.side - 26)) - this.side / 2 + 13;
    this.name.setText(v.name).setColor(`#${speakerColor(s).toString(16).padStart(6, '0')}`);
    // Wrap the whole line first, so words don't jump rows while it is typed.
    const rows = this.line.runWordWrap(v.text).split('\n').map((r) => r.trimEnd());
    let left = v.shown;
    this.line.setText(rows.map((row) => {
      const part = row.slice(0, Math.max(0, left));
      left -= row.length + 1;
      return part;
    }).join('\n'));
  }

  private hoffman(clock: number, talking: boolean, mood: Mood): string {
    const face = talkingFace(clock, talking, mood);
    return this.hoffmanKey(face.blink ? { ...face, mouth: 0 } : face);
  }

  private hoffmanKey(face: Face): string {
    const key = `painted-hoffman-${face.mood}-${face.mouth}-${face.blink}`;
    if (!this.scene.textures.exists(key)) gridTexture(this.scene, key, drawHoffman(face, smooth(FACE_SCALE, FACE_GRAIN)));
    return key;
  }

  private sign(sign: Sign, clock: number): string {
    const frame = Math.floor(clock * SIGN_FPS) % SIGN_FRAMES;
    const key = `painted-sign-${sign}-${frame}`;
    if (!this.scene.textures.exists(key)) gridTexture(this.scene, key, drawSign(sign, frame, smooth(FACE_SCALE, FACE_GRAIN)));
    return key;
  }

  private pilot(clock: number): string {
    // Eight steps of the visor's reflection are plenty.
    const step = Math.floor(clock * 3) % 8;
    const key = `painted-pilot-${step}`;
    if (!this.scene.textures.exists(key)) gridTexture(this.scene, key, drawPilot(step / 8, smooth(FACE_SCALE, FACE_GRAIN)));
    return key;
  }
}
