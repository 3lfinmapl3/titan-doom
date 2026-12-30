/**
 * Draws the hazard field: rocks and comets, and the devices with the light that
 * tells what they are: red mines, amber fuel, yellow wires, violet wells, and
 * turrets in the colour of the side they fight for.
 */
import Phaser from 'phaser';
import { COLORS, DEPTH } from '../config/display';
import { COMET, MINE, TURRET, WELL } from '../config/hazards';
import type { Device, Rock } from '../sim/hazards/HazardField';
import type { World } from '../sim/World';
import { deviceTexture, rockTexture } from './hazardTextures';
import { SpritePool } from './SpritePool';
import { TEX } from './textures';

const SIZE: Readonly<Record<Device['kind'], number>> = { mine: 74, fuel: 80, wire: 62, well: 150, turret: 104 };
const LIGHT: Readonly<Record<Device['kind'], number>> = { mine: 0xff2a2a, fuel: 0xff9a2a, wire: 0xffe04a, well: 0x8a5cff, turret: 0x8fa3c0 };
const HERO_LIGHT = 0x4dffb0;
const DUST: Readonly<Record<string, number>> = { titan: 0xff8a4a, asteroid: 0xb8a48e, ice: 0xa8e4ff, yard: 0xb8c6dc };

export class HazardRenderer {
  private readonly bodies: SpritePool;
  private readonly glows: SpritePool;
  private readonly lines: Phaser.GameObjects.Graphics;
  private readonly chips: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly tail: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly offs: (() => void)[];
  private clock = 0;

  constructor(scene: Phaser.Scene, private readonly world: World) {
    this.glows = new SpritePool(scene, DEPTH.portals + 1, Phaser.BlendModes.ADD);
    this.bodies = new SpritePool(scene, DEPTH.portals + 2);
    this.lines = scene.add.graphics().setDepth(DEPTH.portals).setBlendMode(Phaser.BlendModes.ADD);
    this.chips = scene.add.particles(0, 0, TEX.spark, {
      emitting: false, speed: { min: 60, max: 360 }, lifespan: { min: 250, max: 800 }, scale: { start: 0.9, end: 0 }, alpha: { start: 0.9, end: 0 },
    }).setDepth(DEPTH.effects - 3);
    this.tail = scene.add.particles(0, 0, TEX.glow, {
      emitting: false, speed: { min: 5, max: 50 }, lifespan: { min: 400, max: 1100 }, scale: { start: 0.9, end: 0.1 }, alpha: { start: 0.4, end: 0 },
      tint: 0x8fdcff, blendMode: Phaser.BlendModes.ADD,
    }).setDepth(DEPTH.portals);
    const { bus } = world;
    this.offs = [
      bus.on('rockHit', (e) => this.dust(e.x, e.y, e.look, 4)),
      bus.on('rockBroken', (e) => this.dust(e.x, e.y, e.look, Math.min(34, 8 + e.radius / 4))),
      bus.on('turretWoken', (e) => this.dust(e.x, e.y, 'yard', 10)),
    ];
    scene.events.once('shutdown', () => this.offs.forEach((off) => off()));
  }

  render(dt: number): void {
    const { hazards } = this.world;
    this.clock += dt;
    this.bodies.begin();
    this.glows.begin();
    this.lines.clear();
    for (const r of hazards.rocks) this.rock(r, dt);
    for (const d of hazards.devices) this.device(d);
    if (this.world.detonator) this.brackets(this.world.detonator);
    this.bodies.end();
    this.glows.end();
  }

  private rock(r: Rock, dt: number): void {
    const { img } = this.bodies.get(r.id, rockTexture(r.look, r.piece));
    img.setPosition(r.x, r.y).setRotation(r.angle).setDisplaySize(r.radius * 2.3, r.radius * 2.3);
    if (r.flash > 0) img.setTint(0x4a4a4a).setTintMode(Phaser.TintModes.ADD);
    else {
      // Worn rocks darken, so it shows when the next hit will do it.
      const k = Math.round(150 + 105 * Phaser.Math.Clamp(r.hull / r.maxHull, 0, 1));
      img.setTint(Phaser.Display.Color.GetColor(k, k, k)).setTintMode(Phaser.TintModes.MULTIPLY);
    }
    if (!r.comet) return;
    const { img: glow } = this.glows.get(r.id, TEX.glow);
    glow.setPosition(r.x, r.y).setTint(0x7fd4ff).setDisplaySize(r.radius * 6, r.radius * 6).setAlpha(0.7);
    if (dt > 0) this.tail.emitParticleAt(r.x + Phaser.Math.Between(-16, 16), r.y + Phaser.Math.Between(-16, 16), 2);
    if (r.age < COMET.lane) this.lane(r);
  }

  /** The line a comet is about to come down. */
  private lane(r: Rock): void {
    const k = 1 - r.age / COMET.lane;
    const speed = Math.hypot(r.vx, r.vy) || 1;
    const x = r.x + (r.vx / speed) * COMET.distance * 1.7;
    const y = r.y + (r.vy / speed) * COMET.distance * 1.7;
    const pulse = 0.6 + 0.4 * Math.sin(this.clock * 18);
    this.lines.lineStyle(r.radius * 1.7, 0x4aa8ff, 0.13 * k * pulse).lineBetween(r.x, r.y, x, y);
    this.lines.lineStyle(3, 0xbfe8ff, 0.5 * k * pulse).lineBetween(r.x, r.y, x, y);
  }

  private device(d: Device): void {
    const size = SIZE[d.kind];
    const { img, created } = this.bodies.get(d.id, deviceTexture(d.kind));
    if (created) img.setDisplaySize(size, size).setTintMode(Phaser.TintModes.MULTIPLY);
    img.setPosition(d.x, d.y).setRotation(d.kind === 'mine' || d.kind === 'wire' ? d.age * 0.5 : d.angle);
    const { img: glow } = this.glows.get(d.id, TEX.glow);
    const { spread, alpha } = this.light(d);
    glow.setPosition(d.x, d.y).setTint(this.color(d)).setDisplaySize(size * spread, size * spread).setAlpha(alpha);
    if (d.kind === 'well') this.swirl(d);
    if (d.kind === 'wire' && d.partner && d.id < d.partner.id) this.wire(d, d.partner);
    if (d.kind === 'turret' && d.side) this.lines.lineStyle(3, this.color(d), 0.5).beginPath().arc(d.x, d.y, 66, -Math.PI / 2, -Math.PI / 2 + (d.left / TURRET.life) * Math.PI * 2).strokePath();
  }

  private color(d: Device): number {
    return d.kind !== 'turret' || !d.side ? LIGHT[d.kind] : d.side === 'hero' ? HERO_LIGHT : COLORS.hostile;
  }

  private light(d: Device): { spread: number; alpha: number } {
    if (d.kind === 'mine') {
      // Faster and brighter the closer the player is.
      const p = this.world.player;
      const near = Phaser.Math.Clamp(1 - (Math.hypot(d.x - p.x, d.y - p.y) - MINE.trigger) / 700, 0, 1);
      const lit = 0.5 + 0.5 * Math.sin(d.age * (d.fuse !== null ? 60 : near > 0.55 ? 16 : 5));
      return { spread: 1.5 + near * 1.7 + lit * 0.7, alpha: 0.25 + lit * 0.65 };
    }
    if (d.kind === 'fuel') return d.fuse !== null ? { spread: 4, alpha: 1 } : { spread: 2.3, alpha: 0.42 + 0.12 * Math.sin(d.age * 3) };
    if (d.kind === 'well') return { spread: 3.4, alpha: 0.5 };
    if (d.kind === 'wire') return { spread: 2, alpha: d.rest > 0 ? 0.15 : 0.6 };
    return { spread: 2.2, alpha: d.side ? 0.6 : 0.15 };
  }

  /** Rings falling into the core: they show how far it reaches. */
  private swirl(d: Device): void {
    for (let i = 0; i < 4; i++) {
      const k = 1 - ((this.clock * 0.35 + i / 4) % 1);
      this.lines.lineStyle(2, LIGHT.well, 0.45 * (1 - k)).strokeCircle(d.x, d.y, 30 + k * (WELL.radius - 30));
    }
  }

  private wire(a: Device, b: Device): void {
    const live = a.rest <= 0;
    const flicker = 0.75 + 0.25 * Math.sin(this.clock * 40) * Math.sin(this.clock * 23);
    this.lines.lineStyle(12, LIGHT.wire, live ? 0.2 * flicker : 0.03).lineBetween(a.x, a.y, b.x, b.y);
    this.lines.lineStyle(3, live ? 0xfff3b0 : LIGHT.wire, live ? 0.85 * flicker : 0.12).lineBetween(a.x, a.y, b.x, b.y);
  }

  /** Thin corners around what the next tap will set off. */
  private brackets(d: Device): void {
    const half = 46 + 4 * Math.sin(this.clock * 6);
    this.lines.lineStyle(3, 0xffd23c, 0.95);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const [x, y] = [d.x + sx * half, d.y + sy * half];
      this.lines.lineBetween(x, y, x - sx * 17, y).lineBetween(x, y, x, y - sy * 17);
    }
  }

  private dust(x: number, y: number, look: string, count: number): void {
    this.chips.particleTint = DUST[look] ?? 0xffffff;
    this.chips.explode(count, x, y);
  }
}
