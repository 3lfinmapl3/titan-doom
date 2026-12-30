/** Draws what mission 3 has in its world (story/Stage.ts): the runway of The Base, haulers, lights in the dark, smoke, Sable's lamp, and what is left of her on the cables. */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import type { Stage } from '../story/Stage';
import { CABLE, TAIL_RADIUS, type Tow } from '../story/Tow';
import { SpritePool } from './SpritePool';
import { TEX } from './textures';

const UP = Math.PI / 2;
const VIOLET = 0xb070ff;
const SICKLY = 0xc8f03c;
/** The deck: half its width, how far it reaches behind the pads, its lamps, and how wide the lit strip is. */
const DECK = { half: 1500, behind: 1500, lamps: 20, lampX: 330, strip: 760 } as const;
const HAULER = 330;
/** Length of what is left of her front. */
const NOSE = 250;
/** Smoke: clouds per second at full power, and how long each hangs in the air. */
const SMOKE = { rate: 16, life: 1.5 } as const;

interface Cloud { img: Phaser.GameObjects.Image; age: number; vx: number; vy: number; size: number; dark: boolean }

export class StageProps {
  private readonly under: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;
  private readonly bodies: SpritePool;
  private readonly lights: SpritePool;
  private deck: Phaser.GameObjects.GameObject[] | null = null;
  private readonly clouds: Cloud[] = [];
  private readonly owed = new Map<string, number>();
  private clock = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly stage: Stage) {
    this.under = scene.add.graphics().setDepth(DEPTH.ships - 3);
    this.over = scene.add.graphics().setDepth(DEPTH.effects).setBlendMode(Phaser.BlendModes.ADD);
    this.bodies = new SpritePool(scene, DEPTH.aliens - 2);
    this.lights = new SpritePool(scene, DEPTH.effects, Phaser.BlendModes.ADD);
    if (stage.deck) this.deck = this.build(stage.deck.edge);
  }

  render(dt: number): void {
    this.clock += dt;
    this.under.clear();
    this.over.clear();
    this.bodies.begin();
    this.lights.begin();
    this.runway();
    this.stage.haulers.forEach((h, i) => this.hauler(h, i));
    this.stage.eyes.forEach((e, i) => this.eye(e, i));
    this.lamp();
    this.tow();
    this.nose();
    this.smoke(dt);
    this.bodies.end();
    this.lights.end();
  }

  private light(id: number, x: number, y: number, size: number, color: number, alpha: number): void {
    this.lights.get(id, TEX.glow).img.setPosition(x, y).setDisplaySize(size, size).setTint(color).setAlpha(alpha);
  }

  /** Plates, the lit strip down the middle, and a ragged shadow where it ends. */
  private build(edge: number): Phaser.GameObjects.GameObject[] {
    const { scene } = this;
    const length = DECK.behind - edge;
    const y = (DECK.behind + edge) / 2;
    const plates = scene.add.tileSprite(0, y, DECK.half * 2, length, TEX.stationHull).setDepth(DEPTH.portals - 4).setTint(0x8f93b8).setTileScale(0.8);
    const g = scene.add.graphics().setDepth(DEPTH.portals - 3);
    g.fillStyle(0x0a0d18, 0.62).fillRect(-DECK.strip / 2, edge, DECK.strip, length);
    g.lineStyle(6, 0x6a58b8, 0.8).lineBetween(-DECK.strip / 2, edge, -DECK.strip / 2, DECK.behind).lineBetween(DECK.strip / 2, edge, DECK.strip / 2, DECK.behind);
    g.fillStyle(0xd9c27a, 0.5);
    for (let at = DECK.behind - 200; at > edge + 200; at -= 320) g.fillRect(-9, at - 90, 18, 180);
    for (const x of [-135, 155]) g.lineStyle(5, 0xffc21a, 0.55).strokeCircle(x, 10, 118);
    // The rim, with its lamps, and the dark below it.
    g.fillStyle(0x3a3560, 1).fillRect(-DECK.half, edge - 26, DECK.half * 2, 46).fillStyle(0x05060f, 0.7).fillRect(-DECK.half, edge - 60, DECK.half * 2, 34);
    return [plates, g];
  }

  private runway(): void {
    const { deck } = this.stage;
    if (!deck) {
      this.deck?.forEach((o) => o.destroy());
      this.deck = null;
      return;
    }
    // Lamps run ahead of the ships, faster and faster.
    const run = this.clock * 0.5 + this.clock * this.clock * 0.22;
    for (let i = 0; i < DECK.lamps; i++) {
      const y = 260 + ((deck.edge - 260) * i) / (DECK.lamps - 1);
      const lit = 0.25 + 0.75 * Math.max(0, 1 - ((((run - i / DECK.lamps) % 1) + 1) % 1) * 3.2);
      for (const side of [-1, 1]) {
        this.light(1000 + i * 2 + (side > 0 ? 1 : 0), side * DECK.lampX, y, 70 + 130 * lit, VIOLET, 0.35 + 0.6 * lit);
        this.over.fillStyle(0xf0e4ff, lit).fillCircle(side * DECK.lampX, y, 7);
      }
    }
  }

  private hauler(h: Stage['haulers'][number], i: number): void {
    const { img } = this.bodies.get(100 + i, TEX.traffic(h.look));
    const angle = h.broken ? h.angle + this.clock * 0.02 : h.angle;
    const wide = img.frame.width / img.frame.height;
    img.setTexture(TEX.traffic(h.look)).setPosition(h.x, h.y).setRotation(angle + UP).setDisplaySize(HAULER * Math.min(1, wide), HAULER / Math.max(1, wide)).setTint(h.broken ? 0x6b6570 : 0xd8dcea);
    if (h.broken) {
      // Somebody is welding.
      const spark = Math.max(0, Math.sin(this.clock * 31) * Math.sin(this.clock * 2.3));
      this.light(3000 + i, h.x + 60, h.y - 40, 60 + 150 * spark, SICKLY, 0.9 * spark);
      return;
    }
    const greet = Math.sin((this.clock + h.phase) * 4) > 0 ? 1 : 0.25;
    for (const side of [-1, 1]) {
      const [x, y] = [h.x + Math.cos(angle) * HAULER * 0.4 - Math.sin(angle) * side * 34, h.y + Math.sin(angle) * HAULER * 0.4 + Math.cos(angle) * side * 34];
      this.light(3000 + i * 2 + (side > 0 ? 1 : 0), x, y, 120, 0xffd9a0, 0.85 * greet);
    }
  }

  /** Two small lamps each, waking up one after the other. */
  private eye(e: Stage['eyes'][number], i: number): void {
    const age = this.stage.clock - e.at;
    if (age < 0) return;
    const flicker = age < 0.35 ? Math.max(0, Math.sin(age * 60)) : 0.85 + 0.15 * Math.sin(this.clock * 3 + i);
    for (const side of [-1, 1]) this.light(4000 + i * 2 + (side > 0 ? 1 : 0), e.x + side * 19, e.y, 46, SICKLY, 0.95 * flicker);
  }

  private lamp(): void {
    const { lamp } = this.stage;
    if (!lamp) return;
    this.bodies.get(1, TEX.lampViolet).img.setPosition(lamp.x, lamp.y).setRotation(lamp.angle).setDisplaySize(52, 52).setDepth(DEPTH.ships + 2).clearTint();
    this.light(1, lamp.x, lamp.y, 230 + 20 * Math.sin(this.clock * 3), VIOLET, 0.85);
    this.light(2, lamp.x, lamp.y, 60, 0xf0e0ff, 0.9);
  }

  private cable(tow: Tow): void {
    const p = tow.by;
    if (tow.hooked) {
      const d = Math.hypot(tow.x - p.x, tow.y - p.y);
      const sag = Math.max(0, CABLE - d) * 0.5;
      const [nx, ny] = [-(tow.y - p.y) / Math.max(1, d), (tow.x - p.x) / Math.max(1, d)];
      const middle = { x: (p.x + tow.x) / 2 + nx * sag, y: (p.y + tow.y) / 2 + ny * sag };
      const line = (width: number, color: number, alpha: number): void => {
        this.under.lineStyle(width, color, alpha).beginPath().moveTo(p.x, p.y);
        for (let i = 1; i <= 10; i++) {
          const k = i / 10;
          const j = 1 - k;
          this.under.lineTo(j * j * p.x + 2 * j * k * middle.x + k * k * tow.x, j * j * p.y + 2 * j * k * middle.y + k * k * tow.y);
        }
        this.under.strokePath();
      };
      line(10, 0x0c0a10, 0.9);
      line(5, tow.strain > 0.3 ? 0xffc070 : 0xa89c90, 1);
    }
  }

  private tow(): void {
    const { tow } = this.stage;
    if (!tow) return;
    this.cable(tow);
    const { img } = this.bodies.get(2, TEX.sableTail);
    img.setPosition(tow.x, tow.y).setRotation(tow.angle + UP).setDisplaySize(TAIL_RADIUS * 2.7, TAIL_RADIUS * 2.7).setDepth(DEPTH.ships - 2);
  }

  /** Her front, with the lamp in its cage: still alight. */
  private nose(): void {
    const { nose } = this.stage;
    if (!nose) return;
    this.cable(nose);
    const { img } = this.bodies.get(3, TEX.sableNose);
    img.setPosition(nose.x, nose.y).setRotation(nose.angle + UP).setDisplaySize((NOSE * img.frame.width) / img.frame.height, NOSE).setDepth(DEPTH.ships - 2);
    const [f, s] = [-0.027 * NOSE, 0.029 * NOSE * (img.frame.width / img.frame.height)];
    const [cos, sin] = [Math.cos(nose.angle), Math.sin(nose.angle)];
    this.light(5, nose.x + cos * f - sin * s, nose.y + sin * f + cos * s, 90 + 12 * Math.sin(this.clock * 2.2), VIOLET, 0.8);
  }

  private smoke(dt: number): void {
    for (const [id, f] of this.stage.fumes) {
      let owed = (this.owed.get(id) ?? 0) + SMOKE.rate * f.power * dt;
      for (; owed >= 1; owed--) this.puff(f);
      this.owed.set(id, owed);
    }
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i]!;
      c.age += dt;
      const k = c.age / SMOKE.life;
      if (k >= 1) {
        c.img.destroy();
        this.clouds.splice(i, 1);
        continue;
      }
      c.img.setPosition(c.img.x + c.vx * dt, c.img.y + c.vy * dt).setDisplaySize(c.size * (0.5 + k), c.size * (0.5 + k)).setAlpha((c.dark ? 0.6 : 0.4) * (1 - k) * Math.min(1, k * 8));
    }
  }

  private puff({ x, y, power }: { x: number; y: number; power: number }): void {
    const spread = power > 1 ? 150 : 14;
    const img = this.scene.add.image(x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, TEX.glow).setTint(power > 0.5 ? 0x3a3530 : 0x6a625c).setDepth(DEPTH.ships + (power > 1 ? 4 : -1)).setAlpha(0);
    this.clouds.push({ img, age: 0, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, size: 60 + 120 * Math.min(1.3, power), dark: power > 0.5 });
  }
}
