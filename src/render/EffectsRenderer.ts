/**
 * One-shot visual effects driven by simulation events: explosions (a white
 * flash, fire that cools from yellow to dark red, smoke, embers and a thin
 * pressure wave), hit sparks, muzzle blasts, lightning, strikes from above, heal beams and camera
 * shake.
 *
 * Subscribes to the world's event bus; never touches simulation state.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import type { SimEvents } from '../sim/events';
import type { World } from '../sim/World';
import { Fireballs } from './Fireballs';
import { SHEETS, TEX } from './textures';

/** Width of the puff picture, and of the smoke in a painted frame. */
const PUFF = 128;
const SMOKE = 220;
const sizes = new WeakMap<object, number>();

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
  private readonly fire: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly soot: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly balls: Fireballs;
  private readonly embers: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Size of the next puffs of fire and soot, in world units. */
  private puff = 100;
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

    // Puffs swell fast, then hang; each keeps the size it was born with.
    const swell = (from: number, to: number, art = PUFF) => ({
      onEmit: (p?: Phaser.GameObjects.Particles.Particle) => {
        const size = (this.puff / art) * (0.6 + Math.random() * 0.8);
        if (p) sizes.set(p, size);
        return size * from;
      },
      onUpdate: (p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) => (sizes.get(p) ?? 1) * (from + (to - from) * (1 - (1 - t) ** 3)),
    });
    this.balls = new Fireballs(scene, DEPTH.effects - 1);
    this.soot = scene.add.particles(0, 0, TEX.smoke, {
      frame: Array.from({ length: SHEETS.smoke.frames }, (_, i) => i),
      emitting: false, lifespan: { min: 700, max: 1500 }, speed: { min: 10, max: 120 }, rotate: { min: 0, max: 360 },
      scale: swell(0.7, 1.9, SMOKE), alpha: { start: 0.62, end: 0 }, tint: 0x3a3230, maxAliveParticles: 70,
    }).setDepth(DEPTH.effects - 4);
    this.fire = scene.add.particles(0, 0, TEX.puff, {
      emitting: false, lifespan: { min: 260, max: 760 }, speed: { min: 20, max: 210 }, rotate: { min: 0, max: 360 },
      scale: swell(0.35, 1.25), alpha: { start: 0.8, end: 0, ease: 'Quad.easeIn' },
      color: [0xffecc8, 0xffa850, 0xf26a1c, 0xb83208, 0x3a0d04], blendMode: Phaser.BlendModes.ADD, maxAliveParticles: 130,
    }).setDepth(DEPTH.effects - 1);
    this.embers = scene.add.particles(0, 0, TEX.spark, {
      emitting: false, lifespan: { min: 600, max: 1700 }, speed: { min: 60, max: 520 }, scale: { start: 0.8, end: 0 }, alpha: { start: 1, end: 0.2 },
      color: [0xfff0c0, 0xffa032, 0xd83c0c, 0x571004], blendMode: Phaser.BlendModes.ADD, maxAliveParticles: 140,
    }).setDepth(DEPTH.effects);

    this.lines = scene.add.graphics().setDepth(DEPTH.effects + 1).setBlendMode(Phaser.BlendModes.ADD);

    const bus = world.bus;
    this.unsubscribe.push(
      bus.on('explosion', (e) => this.explosion(e)),
      bus.on('alienKilled', (e) => this.alienKilled(e)),
      bus.on('hullBurst', (e) => this.burn(e.x, e.y, e.size, 4)),
      bus.on('alienHit', (e) => this.burst(e.x, e.y, e.shielded ? 0xffc070 : 0xffffff, e.shielded ? 5 : 3, 0.6)),
      bus.on('shipHit', (e) => {
        if (e.id !== world.player.id) return this.burst(e.x, e.y, 0xff5050, 4, 0.6);
        this.burst(e.x, e.y, 0xff5050, 6, 0.8);
        this.shake(80, 0.004);
      }),
      bus.on('shotFired', (e) => {
        if (e.load) this.cannonBlast(e.x, e.y, e.angle, e.load === 'shell', e.shipId === world.player.id);
      }),
      bus.on('hooked', (e) => {
        this.burst(e.x, e.y, 0xc8f03c, 14, 1);
        if (e.player) this.shake(180, 0.008);
      }),
      bus.on('cableCut', (e) => this.burst(e.x, e.y, 0xffb050, 18, 1.2)),
      bus.on('looted', (e) => this.ring(e.x, e.y, 80, 20, 0xe0d060, 260)),
      bus.on('rockThrown', (e) => this.ring(e.x, e.y, 30, 130, 0xc8f03c, 240)),
      bus.on('swallowed', () => this.shake(320, 0.012)),
      bus.on('strike', (e) => this.strike(e)),
      bus.on('specialUsed', (e) => {
        this.ring(e.x, e.y, 60, 420, e.color, 420);
        this.burst(e.x, e.y, e.color, 34, 1.4);
        this.shake(200, 0.007);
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

  /** `pace`: how fast time runs, so explosions slow down with everything else. */
  update(dt: number, pace = 1): void {
    dt *= pace;
    for (const e of [this.sparks, this.smoke, this.fire, this.soot, this.embers]) e.timeScale = pace;
    this.balls.update(dt);
    this.scene.tweens.timeScale = Math.max(0.05, pace);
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
    const { x, y, radius } = e;
    this.puff = radius * 1.1;
    this.soot.explode(Math.min(12, 3 + radius / 28), x, y);
    this.fire.explode(Math.min(12, 3 + radius / 26), x, y);
    this.balls.add(x, y, radius * 2.3, 0.5 + Math.min(0.75, radius / 400));
    this.puff = radius * 0.5;
    for (let i = 0; i < Math.min(6, radius / 45); i++) {
      const a = Math.random() * Math.PI * 2;
      const r = radius * (0.35 + Math.random() * 0.45);
      this.fire.explode(2, x + Math.cos(a) * r, y + Math.sin(a) * r);
      if (i % 2 === 0) this.balls.add(x + Math.cos(a) * r, y + Math.sin(a) * r, radius * (0.8 + Math.random() * 0.5), 0.45 + Math.random() * 0.5);
    }
    this.embers.explode(Math.min(36, 6 + radius / 7), x, y);
    this.burst(x, y, e.color, Math.min(14, 4 + radius / 24), 1);

    // The pressure wave: thin and fast.
    this.ring(x, y, radius * 0.5, radius * 2.9, 0xffe2c0, 280, 0.45);
    this.flash(x, y, radius * 2.6, 0xffffff, 110);
    this.flash(x, y, radius * 3.4, 0xff9a4a, 320, 0.45);
    this.shake(big ? 300 : 130, big ? 0.011 : 0.004);
  }

  private flash(x: number, y: number, size: number, tint: number, ms: number, alpha = 1): void {
    const img = this.scene.add.image(x, y, TEX.glow).setDepth(DEPTH.effects).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setAlpha(alpha).setDisplaySize(size, size);
    this.scene.tweens.add({ targets: img, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: () => img.destroy() });
  }

  /** A lick of fire on something that is coming apart. */
  burn(x: number, y: number, size: number, count = 1): void {
    this.puff = size * 1.6;
    this.fire.explode(count, x, y);
    if (count > 1) this.embers.explode(count + 1, x, y);
    else if (Math.random() < 0.35) this.soot.explode(1, x, y);
  }

  private ring(x: number, y: number, from: number, to: number, color: number, ms: number, alpha = 1): void {
    const ring = this.scene.add.image(x, y, TEX.ring).setDepth(DEPTH.effects).setBlendMode(Phaser.BlendModes.ADD).setTint(color).setAlpha(alpha).setDisplaySize(from, from);
    this.scene.tweens.add({ targets: ring, displayWidth: to, displayHeight: to, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }

  /** Hammer's muzzle: a flash that fills the barrel's end, a cone of sparks and smoke thrown forward. */
  private cannonBlast(x: number, y: number, angle: number, shell: boolean, isPlayer: boolean): void {
    const mx = x + Math.cos(angle) * 46;
    const my = y + Math.sin(angle) * 46;
    const color = shell ? 0xff6a2a : 0xffb35c;
    for (const [w, h, tint] of [[shell ? 230 : 170, shell ? 120 : 84, color], [shell ? 130 : 96, 44, 0xffffff]] as const) {
      const flash = this.scene.add.image(mx, my, TEX.flame).setOrigin(1, 0.5).setRotation(angle + Math.PI).setTint(tint)
        .setDepth(DEPTH.effects).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(w, h);
      this.scene.tweens.add({ targets: flash, alpha: 0, displayWidth: w * 1.35, duration: shell ? 170 : 120, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    }
    this.sparks.particleTint = color;
    for (let i = 0; i < (shell ? 5 : 3); i++) {
      const d = 30 + i * 26;
      this.sparks.explode(3, mx + Math.cos(angle) * d, my + Math.sin(angle) * d);
    }
    this.smoke.particleTint = 0x8a5a3a;
    this.smoke.explode(shell ? 4 : 2, mx + Math.cos(angle) * 30, my + Math.sin(angle) * 30);
    if (shell) this.ring(mx, my, 30, 190, color, 220);
    if (isPlayer) this.shake(shell ? 110 : 70, shell ? 0.006 : 0.0032);
  }

  /** A special reaching down from above: lightning, an orbital beam or a falling shell. */
  private strike(e: SimEvents['strike']): void {
    const lean = (Math.random() - 0.5) * 260;
    const top = { x: e.x + lean, y: e.y - 900 };
    const hit = { x: e.x, y: e.y };
    if (e.look === 'bolt') {
      const mid = { x: e.x + lean * 0.4 + (Math.random() - 0.5) * 120, y: e.y - 420 };
      this.addLine(jagged([top, mid, hit]), e.color, 7, 0.28);
      this.addLine(jagged([mid, { x: e.x + (Math.random() - 0.5) * 300, y: e.y - 120 }]), e.color, 3, 0.2);
    } else if (e.look === 'laser') this.addLine([{ x: e.x, y: e.y - 1300 }, hit], e.color, 15, 0.32);
    else this.addLine([{ x: e.x + lean * 0.35, y: e.y - 320 }, hit], 0xffb060, 9, 0.16);
  }

  private alienKilled(e: SimEvents['alienKilled']): void {
    // Small ones burn out in a moment; the big ones also explode via the 'explosion' event.
    this.puff = e.radius * 1.7;
    this.fire.explode(3, e.x, e.y);
    this.balls.add(e.x, e.y, e.radius * 5, 0.5);
    this.soot.explode(2, e.x, e.y);
    this.embers.explode(7, e.x, e.y);
    this.burst(e.x, e.y, e.color, 5, 1);
    this.flash(e.x, e.y, e.radius * 4, 0xfff0d8, 90);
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
