/**
 * Draws the story's wreck field: pieces of the game's own aliens, broken off
 * and burnt out, and mines that pulse red, faster the closer the ship is.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import { Rng } from '../core/rng';
import { WRECK_LOOKS, type DebrisField, type Mine, type Wreck } from '../story/DebrisField';
import type { World } from '../sim/World';
import { TEX } from './textures';

/** Part of the alien's picture each wreck is torn from, as shares of its size. */
const LOOKS: readonly { key: string; x: number; y: number; w: number; h: number }[] = [
  { key: TEX.juggernautBare, x: 0, y: 0, w: 0.55, h: 1 },
  { key: TEX.alien('medic'), x: 0.45, y: 0, w: 0.55, h: 0.8 },
  { key: TEX.juggernautCracked, x: 0.2, y: 0.4, w: 0.8, h: 0.6 },
  { key: TEX.alien('drone'), x: 0, y: 0.25, w: 0.7, h: 0.75 },
  { key: TEX.alien('splitter'), x: 0.3, y: 0, w: 0.7, h: 0.7 },
];
/** Texture size of a wreck, and how much of it the piece fills. */
const WRECK_PIXELS = 256;
const wreckTexture = (look: number): string => `story-wreck-${look}`;
const MINE_TEX = 'story-mine';
const MINE_SIZE = 74;

export class DebrisRenderer {
  private readonly wrecks = new Map<Wreck, Phaser.GameObjects.Image>();
  private readonly mines = new Map<Mine, { body: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; phase: number }>();

  constructor(private readonly scene: Phaser.Scene, private readonly field: DebrisField, private readonly world: World) {
    if (scene.textures.exists(MINE_TEX)) return;
    drawMineTexture(scene);
    LOOKS.forEach((_, i) => drawWreckTexture(scene, i));
  }

  render(dt: number): void {
    for (const w of this.field.wrecks) {
      let img = this.wrecks.get(w);
      if (!img) {
        img = this.scene.add.image(0, 0, wreckTexture(w.look % WRECK_LOOKS)).setDepth(DEPTH.portals);
        img.setDisplaySize(w.radius * 2.3, w.radius * 2.3);
        this.wrecks.set(w, img);
      }
      img.setPosition(w.x, w.y).setRotation(w.angle);
    }
    this.drop(this.wrecks, this.field.wrecks, (img) => img.destroy());

    const p = this.world.player;
    for (const m of this.field.mines) {
      let view = this.mines.get(m);
      if (!view) {
        const glow = this.scene.add.image(0, 0, TEX.glow).setTint(0xff2a2a).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.portals + 1);
        view = { glow, body: this.scene.add.image(0, 0, MINE_TEX).setDisplaySize(MINE_SIZE, MINE_SIZE).setDepth(DEPTH.portals + 2), phase: 0 };
        this.mines.set(m, view);
      }
      const near = Phaser.Math.Clamp(1 - (Math.hypot(m.x - p.x, m.y - p.y) - m.trigger) / 700, 0, 1);
      view.phase += dt * (m.fuse !== null ? 60 : 4 + near * 16);
      const lit = 0.5 + Math.sin(view.phase) * 0.5;
      const size = 110 + near * 130 + lit * 50;
      view.glow.setPosition(m.x, m.y).setDisplaySize(size, size).setAlpha(0.25 + lit * 0.65);
      view.body.setPosition(m.x, m.y).setRotation(view.body.rotation + dt * 0.5);
    }
    this.drop(this.mines, this.field.mines, ({ body, glow }) => {
      body.destroy();
      glow.destroy();
    });
  }

  /** Lets go of pictures whose object is gone. */
  private drop<K, V>(shown: Map<K, V>, live: readonly K[], destroy: (v: V) => void): void {
    if (shown.size === live.length) return;
    for (const [k, v] of shown) {
      if (live.includes(k)) continue;
      destroy(v);
      shown.delete(k);
    }
  }
}

/** Tears a jagged, burnt-out piece from an alien's picture, with embers along the break. */
function drawWreckTexture(scene: Phaser.Scene, index: number): void {
  const look = LOOKS[index]!;
  const size = WRECK_PIXELS;
  const tex = scene.textures.createCanvas(wreckTexture(index), size, size);
  if (!tex) return;
  const c = tex.context;
  const src = scene.textures.get(look.key).getSourceImage() as HTMLImageElement;
  const rng = new Rng(index + 11);
  const teeth = 26;
  const edge = Array.from({ length: teeth }, (_, i) => {
    const a = (i / teeth) * Math.PI * 2;
    const r = size * (i % 2 ? rng.range(0.42, 0.49) : rng.range(0.32, 0.42));
    return { x: size / 2 + Math.cos(a) * r, y: size / 2 + Math.sin(a) * r };
  });
  const outline = () => {
    c.beginPath();
    edge.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
  };
  c.save();
  outline();
  c.clip();
  c.drawImage(src, look.x * src.width, look.y * src.height, look.w * src.width, look.h * src.height, 0, 0, size, size);
  c.restore();
  // Dead metal: the living glow goes out.
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(26, 30, 44, 0.62)';
  c.fillRect(0, 0, size, size);
  c.lineJoin = 'round';
  for (const [width, color] of [[16, 'rgba(8, 8, 14, 0.75)'], [5, 'rgba(255, 110, 40, 0.55)']] as const) {
    outline();
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  c.globalCompositeOperation = 'source-over';
  tex.refresh();
}

/** A dark spiked ball with a red lens. */
function drawMineTexture(scene: Phaser.Scene): void {
  const size = 128;
  const tex = scene.textures.createCanvas(MINE_TEX, size, size);
  if (!tex) return;
  const c = tex.context;
  c.translate(size / 2, size / 2);
  for (let i = 0; i < 8; i++) {
    c.save();
    c.rotate((i / 8) * Math.PI * 2);
    c.fillStyle = '#4a4f60';
    c.beginPath();
    c.moveTo(30, -8);
    c.lineTo(60, 0);
    c.lineTo(30, 8);
    c.fill();
    c.restore();
  }
  const shell = c.createRadialGradient(-14, -16, 4, 0, 0, 42);
  shell.addColorStop(0, '#7d8498');
  shell.addColorStop(0.45, '#333746');
  shell.addColorStop(1, '#0d0e15');
  c.fillStyle = shell;
  c.beginPath();
  c.arc(0, 0, 40, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#12131b';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-40, 0);
  c.lineTo(40, 0);
  c.moveTo(0, -40);
  c.lineTo(0, 40);
  c.stroke();
  const lens = c.createRadialGradient(0, 0, 1, 0, 0, 15);
  lens.addColorStop(0, '#ffe3d0');
  lens.addColorStop(0.4, '#ff3a3a');
  lens.addColorStop(1, '#5a0712');
  c.fillStyle = lens;
  c.beginPath();
  c.arc(0, 0, 15, 0, Math.PI * 2);
  c.fill();
  tex.refresh();
}
