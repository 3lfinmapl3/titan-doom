/**
 * The look through the pilot's visor in mission 3, laid over the flight:
 * painted layers that shift against each other as the player looks around.
 * What happens when is in story/film/SeatFilm.ts; it follows the mission's clock.
 */
import Phaser from 'phaser';
import * as sfx from '../audio/sounds';
import { COLORS } from '../config/display';
import { rockTexture } from '../render/hazardTextures';
import { TEX } from '../render/textures';
import * as film from '../story/film/SeatFilm';
import { Gaze } from '../ui/Gaze';
import { HelmetView } from '../ui/HelmetView';
import { text } from '../ui/screen';

export interface SeatData {
  time: () => number;
  /** Only for those who have seen it. */
  onSkip: (() => void) | null;
}

/** How far each layer shifts as the player looks aside, in shares of the screen: the nearer, the more. */
const SHIFT = { sky: 0.015, debris: 0.04, wreck: 0.075, shards: 0.13, look: 0.02 } as const;
const VIOLET = 0xa860ff;
const SHARDS = 15;
const FAR = 9;
/** Where the lamp hangs in her cockpit, from the middle of the painting, and how wide it is: shares of the picture's width. */
const LAMP = { x: 0.163, y: 0.012, size: 0.062 } as const;

interface Bit { img: Phaser.GameObjects.Image; x: number; y: number; speed: number; spin: number }

export class SeatScene extends Phaser.Scene {
  private data_!: SeatData;
  private gaze!: Gaze;
  private helmet!: HelmetView;
  private sky!: Phaser.GameObjects.Image;
  private far: Bit[] = [];
  private shards: Bit[] = [];
  private wreck!: Phaser.GameObjects.Image;
  private looks!: Record<'seat' | 'buckle', Phaser.GameObjects.Image>;
  private lamp!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Image;
  private core!: Phaser.GameObjects.Image;
  private rim!: Phaser.GameObjects.Image;
  private dark!: Phaser.GameObjects.Rectangle;
  private before = 0;

  constructor() {
    super('seat');
  }

  create(data: SeatData): void {
    this.data_ = data;
    this.before = 0;
    const { width: w, height: h } = this.scale;
    this.add.rectangle(w / 2, h / 2, w * 2, h * 2, 0x02030a);
    this.sky = this.add.image(0, 0, TEX.battleBg(3)).setTint(0x8a88b0);
    this.sky.setScale(Math.max((w * 1.1) / this.sky.width, (h * 1.1) / this.sky.height));
    const bits = (n: number, size: readonly [number, number], speed: number, tint: number): Bit[] => Array.from({ length: n }, (_, i) => {
      const s = size[0] + Math.random() * (size[1] - size[0]);
      const img = this.add.image(0, 0, rockTexture('yard', i % 5)).setTint(tint);
      img.setDisplaySize(s * w, (s * w * img.height) / img.width);
      return { img, x: (i + Math.random() * 0.7) / n * 1.5, y: 0.08 + Math.random() * 0.8, speed: speed * (0.7 + Math.random() * 0.6), spin: (Math.random() - 0.5) * 0.7 };
    });
    this.far = bits(FAR, [0.012, 0.035], 0.012, 0x5a5878);
    this.wreck = this.add.image(0, 0, TEX.sablePass);
    const light = (): Phaser.GameObjects.Image => this.add.image(0, 0, TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setTint(VIOLET).setAlpha(0);
    this.lamp = this.add.image(0, 0, TEX.lampViolet);
    this.glow = light();
    this.core = light().setTint(0xf0e2ff);
    this.shards = bits(SHARDS, [0.008, 0.03], 0.06, 0xb0a8c8);
    const look = (key: string): Phaser.GameObjects.Image => this.add.image(0, 0, key).setVisible(false);
    this.looks = { seat: look(TEX.sableSeat), buckle: look(TEX.sableBuckle) };
    this.helmet = new HelmetView(this, 40);
    this.helmet.fade(0, 1);
    this.rim = light().setDepth(45);
    this.dark = this.add.rectangle(w / 2, h / 2, w * 2, h * 2, 0x000000).setDepth(50);
    this.gaze = new Gaze(this);
    if (data.onSkip) {
      text(this, w - 40, h - 70, 'SKIP  »', 28, COLORS.uiText).setOrigin(1, 0.5).setPadding(28).setDepth(60).setInteractive({ useHandCursor: true }).on('pointerup', data.onSkip);
    }
  }

  override update(_time: number, deltaMs: number): void {
    const t = this.data_.time();
    const { width: w, height: h } = this.scale;
    this.gaze.update(Math.min(0.1, deltaMs / 1000));
    const look = film.look(t);
    // The view hardly obeys while something holds it.
    const free = look.at === 'space' ? 1 : 1 / 3;
    const [gx, gy] = [this.gaze.x * free, this.gaze.y * free];
    const cues = (at: number, play: () => void): void => {
      if (this.before < at && t >= at) play();
    };
    cues(film.BUCKLE_AT + 0.45, sfx.buckle);
    cues(1.6, () => sfx.groan(0.4));
    film.BLINKS.forEach((at) => cues(at, sfx.blink));
    this.before = t;

    const at = (img: Phaser.GameObjects.Image, x: number, y: number, shift: number): void => void img.setPosition(w * (x - gx * shift), h * (y - gy * shift));
    at(this.sky, 0.5, 0.5, SHIFT.sky);
    for (const [bits, shift] of [[this.far, SHIFT.debris], [this.shards, SHIFT.shards]] as const) {
      for (const b of bits) {
        at(b.img, 1.2 - ((b.speed * t + b.x) % 1.45), b.y, shift);
        b.img.setRotation(b.spin * t);
      }
    }
    const ship = film.wreck(t);
    // Just before the look jumps, the whole ship rushes closer.
    const rush = look.at === 'seat' ? 1 + look.zoom * 1.6 : 1;
    at(this.wreck, 0.5 + (ship.x - 0.5) * rush, 0.5 + (ship.y - 0.5) * rush, SHIFT.wreck);
    const wide = w * ship.size * rush;
    this.wreck.setRotation(ship.angle).setDisplaySize(wide, (wide * this.wreck.height) / this.wreck.width);
    this.light(film.lamp(t), wide, w, h);

    const shake = (): number => (Math.random() - 0.5) * look.shake * 0.035;
    const left = film.letGo(t);
    for (const key of ['seat', 'buckle'] as const) {
      const img = this.looks[key];
      const mine = look.at === key;
      const over = key === 'buckle' && left > 0;
      const on = mine || over || (key === 'seat' && look.at === 'buckle' && look.zoom < 1);
      img.setVisible(on);
      if (!on) continue;
      const cover = Math.max(w / img.width, h / img.height);
      const creep = mine || over ? (t - (key === 'seat' ? film.SEAT_AT : film.BUCKLE_AT)) * 0.009 : 0;
      img.setScale(cover * (mine ? 1.06 + 0.16 * look.zoom + creep : over ? 1.22 + creep : 1.24 + look.zoom * 1.5)).setAlpha(mine ? Math.min(1, look.zoom * 2.2) : over ? left : 1);
      at(img, 0.5 + shake(), 0.5 + shake(), SHIFT.look);
    }
    this.helmet.update(gx, gy);
    this.dark.setAlpha(film.dark(t));
  }

  /** The lamp is part of the ship and goes where she goes; when it blinks, some of it falls on the visor. */
  private light(lit: number, wide: number, w: number, h: number): void {
    const { x, y, rotation } = this.wreck;
    const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
    const [dx, dy] = [LAMP.x * wide, LAMP.y * wide];
    const [lx, ly] = [x + cos * dx - sin * dy, y + sin * dx + cos * dy];
    const size = LAMP.size * wide;
    const dim = Math.round(96 + 159 * lit);
    this.lamp.setPosition(lx, ly).setRotation(rotation).setDisplaySize(size, size).setTint(Phaser.Display.Color.GetColor(dim, dim, dim));
    this.glow.setPosition(lx, ly).setDisplaySize(size * 9, size * 9).setAlpha(0.06 + 0.86 * lit);
    this.core.setPosition(lx, ly).setDisplaySize(size * 1.6, size * 1.6).setAlpha(0.9 * lit);
    this.rim.setPosition(Phaser.Math.Clamp(lx, 0, w), h * 0.5).setDisplaySize(w * 1.1, h * 1.9).setAlpha(lit * 0.13);
  }
}
