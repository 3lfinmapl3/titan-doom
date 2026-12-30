/**
 * What moves in the pictures of the station: the sky over the star table, the
 * Commander's map (Hologram.ts), stardust on the covered ship, the names on
 * the wall, windows and ferries behind the glass, chalk drawings and lamps.
 * Everything is placed in shares of the picture it belongs to.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { TEX } from '../render/textures';
import type { RoomPicture, RoomScript } from '../story/Room';
import { Hologram } from './Hologram';
import type { ToScreen } from './VisorSearch';

const HOLO = 0x6fd8ff;
const VIOLET = 0xb070ff;
const CHALK = 0x7fe9ff;

/** The last four plates that are still bright, and whose lamp burns in which colour. */
const PLATES = [
  { name: 'LARK', x: 0.285, color: 0xffc040 }, { name: 'SABLE', x: 0.43, color: VIOLET },
  { name: 'DACE', x: 0.57, color: 0x59e07a }, { name: 'CORIN', x: 0.715, color: 0xf2f6ff },
] as const;

/** A sky with a few worlds that still answer. The first of them is the one that goes out. */
const WORLDS = 74;
const ALIVE = 9;
const SKY = Array.from({ length: WORLDS }, (_, i) => {
  // Spread evenly over a ball.
  const y = 1 - ((i + 0.5) / WORLDS) * 2;
  return { y, r: Math.sqrt(1 - y * y), a: i * 2.39996, lit: i % Math.floor(WORLDS / ALIVE) === 4 };
});
const DYING = SKY.findIndex((s) => s.lit && s.y < 0.3);

interface Speck { x: number; y: number; phase: number; size: number }
const specks = (n: number, box: readonly [number, number, number, number]): Speck[] =>
  Array.from({ length: n }, () => ({ x: box[0] + Math.random() * (box[2] - box[0]), y: box[1] + Math.random() * (box[3] - box[1]), phase: Math.random() * 9, size: 1 + Math.random() * 2.2 }));

/** Two little drawings, as lines in a box of 1 by 1. */
type Stroke = readonly (readonly [number, number])[];
const FALCON: readonly Stroke[] = [
  [[0.5, 0.04], [0.62, 0.4], [0.96, 0.72], [0.62, 0.7], [0.56, 0.9], [0.44, 0.9], [0.38, 0.7], [0.04, 0.72], [0.38, 0.4], [0.5, 0.04]],
  [[0.46, 0.34], [0.54, 0.36], [0.53, 0.5], [0.46, 0.49], [0.46, 0.34]], [[0.47, 0.94], [0.45, 1.08]], [[0.54, 0.94], [0.56, 1.1]],
];
/** Crooked, and one engine is far too big. */
const HAMMER: readonly Stroke[] = [
  [[0.36, 0.12], [0.68, 0.06], [0.74, 0.6], [0.3, 0.66], [0.36, 0.12]], [[0.74, 0.3], [0.98, 0.34], [1.02, 0.96], [0.76, 0.9], [0.74, 0.58]],
  [[0.3, 0.4], [0.14, 0.44], [0.16, 0.64], [0.3, 0.62]], [[0.8, 1], [0.78, 1.2]], [[0.9, 1.02], [0.92, 1.26]], [[0.98, 1], [1.04, 1.18]], [[0.2, 0.68], [0.2, 0.76]],
  [[0.44, 0.2], [0.58, 0.18], [0.58, 0.32], [0.45, 0.33], [0.44, 0.2]],
];

/** The names under the drawings, as little ones write them. */
const SCRAWL = ([['FALCON', 0.302], ['HAMMER', 0.5]] as const).flatMap(([word, x]) => [...word].map((letter, i) => ({
  letter, x: x + (i - 2.5) * 0.0215, y: 0.585 + [0, 0.009, -0.006, 0.004, 0.011, -0.004][i]! * (x > 0.4 ? -1 : 1), turn: [-0.12, 0.08, -0.05, 0.14, -0.1, 0.09][i]!, size: [0.027, 0.024, 0.029, 0.025, 0.028, 0.024][i]!,
})));

export class RoomLife {
  readonly parts: Phaser.GameObjects.GameObject[];
  private readonly light: Phaser.GameObjects.Graphics;
  private readonly ink: Phaser.GameObjects.Graphics;
  private readonly glows: Phaser.GameObjects.Image[] = [];
  private readonly names: Phaser.GameObjects.Text[];
  private readonly sign: Phaser.GameObjects.Text;
  /** What the little ones have written under their ships. */
  private readonly scrawls: Phaser.GameObjects.Text[];
  private readonly holo: Hologram;
  private readonly dust = specks(90, [0.18, 0.34, 0.86, 0.78]);
  private readonly panes = specks(46, [0.04, 0.1, 0.72, 0.82]);
  private clock = 0;
  private lost = 0;
  private used = 0;

  constructor(private readonly scene: Phaser.Scene, depth: number) {
    this.light = scene.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    this.ink = scene.add.graphics().setDepth(depth);
    const word = (s: string, color: string): Phaser.GameObjects.Text => scene.add.text(0, 0, s, { fontFamily: FONT, fontSize: '34px', color }).setOrigin(0.5).setDepth(depth).setVisible(false);
    this.names = PLATES.map((p) => word(p.name, '#1c222c'));
    this.sign = word('THE WATCH', '#ffd9a0');
    this.scrawls = [...SCRAWL].map((s) => word(s.letter, '#7fe9ff'));
    this.holo = new Hologram(scene, depth + 1);
    for (let i = 0; i < 6; i++) this.glows.push(scene.add.image(0, 0, TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setVisible(false));
    this.parts = [this.light, this.ink, ...this.names, this.sign, ...this.scrawls, ...this.holo.parts, ...this.glows];
  }

  /** `alpha`: how far its picture has come up. */
  update(dt: number, script: RoomScript, picture: RoomPicture | null, alpha: number, at: ToScreen, gaze: { x: number }): void {
    this.clock += dt;
    this.lost += ((script.starLost ? 1 : 0) - this.lost) * Math.min(1, dt * 1.6);
    this.light.clear().setAlpha(alpha);
    this.ink.clear().setAlpha(alpha);
    this.used = 0;
    this.names.forEach((n) => n.setVisible(picture === 'deckWall'));
    this.sign.setVisible(picture === 'galleryGate');
    this.scrawls.forEach((s) => s.setVisible(picture === 'galleryDrawing'));
    this.holo.update(dt, picture === 'deckVoss' && script.map, alpha, at);
    if (picture === 'deckTable') this.sky(at, gaze.x);
    else if (picture === 'deckShip') this.stardust(at, gaze.x);
    else if (picture === 'deckWall') this.wall(at, alpha);
    else if (picture === 'galleryHub' || picture === 'galleryGlass') this.city(at, picture === 'galleryHub');
    else if (picture === 'galleryGate') this.gate(at, alpha);
    else if (picture === 'galleryLittle') this.draw(FALCON, at, 0.425, 0.2, 0.11);
    else if (picture === 'galleryDrawing') {
      this.city(at, false);
      this.draw(FALCON, at, 0.3, 0.3, 0.13);
      this.draw(HAMMER, at, 0.5, 0.3, 0.14);
      this.scrawl(at, alpha);
    } else if (picture === 'hammer') this.engines(script, at, alpha);
    else if (picture === 'sablePad') this.lamp(at, 0.54, 0.622, script.lamp * alpha, 1);
    else if (picture === 'deckRecorder') this.lamp(at, 0.6, 0.645, (0.5 + 0.2 * Math.sin(this.clock * 2)) * alpha, 0.35);
    for (let i = this.used; i < this.glows.length; i++) this.glows[i]!.setVisible(false);
  }

  private glow(x: number, y: number, size: number, color: number, alpha: number): void {
    const img = this.glows[this.used++];
    img?.setVisible(true).setPosition(x, y).setDisplaySize(size, size).setTint(color).setAlpha(alpha);
  }

  private sky(at: ToScreen, look: number): void {
    const { x, y, unit } = at(0.5, 0.31);
    const radius = unit * 0.17;
    const turn = this.clock * 0.06 + look * 1.4;
    this.light.lineStyle(1.5, HOLO, 0.22).strokeCircle(x, y, radius).strokeEllipse(x, y, radius * 2, radius * 0.5);
    const foot = at(0.5, 0.58);
    this.light.fillStyle(HOLO, 0.05).fillTriangle(foot.x, foot.y, x - radius, y, x + radius, y);
    SKY.forEach((s, i) => {
      const depth = Math.sin(s.a + turn) * s.r;
      const [px, py] = [x + Math.cos(s.a + turn) * s.r * radius, y + s.y * radius * 0.96 + depth * radius * 0.12];
      const near = 0.6 + 0.4 * depth;
      if (!s.lit) {
        this.light.fillStyle(0x5a86a8, 0.38 * near).fillCircle(px, py, 2.6);
        return;
      }
      // One last flare, then nothing.
      const k = i === DYING ? (this.lost > 0.02 ? Math.max(0, 1 - this.lost * 1.15) * (1 + Math.sin(this.lost * 22) * 0.5) : 1) : 1;
      if (k <= 0.02) return;
      this.light.fillStyle(0xffe9b0, 0.95 * near * k).fillCircle(px, py, 5 * (0.8 + 0.4 * near));
      this.light.fillStyle(0xffc860, 0.22 * near * k).fillCircle(px, py, 15);
    });
  }

  private stardust(at: ToScreen, look: number): void {
    for (const s of this.dust) {
      const glint = Math.pow(Math.max(0, Math.sin(this.clock * 0.9 + s.phase + look * 7)), 14);
      const p = at(s.x, s.y);
      this.light.fillStyle(0xffffff, 0.06 + glint * 0.8).fillCircle(p.x, p.y, s.size * (0.8 + glint));
    }
  }

  private wall(at: ToScreen, alpha: number): void {
    PLATES.forEach((p, i) => {
      const plate = at(p.x, 0.445);
      const lamp = at(p.x, 0.505);
      this.names[i]!.setPosition(plate.x, plate.y).setFontSize(plate.unit * 0.021).setAlpha(alpha * 0.92);
      this.glow(lamp.x, lamp.y, plate.unit * (0.1 + 0.008 * Math.sin(this.clock * 1.4 + i)), p.color, 0.85 * alpha);
      this.light.fillStyle(0xffffff, 0.85).fillCircle(lamp.x, lamp.y, plate.unit * 0.004);
    });
  }

  private city(at: ToScreen, far: boolean): void {
    for (const s of this.panes) {
      const p = at(far ? s.x * 0.36 : s.x, s.y);
      const on = Math.sin(this.clock * 0.25 + s.phase * 3) > 0.1;
      if (on) this.light.fillStyle(0xffd9a0, 0.5).fillRect(p.x, p.y, 3 + s.size, 2 + s.size * 0.6);
    }
    // Ferries between the decks.
    for (let i = 0; i < 4; i++) {
      const k = (this.clock * (0.018 + i * 0.006) + i * 0.27) % 1;
      const x = far ? 0.02 + k * 0.32 : i % 2 ? 0.75 - k * 0.7 : 0.03 + k * 0.7;
      const p = at(x, 0.24 + i * 0.13 + Math.sin(k * 5 + i) * 0.012);
      const edge = Math.min(1, k * 8, (1 - k) * 8);
      this.light.fillStyle(0xeafaff, 0.9 * edge).fillCircle(p.x, p.y, far ? 2.4 : 4).fillStyle(0xff8a5c, 0.6 * edge).fillCircle(p.x + (i % 2 ? 9 : -9), p.y, far ? 1.6 : 2.6);
    }
  }

  private gate(at: ToScreen, alpha: number): void {
    const p = at(0.5, 0.215);
    this.sign.setPosition(p.x, p.y).setFontSize(p.unit * 0.034).setAlpha(alpha * (0.88 + 0.12 * Math.sin(this.clock * 11) * Math.sin(this.clock * 3.1)));
  }

  /** In chalk: every line twice, not quite in the same place. */
  private draw(strokes: readonly Stroke[], at: ToScreen, x: number, y: number, size: number): void {
    const p = at(x, y);
    const s = size * p.unit;
    for (const [width, alpha, off] of [[5, 0.5, 0], [2, 0.75, 2.5]] as const) {
      this.ink.lineStyle(width, CHALK, alpha);
      for (const line of strokes) {
        for (let i = 1; i < line.length; i++) {
          const [a, b] = [line[i - 1]!, line[i]!];
          this.ink.lineBetween(p.x + a[0] * s + off, p.y + a[1] * s - off, p.x + b[0] * s - off, p.y + b[1] * s + off);
        }
      }
    }
  }

  /** Letter by letter, none of them quite straight. */
  private scrawl(at: ToScreen, alpha: number): void {
    SCRAWL.forEach(({ x, y, turn, size }, i) => {
      const p = at(x, y);
      this.scrawls[i]!.setPosition(p.x, p.y).setFontSize(Math.round(p.unit * size)).setRotation(turn).setAlpha(alpha * 0.85);
    });
  }

  private engines(script: RoomScript, at: ToScreen, alpha: number): void {
    const flicker = 0.85 + 0.15 * Math.sin(this.clock * 43);
    const { hammer, falcon } = script.engines;
    const p = at(0.94, 0.35);
    if (hammer > 0.02) this.glow(p.x, p.y, p.unit * (0.12 + 0.2 * hammer) * flicker, 0xff8a3c, 0.8 * hammer * alpha);
    if (script.fire > 0) this.burning(at, alpha);
    if (falcon > 0.02) this.glow(at(1, 0.8).x, at(1, 0.8).y, p.unit * 0.5 * flicker, 0x7fe9ff, 0.35 * falcon * alpha);
  }

  /** Small flames out of her big engine, and smoke. */
  private burning(at: ToScreen, alpha: number): void {
    const p = at(0.85, 0.315);
    const wild = 0.7 + 0.3 * Math.sin(this.clock * 23) * Math.sin(this.clock * 9.1);
    this.glow(p.x, p.y, p.unit * 0.16 * wild, 0xff7a2a, 0.9 * alpha);
    this.glow(p.x, p.y - p.unit * 0.012, p.unit * 0.055 * wild, 0xffe0a0, 0.95 * alpha);
    for (let i = 0; i < 9; i++) {
      const t = (this.clock * 0.42 + i / 9) % 1;
      const x = p.x + Math.sin(i * 2.4 + this.clock * 0.8) * p.unit * 0.02 * (0.4 + t) - t * p.unit * 0.03;
      this.ink.fillStyle(0x2a2430, 0.5 * (1 - t) * Math.min(1, t * 6)).fillCircle(x, p.y - t * p.unit * 0.17, p.unit * (0.008 + t * 0.026));
    }
  }

  private lamp(at: ToScreen, x: number, y: number, lit: number, size: number): void {
    const p = at(x, y);
    this.glow(p.x, p.y, p.unit * 0.42 * size, VIOLET, 0.75 * lit);
    this.glow(p.x, p.y, p.unit * 0.11 * size, 0xf0e0ff, 0.95 * lit);
  }
}
