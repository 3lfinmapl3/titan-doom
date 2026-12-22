/**
 * One-shot visual effects driven by simulation events: explosions, debris,
 * hit sparks, lightning arcs, heal beams and camera shake.
 *
 * Subscribes to the world's event bus; never touches simulation state.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import type { SimEvents } from '../sim/events';
import type { World } from '../sim/World';
import { TEX } from './textures';

interface FadingLine {
  points: { x: number; y: number }[];
  color: number;
  width: number;
  life: number;
  maxLife: number;
}

export interface EffectsOptions {
  screenShake: boolean;
}

export class EffectsRenderer {
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly smoke: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly lines: Phaser.GameObjects.Graphics;
  private readonly fading: FadingLine[] = [];
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly scene: Phaser.Scene, world: World, private readonly opts: EffectsOptions) {
    this.sparks = scene.add.particles(0, 0, TEX.spark, {
      emitting: false,
      speed: { min: 120, max: 620 },
      lifespan: { min: 250, max: 700 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
    }).setDepth(DEPTH.effects);

    this.smoke = scene.add.particles(0, 0, TEX.glow, {
      emitting: false,
      speed: { min: 30, max: 220 },
      lifespan: { min: 400, max: 1000 },
      scale: { start: 1.2, end: 2.6 },
      alpha: { start: 0.5, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
    }).setDepth(DEPTH.effects - 2);

    this.lines = scene.add.graphics().setDepth(DEPTH.effects + 1).setBlendMode(Phaser.BlendModes.ADD);

    const bus = world.bus;
    this.unsubscribe.push(
      bus.on('explosion', (e) => this.explosion(e)),
      bus.on('alienKilled', (e) => this.alienKilled(e)),
      bus.on('alienHit', (e) => this.burst(e.x, e.y, e.shielded ? 0xffc070 : 0xffffff, e.shielded ? 5 : 3, 0.6)),
      bus.on('shipHit', (e) => {
        if (e.id !== world.player.id) return this.burst(e.x, e.y, 0xff5050, 4, 0.6);
        this.burst(e.x, e.y, 0xff5050, 6, 0.8);
        this.shake(80, 0.004);
      }),
      bus.on('arc', (e) => this.addLine(jagged(e.points), 0xd2b0ff, 5, 0.22)),
      bus.on('heal', (e) => this.addLine([{ x: e.fromX, y: e.fromY }, { x: e.toX, y: e.toY }], 0x3dffc5, 3, 0.35)),
      bus.on('beam', (e) => {
        this.addLine([{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], e.color, e.width * 0.6, 0.4);
        this.shake(220, 0.01);
      }),
      bus.on('pickedUp', (e) => this.burst(e.x, e.y, 0xffffff, 18, 1)),
      bus.on('heavyFired', (e) => {
        this.burst(e.x + Math.cos(e.angle) * 40, e.y + Math.sin(e.angle) * 40, 0xffffff, 14, 1);
        this.shake(120, 0.005);
      }),
      bus.on('shipDestroyed', () => this.shake(300, 0.012)),
    );
    scene.events.once('shutdown', () => this.unsubscribe.forEach((u) => u()));
  }

  update(dt: number): void {
    const g = this.lines;
    g.clear();
    for (let i = this.fading.length - 1; i >= 0; i--) {
      const l = this.fading[i]!;
      l.life -= dt;
      if (l.life <= 0) {
        this.fading.splice(i, 1);
        continue;
      }
      const k = l.life / l.maxLife;
      g.lineStyle(l.width * 3, l.color, 0.25 * k);
      strokePolyline(g, l.points);
      g.lineStyle(l.width, 0xffffff, 0.9 * k);
      strokePolyline(g, l.points);
    }
  }

  private explosion(e: SimEvents['explosion']): void {
    const big = e.radius >= 150;
    this.burst(e.x, e.y, e.color, Math.min(60, 10 + e.radius / 6), big ? 1.6 : 1.1);
    this.smoke.particleTint = e.color;
    this.smoke.explode(Math.min(24, 4 + e.radius / 20), e.x, e.y);

    // Shockwave ring.
    const ring = this.scene.add.image(e.x, e.y, TEX.ring).setDepth(DEPTH.effects).setBlendMode(Phaser.BlendModes.ADD).setTint(e.color);
    ring.setDisplaySize(e.radius * 0.4, e.radius * 0.4);
    this.scene.tweens.add({
      targets: ring,
      displayWidth: e.radius * 2.2,
      displayHeight: e.radius * 2.2,
      alpha: 0,
      duration: 380,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    // Bright flash.
    const flash = this.scene.add.image(e.x, e.y, TEX.glow).setDepth(DEPTH.effects).setBlendMode(Phaser.BlendModes.ADD);
    flash.setDisplaySize(e.radius * 2.4, e.radius * 2.4);
    this.scene.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });

    this.shake(big ? 260 : 140, big ? 0.012 : 0.005);
  }

  private alienKilled(e: SimEvents['alienKilled']): void {
    // Small aliens pop; the big ones also explode via the 'explosion' event.
    this.burst(e.x, e.y, e.color, 10 + e.radius / 2, 1.2);
    this.smoke.particleTint = e.color;
    this.smoke.explode(5, e.x, e.y);
  }

  private burst(x: number, y: number, color: number, count: number, _scale: number): void {
    this.sparks.particleTint = color;
    this.sparks.explode(Math.round(count), x, y);
  }

  private addLine(points: { x: number; y: number }[], color: number, width: number, life: number): void {
    this.fading.push({ points, color, width, life, maxLife: life });
  }

  private shake(durationMs: number, intensity: number): void {
    if (!this.opts.screenShake) return;
    this.scene.cameras.main.shake(durationMs, intensity, false);
  }
}

function strokePolyline(g: Phaser.GameObjects.Graphics, pts: { x: number; y: number }[]): void {
  if (pts.length < 2) return;
  g.beginPath();
  g.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]!.x, pts[i]!.y);
  g.strokePath();
}

/** Adds random kinks between points so lightning looks like lightning. */
function jagged(points: { x: number; y: number }[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const steps = 5;
    const nx = -(b.y - a.y);
    const ny = b.x - a.x;
    const len = Math.max(1, Math.hypot(nx, ny));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const off = s === 0 ? 0 : (Math.random() - 0.5) * 50;
      out.push({ x: a.x + (b.x - a.x) * t + (nx / len) * off, y: a.y + (b.y - a.y) * t + (ny / len) * off });
    }
  }
  const last = points[points.length - 1];
  if (last) out.push(last);
  return out;
}
