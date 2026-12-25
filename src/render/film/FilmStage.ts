/**
 * Immediate-mode drawing in space: every frame, say what is where and the stage
 * draws it through the lens, far things first. Objects are reused between
 * frames, so nothing is created once a film is running.
 */
import Phaser from 'phaser';
import { along, NEAR, project, type Lens, type V3 } from '../../story/film/Lens';

export interface Paint {
  tint?: number;
  alpha?: number;
  /** Light instead of paint: adds to what is behind it. */
  glow?: boolean;
  /** Turn in the picture, radians. */
  angle?: number;
  originX?: number;
  originY?: number;
  /** Clouds: thins out within this distance of the lens, so flying through one doesn't blind it. */
  fade?: number;
  /** Nudges the order: units closer to the lens than it really is. */
  lift?: number;
}

interface Slot {
  frame: Phaser.GameObjects.Container;
  img: Phaser.GameObjects.Image;
  far: number;
}

export class FilmStage {
  private readonly slots: Slot[] = [];
  private used = 0;
  private lens!: Lens;
  readonly width: number;
  readonly height: number;

  constructor(private readonly scene: Phaser.Scene, private readonly depth: number) {
    this.width = scene.scale.width;
    this.height = scene.scale.height;
  }

  begin(lens: Lens): void {
    this.lens = lens;
    this.used = 0;
  }

  spot(p: V3): ReturnType<typeof project> {
    return project(this.lens, p, this.width, this.height);
  }

  /** Straight onto the picture, in pixels. `far` places it in the order. */
  flat(key: string, x: number, y: number, w: number, h: number, paint: Paint = {}, far = 0): void {
    const slot = this.slot(paint, far);
    if (!slot) return;
    slot.frame.setPosition(x, y).setRotation(0).setScale(1);
    slot.img.setTexture(key).setOrigin(paint.originX ?? 0.5, paint.originY ?? 0.5).setDisplaySize(w, h).setRotation(paint.angle ?? 0);
  }

  /** Always faces the lens. Size in units. */
  billboard(key: string, p: V3, w: number, h: number, paint: Paint = {}): void {
    const s = this.spot(p);
    if (s.depth <= NEAR || this.outside(s.x, s.y, Math.max(w, h) * s.scale)) return;
    // What comes at the lens fades just before it hits it.
    const close = Math.min(1, (s.depth - NEAR) / (60 + (paint.fade ?? 0)));
    this.flat(key, s.x, s.y, w * s.scale, h * s.scale, { ...paint, alpha: (paint.alpha ?? 1) * close }, s.depth);
  }

  /** A line of light from tail to head, `w` units thick at the head. */
  streak(key: string, tail: V3, head: V3, w: number, paint: Paint = {}): void {
    let from = this.spot(tail);
    const to = this.spot(head);
    if (to.depth <= NEAR && from.depth <= NEAR) return;
    // One end behind the lens: keep the part in front.
    if (from.depth <= NEAR || to.depth <= NEAR) {
      const k = (NEAR * 1.5 - from.depth) / (to.depth - from.depth);
      const cut = { x: tail.x + (head.x - tail.x) * k, y: tail.y + (head.y - tail.y) * k, z: tail.z + (head.z - tail.z) * k };
      if (from.depth <= NEAR) from = this.spot(cut);
      else return;
    }
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    this.flat(key, to.x, to.y, length + w * to.scale, w * to.scale, { originX: 1, ...paint, angle: Math.atan2(to.y - from.y, to.x - from.x) }, Math.min(to.depth, from.depth));
  }

  /** A flat picture lying in space: `right` and `down` are the directions its edges run in. */
  plate(key: string, p: V3, right: V3, down: V3, w: number, h: number, paint: Paint = {}): void {
    const s = this.spot(p);
    // Too close, a flat picture falls apart: it fades in from a little further out.
    const near = Math.min(1, (s.depth / Math.max(w, h) - 1) * 2.5);
    if (near <= 0 || this.outside(s.x, s.y, Math.max(w, h) * s.scale)) return;
    const slot = this.slot({ ...paint, alpha: (paint.alpha ?? 1) * near }, s.depth);
    if (!slot) return;
    // How a small step along each edge moves in the picture; good enough for anything much smaller than its distance.
    const step = Math.min(w, s.depth * 0.25);
    const u = this.spot(along(p, right, step));
    const v = this.spot(along(p, down, step));
    slot.img.setTexture(key).setOrigin(0.5).setScale(1);
    const kw = w / slot.img.width / step;
    const kh = h / slot.img.height / step;
    const a = (u.x - s.x) * kw;
    const b = (u.y - s.y) * kw;
    const c = (v.x - s.x) * kh;
    const d = (v.y - s.y) * kh;
    // Any such mapping is a turn, a stretch and another turn: one for the frame, one for the picture in it.
    const e = (a + d) / 2;
    const f = (a - d) / 2;
    const g = (b + c) / 2;
    const i = (b - c) / 2;
    const q = Math.hypot(e, i);
    const r = Math.hypot(f, g);
    const a1 = Math.atan2(g, f);
    const a2 = Math.atan2(i, e);
    slot.frame.setPosition(s.x, s.y).setRotation((a2 + a1) / 2).setScale(q + r, q - r);
    slot.img.setRotation((a2 - a1) / 2);
  }

  end(): void {
    const seen = this.slots.slice(0, this.used).sort((a, b) => b.far - a.far);
    seen.forEach((s, i) => s.frame.setDepth(this.depth + i * 1e-4));
    for (let i = this.used; i < this.slots.length; i++) this.slots[i]!.frame.setVisible(false);
  }

  destroy(): void {
    this.slots.forEach((s) => s.frame.destroy());
    this.slots.length = 0;
  }

  private outside(x: number, y: number, size: number): boolean {
    return x < -size || y < -size || x > this.width + size || y > this.height + size;
  }

  private slot(paint: Paint, far: number): Slot | null {
    const alpha = paint.alpha ?? 1;
    if (alpha <= 0.004) return null;
    let slot = this.slots[this.used];
    if (!slot) {
      const img = this.scene.add.image(0, 0, '__WHITE');
      slot = { img, frame: this.scene.add.container(0, 0, [img]).setScrollFactor(0), far: 0 };
      this.slots.push(slot);
    }
    this.used++;
    slot.far = far - (paint.lift ?? 0);
    slot.frame.setVisible(true);
    slot.img.setTint(paint.tint ?? 0xffffff).setAlpha(Math.min(1, alpha)).setBlendMode(paint.glow ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    return slot;
  }
}
