/**
 * Draws the simulation every frame: ships, aliens, projectiles and portals.
 * Read-only toward the World; one-shot effects live in EffectsRenderer.
 */
import Phaser from 'phaser';
import { COMMS_RANGE } from '../config/arena';
import { DEPTH } from '../config/display';
import { shieldStrength } from '../sim/combat';
import type { Projectile } from '../sim/types';
import type { World } from '../sim/World';
import { SpritePool } from './SpritePool';
import { TEX } from './textures';

const UP_OFFSET = Math.PI / 2; // sprites are drawn nose-up; sim angle 0 = right

interface ProjectileLook {
  tex: string;
  color: number;
  /** Length multiplier along travel (streaks). */
  stretch: number;
  scale: number;
}

const PROJECTILE_LOOK: Record<Projectile['kind'], ProjectileLook> = {
  pulse: { tex: TEX.streak, color: 0x6ff3ff, stretch: 0.9, scale: 1 },
  shotgun: { tex: TEX.streak, color: 0xffb35c, stretch: 0.6, scale: 1 },
  flame: { tex: TEX.glow, color: 0x7dff6a, stretch: 1, scale: 1 },
  rail: { tex: TEX.streak, color: 0xcfe0ff, stretch: 4, scale: 1.4 },
  missile: { tex: TEX.streak, color: 0xffe066, stretch: 0.7, scale: 1.3 },
  arc: { tex: TEX.glow, color: 0xc89bff, stretch: 1, scale: 1 },
  spore: { tex: TEX.glow, color: 0xff4a5e, stretch: 1, scale: 1 },
  laser: { tex: TEX.streak, color: 0xff5ce1, stretch: 2.2, scale: 1.2 },
};

export class WorldRenderer {
  private readonly shipBodies: SpritePool;
  private readonly shipGlows: SpritePool;
  private readonly alienBodies: SpritePool;
  private readonly alienGlows: SpritePool;
  private readonly shots: SpritePool;
  private readonly portals: SpritePool;
  private readonly overlay: Phaser.GameObjects.Graphics;
  private readonly boundary: Phaser.GameObjects.Graphics;

  /** Display object the camera follows. */
  readonly playerAnchor: Phaser.GameObjects.Zone;

  constructor(private readonly scene: Phaser.Scene, private readonly world: World) {
    const ADD = Phaser.BlendModes.ADD;
    this.portals = new SpritePool(scene, DEPTH.portals, ADD);
    this.alienGlows = new SpritePool(scene, DEPTH.aliens - 1, ADD);
    this.alienBodies = new SpritePool(scene, DEPTH.aliens);
    this.shipGlows = new SpritePool(scene, DEPTH.ships - 1, ADD);
    this.shipBodies = new SpritePool(scene, DEPTH.ships);
    this.shots = new SpritePool(scene, DEPTH.projectiles, ADD);
    this.overlay = scene.add.graphics().setDepth(DEPTH.effects - 1);
    this.boundary = scene.add.graphics().setDepth(DEPTH.portals - 1);
    this.playerAnchor = scene.add.zone(0, 0, 1, 1);
  }

  render(): void {
    const t = this.world.time;
    this.overlay.clear();
    this.drawShips(t);
    this.drawAliens(t);
    this.drawProjectiles();
    this.drawPortals(t);
    this.drawBoundary(t);
  }

  private drawShips(t: number): void {
    this.shipBodies.begin();
    this.shipGlows.begin();
    for (const s of this.world.ships) {
      if (!s.alive) continue;
      const size = s.def.radius * s.def.drawScale;
      const glow = this.shipGlows.get(s.id, TEX.glow).img;
      glow.setPosition(s.x, s.y).setTint(s.def.color).setDisplaySize(size * 1.25, size * 1.25).setAlpha(0.32 + 0.06 * Math.sin(t * 9));

      const body = this.shipBodies.get(s.id, TEX.ship(s.def.id, 0)).img;
      body.setPosition(s.x, s.y).setRotation(s.angle + UP_OFFSET).setDisplaySize(size, size);
      this.flash(body, s.flash > 0);
    }
    this.shipBodies.end();
    this.shipGlows.end();

    const p = this.world.player;
    this.playerAnchor.setPosition(p.x, p.y);
  }

  private drawAliens(t: number): void {
    this.alienBodies.begin();
    this.alienGlows.begin();
    for (const a of this.world.aliens) {
      if (!a.alive) continue;
      const base = a.def.radius * a.def.drawScale;
      let scale = 1 + 0.03 * Math.sin(t * 4 + a.id);
      let alpha = a.visibility;

      if (a.phase === 'warping') {
        // Materialise: grow from a spark, fade in.
        const k = 1 - Math.max(0, a.warpTimer);
        scale = 0.2 + 0.8 * Phaser.Math.Easing.Back.Out(k);
        alpha = 0.25 + 0.75 * k;
      }

      const glow = this.alienGlows.get(a.id, TEX.glow).img;
      const charging = a.actionState === 'windup';
      glow.setPosition(a.x, a.y)
        .setTint(charging ? 0xffffff : a.def.color)
        .setDisplaySize(base * 1.1 * scale, base * 1.1 * scale)
        .setAlpha((charging ? 0.7 : 0.28) * alpha);

      const body = this.alienBodies.get(a.id, TEX.alien(a.def.id)).img;
      body.setPosition(a.x, a.y).setRotation(a.angle + UP_OFFSET).setDisplaySize(base * scale, base * scale).setAlpha(alpha);
      if (a.phase === 'warping') {
        body.setTint(0xb48cff).setTintMode(Phaser.TintModes.ADD);
      } else {
        this.flash(body, a.flash > 0);
      }

      if (a.phase !== 'active') continue;

      // Juggernaut: shield arc that fades as the shield weakens.
      if (a.def.shield) {
        const s = shieldStrength(a);
        if (s > 0) {
          this.overlay.lineStyle(6, 0xffb070, 0.25 + 0.6 * s);
          this.overlay.beginPath();
          this.overlay.arc(a.x, a.y, a.def.radius * 1.35, a.angle - a.def.shield.halfAngle, a.angle + a.def.shield.halfAngle);
          this.overlay.strokePath();
        }
      }
      // Lancer drone telegraph line.
      if (a.def.behaviour === 'sniper' && a.actionState === 'windup') {
        this.overlay.lineStyle(2, 0xff3355, 0.4 + 0.4 * Math.sin(t * 30));
        this.overlay.lineBetween(a.x, a.y, a.x + Math.cos(a.angle) * 1400, a.y + Math.sin(a.angle) * 1400);
      }
      // Health tick for damaged tough aliens.
      if (a.hull < a.maxHull && a.maxHull >= 150) {
        const w = a.def.radius * 2;
        const y = a.y - a.def.radius * 1.6;
        this.overlay.fillStyle(0x000000, 0.5).fillRect(a.x - w / 2, y, w, 6);
        this.overlay.fillStyle(0xff5466, 0.9).fillRect(a.x - w / 2, y, (w * Math.max(0, a.hull)) / a.maxHull, 6);
      }
    }
    this.alienBodies.end();
    this.alienGlows.end();
  }

  private drawProjectiles(): void {
    this.shots.begin();
    for (const p of this.world.projectiles) {
      if (p.life <= 0) continue;
      const look = PROJECTILE_LOOK[p.kind];
      const img = this.shots.get(p.id, look.tex).img;
      const d = p.radius * 2 * look.scale;
      img.setTexture(look.tex).setPosition(p.x, p.y).setRotation(Math.atan2(p.vy, p.vx));
      if (p.kind === 'flame') {
        // Hot core turning to fading green smoke.
        const k = 1 - p.life / p.maxLife;
        img.setTint(k < 0.3 ? 0xeaff9a : 0x4dff88).setDisplaySize(d * 1.6, d * 1.6).setAlpha(0.85 * (1 - k));
      } else {
        img.setTint(look.color).setDisplaySize(d * 2.4 * look.stretch, d).setAlpha(1);
      }
    }
    this.shots.end();
  }

  private drawPortals(t: number): void {
    this.portals.begin();
    for (const p of this.world.portals) {
      const k = p.age / p.duration;
      const open = k < 0.2 ? k / 0.2 : k > 0.75 ? (1 - k) / 0.25 : 1;
      const img = this.portals.get(p.id, TEX.ring).img;
      img.setPosition(p.x, p.y).setTint(0xa070ff).setDisplaySize(220 * open, 220 * open).setRotation(t * 3).setAlpha(open);
      this.overlay.fillStyle(0x6a3cff, 0.25 * open).fillCircle(p.x, p.y, 90 * open);
    }
    this.portals.end();
  }

  /** The comms boundary is invisible until you get close to it. */
  private drawBoundary(t: number): void {
    const p = this.world.player;
    const d = Math.hypot(p.x, p.y);
    const near = Phaser.Math.Clamp((d - (COMMS_RANGE - 500)) / 500, 0, 1);
    this.boundary.clear();
    if (near <= 0) return;
    const a = Math.atan2(p.y, p.x);
    this.boundary.lineStyle(4, 0xffcf3c, near * (0.35 + 0.2 * Math.sin(t * 6)));
    this.boundary.beginPath();
    this.boundary.arc(0, 0, COMMS_RANGE, a - 0.35, a + 0.35);
    this.boundary.strokePath();
  }

  private flash(img: Phaser.GameObjects.Image, on: boolean): void {
    if (on) img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }
}
