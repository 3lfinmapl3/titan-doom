/** Things only a story mission has in its world: the rings of the course, and the light between the wrecks. */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import type { StoryMission } from '../story/StoryMission';
import { TEX } from './textures';

/** Ring size across the way through, and how flat it looks from above. */
const WIDE = 400;
const FLAT = 0.42;
const COLOR = { next: 0xffc24a, waiting: 0x7f6a4a, passed: 0x5cff8a, missed: 0x443c36 } as const;
/** The light in the corner: how far inside the picture, and how big. Small enough for Barrow to miss it. */
const EDGE = { x: 165, y: 72 } as const;
const LIGHT = 210;
/** Lark's colour. Nobody says so. */
const GOLD = { glow: 0xffb82e, core: 0xfff0c4 } as const;
/** Sable's. */
const VIOLET = { glow: 0xa050ff, core: 0xeadcff } as const;
const LURE = 0xff8a1e;

interface Ring {
  far: Phaser.GameObjects.Image;
  near: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
}

export class StoryProps {
  private readonly rings = new Map<number, Ring>();
  private readonly light: Phaser.GameObjects.Image;
  private readonly core: Phaser.GameObjects.Image;
  private readonly lure: Phaser.GameObjects.Image;
  private clock = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly mission: StoryMission) {
    const lamp = (): Phaser.GameObjects.Image => scene.add.image(0, 0, TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.effects).setVisible(false);
    this.light = lamp().setTint(GOLD.glow);
    this.core = lamp().setTint(GOLD.core);
    this.lure = lamp().setTint(LURE);
  }

  render(dt: number, view: Phaser.Geom.Rectangle): void {
    this.clock += dt;
    this.drawRings();
    this.drawSignal(view);
    this.drawLure();
  }

  private drawLure(): void {
    const { lure } = this.mission;
    this.lure.setVisible(lure !== null);
    if (!lure) return;
    const beat = 0.5 + 0.5 * Math.sin(this.clock * 5.5);
    const size = 170 + 110 * beat;
    this.lure.setPosition(lure.x, lure.y).setDisplaySize(size, size).setAlpha(0.35 + 0.6 * beat);
  }

  private drawRings(): void {
    const { gates } = this.mission;
    for (const [id, ring] of this.rings) {
      if (gates.some((g) => g.id === id)) continue;
      [ring.far, ring.near, ring.glow].forEach((o) => o.destroy());
      this.rings.delete(id);
    }
    for (const g of gates) {
      const ring = this.rings.get(g.id) ?? this.addRing(g.id);
      const gone = g.state === 'passed' || g.state === 'missed';
      const fade = gone ? Math.max(0, 1 - g.age / 1.2) : 1;
      const pop = g.state === 'passed' ? 1 + Math.min(0.35, g.age * 0.6) : 1;
      const beat = g.state === 'next' ? 0.75 + 0.25 * Math.sin(this.clock * 6) : 1;
      const tint = g.state === 'next' ? 0xffffff : g.state === 'waiting' ? 0x9a8f86 : COLOR[g.state];
      for (const half of [ring.far, ring.near]) {
        half.setPosition(g.x, g.y).setRotation(g.angle + Math.PI / 2).setDisplaySize(WIDE * pop, WIDE * FLAT * pop).setTint(tint).setAlpha(fade * (g.state === 'waiting' ? 0.75 : 1));
      }
      ring.glow.setPosition(g.x, g.y).setRotation(g.angle + Math.PI / 2).setDisplaySize(WIDE * 1.5 * pop, WIDE * 0.8 * pop).setTint(COLOR[g.state]).setAlpha(fade * beat * (g.state === 'next' ? 0.4 : g.state === 'passed' ? 0.42 : 0.08));
    }
  }

  /** The near half is drawn over the ship, the far half under it: that is what "through" looks like. */
  private addRing(id: number): Ring {
    const half = (depth: number): Phaser.GameObjects.Image => this.scene.add.image(0, 0, TEX.gate).setDepth(depth);
    const { width, height } = this.scene.textures.get(TEX.gate).getSourceImage();
    const ring = {
      far: half(DEPTH.ships - 5).setCrop(0, 0, width, height / 2),
      near: half(DEPTH.ships + 5).setCrop(0, height / 2, width, height / 2),
      glow: this.scene.add.image(0, 0, TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.portals),
    };
    this.rings.set(id, ring);
    return ring;
  }

  private drawSignal(view: Phaser.Geom.Rectangle): void {
    const { signal } = this.mission;
    for (const o of [this.light, this.core]) o.setVisible(signal !== null);
    if (!signal) return;
    const color = signal.color === 'violet' ? VIOLET : GOLD;
    this.light.setTint(color.glow);
    this.core.setTint(color.core);
    const x = Phaser.Math.Clamp(signal.x, view.left + EDGE.x, view.right - EDGE.x);
    const y = Phaser.Math.Clamp(signal.y, view.top + EDGE.y, view.bottom - EDGE.y);
    this.light.setPosition(x, y).setDisplaySize(LIGHT * signal.power, LIGHT * signal.power).setAlpha(signal.lit * 0.8);
    this.core.setPosition(x, y).setDisplaySize(LIGHT * 0.24 * signal.power, LIGHT * 0.24 * signal.power).setAlpha(signal.lit);
  }
}
