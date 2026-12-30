/**
 * Draws the simulation every frame: ships, aliens, projectiles, portals,
 * fire pools and drops. Read-only toward the World; one-shot effects live in
 * EffectsRenderer.
 */
import Phaser from 'phaser';
import { COMMS_RANGE } from '../config/arena';
import { DEPTH } from '../config/display';
import { POWERUPS } from '../config/powerups';
import { shieldStrength } from '../sim/combat';
import type { ProjectileKind, Ship } from '../sim/types';
import type { World } from '../sim/World';
import { ShipMotion } from './ShipMotion';
import { SpritePool } from './SpritePool';
import { alienTexture, TEX } from './textures';
import { WreckerRenderer } from './WreckerRenderer';
import { ZoneRenderer } from './ZoneRenderer';

const UP_OFFSET = Math.PI / 2; // sprites are drawn nose-up; sim angle 0 = right

interface ProjectileLook {
  tex: string;
  color: number;
  /** Length multiplier along travel (streaks). */
  stretch: number;
  scale: number;
}

const PROJECTILE_LOOK: Record<ProjectileKind, ProjectileLook> = {
  pulse: { tex: TEX.streak, color: 0x6ff3ff, stretch: 0.9, scale: 1 },
  shotgun: { tex: TEX.streak, color: 0xffb35c, stretch: 0.8, scale: 1.2 },
  flame: { tex: TEX.glow, color: 0x7dff6a, stretch: 1, scale: 1 },
  rail: { tex: TEX.streak, color: 0xcfe0ff, stretch: 4, scale: 1.4 },
  missile: { tex: TEX.streak, color: 0xffe066, stretch: 0.7, scale: 1.3 },
  arc: { tex: TEX.glow, color: 0xc89bff, stretch: 1, scale: 1.2 },
  spore: { tex: TEX.glow, color: 0xff4a5e, stretch: 1, scale: 1 },
  laser: { tex: TEX.streak, color: 0xff5ce1, stretch: 2.2, scale: 1.2 },
  // The Wreckers' tools are painted (WreckerRenderer).
  saw: { tex: TEX.glow, color: 0, stretch: 1, scale: 0 },
  hook: { tex: TEX.glow, color: 0, stretch: 1, scale: 0 },
  hellfire: { tex: TEX.streak, color: 0xff7a3c, stretch: 1, scale: 1.6 },
  breaker: { tex: TEX.glow, color: 0xffa040, stretch: 1, scale: 1.6 },
  napalm: { tex: TEX.glow, color: 0x9dff5a, stretch: 1, scale: 1.6 },
  bomb: { tex: TEX.glow, color: 0xffd23c, stretch: 1, scale: 0 },
  stormOrb: { tex: TEX.glow, color: 0xb47dff, stretch: 1, scale: 2.6 },
  slug: { tex: TEX.streak, color: 0xffa040, stretch: 1.2, scale: 1.15 },
  shell: { tex: TEX.streak, color: 0xff5a2a, stretch: 0.9, scale: 1.9 },
  seeker: { tex: TEX.streak, color: 0xffffff, stretch: 1.3, scale: 1.05 },
  needle: { tex: TEX.streak, color: 0xffffff, stretch: 1.5, scale: 1.1 },
};

/** The share of a bullet's flight over which it fades. */
const FADE_OUT = 0.18;

export class WorldRenderer {
  private readonly shipBodies: SpritePool;
  private readonly shipGlows: SpritePool;
  private readonly flames: SpritePool;
  private readonly alienBodies: SpritePool;
  private readonly alienGlows: SpritePool;
  private readonly shots: SpritePool;
  private readonly portals: SpritePool;
  private readonly pools: SpritePool;
  private readonly drops: SpritePool;
  private readonly zones: ZoneRenderer;
  private readonly wreckers: WreckerRenderer;
  private readonly motion = new ShipMotion();
  private readonly vapour: Phaser.GameObjects.Graphics;
  private readonly overlay: Phaser.GameObjects.Graphics;
  private readonly boundary: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene, private readonly world: World) {
    const ADD = Phaser.BlendModes.ADD;
    this.pools = new SpritePool(scene, DEPTH.pools, ADD);
    this.portals = new SpritePool(scene, DEPTH.portals, ADD);
    this.drops = new SpritePool(scene, DEPTH.portals + 1);
    this.alienGlows = new SpritePool(scene, DEPTH.aliens - 1, ADD);
    this.alienBodies = new SpritePool(scene, DEPTH.aliens);
    this.shipGlows = new SpritePool(scene, DEPTH.ships - 1, ADD);
    this.flames = new SpritePool(scene, DEPTH.ships - 1, ADD);
    this.shipBodies = new SpritePool(scene, DEPTH.ships);
    this.shots = new SpritePool(scene, DEPTH.projectiles, ADD);
    this.zones = new ZoneRenderer(scene, world);
    this.vapour = scene.add.graphics().setDepth(DEPTH.ships - 1).setBlendMode(ADD);
    this.overlay = scene.add.graphics().setDepth(DEPTH.effects - 1);
    this.wreckers = new WreckerRenderer(scene, world, this.overlay);
    this.boundary = scene.add.graphics().setDepth(DEPTH.portals - 1);
  }

  /** Off once a film has taken the ships over. */
  showShips = true;

  render(): void {
    const t = this.world.time;
    this.overlay.clear();
    this.vapour.clear();
    this.motion.begin(t);
    this.drawPools(t);
    this.drawDrops(t);
    this.drawShips(t);
    this.drawAliens(t);
    this.drawProjectiles(t);
    this.drawPortals(t);
    this.zones.render(t);
    this.wreckers.render(t);
    this.drawBoundary(t);
  }

  private drawShips(t: number): void {
    this.shipBodies.begin();
    this.shipGlows.begin();
    this.flames.begin();
    const player = this.world.player;
    for (const s of this.showShips ? this.world.ships : []) {
      if (!s.alive) {
        this.motion.forget(s.id);
        continue;
      }
      const size = s.def.radius * s.def.drawScale * (s === player ? 1 : 0.9);
      const travelling = s.status !== 'active';
      const { width, burn } = this.motion.track(s, size);
      const glow = this.shipGlows.get(s.id, TEX.glow).img;
      glow.setPosition(s.x, s.y).setTint(s.def.color).setDisplaySize(size * 1.3, size * 1.3)
        .setAlpha((travelling ? 0.55 : 0.32) + 0.06 * Math.sin(t * 9));

      const { aura } = s.def;
      if (aura !== undefined) {
        const beat = Math.sin(t * 2.6);
        glow.setTint(aura).setDisplaySize(size * 1.9, size * 1.9).setAlpha(0.7 + 0.08 * beat);
        this.overlay.lineStyle(3, aura, 0.55 + 0.15 * beat).strokeCircle(s.x, s.y, size * 0.66);
      }

      const key = s.def.look ?? TEX.ship(s.def.id, s.def.tier ?? 0);
      const body = this.shipBodies.get(s.id, key).img;
      body.setTexture(key).setPosition(s.x, s.y).setRotation(s.angle + UP_OFFSET).setDisplaySize(size * width, size).setAlpha(1);
      this.flash(body, s.flash > 0);

      if (s.status === 'returning') this.drawAfterburner(s, size, t);
      if (s.status !== 'active') continue;
      this.drawThrusters(s, size, burn, t);
      this.motion.drawVapour(this.vapour, s);
      if (s.shield > 0) this.drawProtection(s, size, t, s.shield, 0x39ff6a);
      else if (s.guard > 0) this.drawProtection(s, size, t, s.guard, s.def.color);
      // Heavy-shot charge ring.
      if (s.charge > 0.02) {
        const full = s.charge >= 1;
        this.overlay.lineStyle(full ? 5 : 3, full ? 0xffffff : s.def.color, full ? 0.6 + 0.4 * Math.sin(t * 20) : 0.8);
        this.overlay.beginPath();
        this.overlay.arc(s.x, s.y, size * 0.62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.charge);
        this.overlay.strokePath();
      }
      // Companion hull bar.
      if (s !== player && s.hull < s.maxHull) {
        const w = 60;
        this.overlay.fillStyle(0x000000, 0.5).fillRect(s.x - w / 2, s.y + size * 0.55, w, 5);
        this.overlay.fillStyle(s.def.color, 0.9).fillRect(s.x - w / 2, s.y + size * 0.55, (w * s.hull) / s.maxHull, 5);
      }
    }
    this.shipBodies.end();
    this.shipGlows.end();
    this.flames.end();
  }

  /** Bubble around a ship that can't be hurt yet; it blinks out over the last second. */
  private drawProtection(s: Ship, size: number, t: number, left: number, color: number): void {
    const k = Math.min(1, left) * (left < 1 && Math.sin(t * 28) < 0 ? 0.35 : 1);
    this.overlay.fillStyle(color, 0.08 * k).fillCircle(s.x, s.y, size * 0.72);
    this.overlay.lineStyle(4, color, 0.75 * k).strokeCircle(s.x, s.y, size * (0.72 + 0.03 * Math.sin(t * 7)));
  }

  /**
   * Thruster burn on a ship heading home: a short soft flame tucked under the
   * hull, coloured outside and white-hot inside. It eases in as the ship turns
   * and then only breathes a little, so it reads as thrust, not as a trail.
   */
  private drawAfterburner(s: Ship, size: number, t: number): void {
    const burn = Phaser.Math.Easing.Sine.InOut(Math.min(1, (s.depart?.age ?? 0) / 0.6));
    this.drawFlame(s, size, burn, t);
  }

  /**
   * Engines of a ship in the fight: the main flame follows the throttle, and
   * small jets on the hull fire when the pilot pushes against the nose.
   */
  private drawThrusters(s: Ship, size: number, burn: number, t: number): void {
    const boost = s.dash ? 1.5 : s.surge && s.surge.mul > 1 ? 1.2 : 1;
    this.drawFlame(s, size, Math.max(0.16, burn) * 0.72 * boost, t);
    const throttle = Math.hypot(s.thrustX, s.thrustY);
    const push = throttle * (1 - burn);
    if (push < 0.25) return;
    const a = Math.atan2(s.thrustY, s.thrustX);
    this.flames.get(s.id * 4 + 2, TEX.flame).img.setOrigin(1, 0.5)
      .setPosition(s.x - Math.cos(a) * size * 0.3, s.y - Math.sin(a) * size * 0.3).setRotation(a).setTint(0xcfeaff)
      .setDisplaySize(size * 0.26 * push * (1 + 0.2 * Math.sin(t * 40)), size * 0.13).setAlpha(0.75 * push);
  }

  private drawFlame(s: Ship, size: number, burn: number, t: number): void {
    if (burn <= 0) return;
    const breathe = 1 + 0.05 * Math.sin(t * 11 + s.id) + 0.03 * Math.sin(t * 17.3);
    const x = s.x - Math.cos(s.angle) * size * 0.3;
    const y = s.y - Math.sin(s.angle) * size * 0.3;
    const layer = (id: number, color: number, length: number, width: number, alpha: number) => {
      this.flames.get(id, TEX.flame).img.setOrigin(1, 0.5).setPosition(x, y).setRotation(s.angle).setTint(color)
        .setDisplaySize(size * length * (0.4 + 0.6 * burn) * breathe, size * width).setAlpha(Math.min(1, alpha * burn));
    };
    layer(s.id * 4, s.def.color, 0.52, 0.34, 0.85);
    layer(s.id * 4 + 1, 0xffffff, 0.34, 0.17, 0.9);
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

      const charging = a.actionState === 'windup';
      const rage = a.berserk > 0;
      const frozen = a.frozen > 0;
      const glowColor = frozen ? 0x9fe8ff : rage ? 0xff1a3a : a.armed ? 0xff3020 : charging ? 0xffffff : a.burn > 0 ? 0xff8a2a : a.emp > 0 ? 0x7fb8ff : a.def.color;
      const glowAlpha = frozen ? 0.6 : rage ? 0.55 + 0.35 * Math.sin(t * 14) : a.armed ? 0.5 + 0.4 * Math.sin(t * 18) : charging ? 0.7 : a.def.boss ? 0.45 : 0.28;
      const glow = this.alienGlows.get(a.id, TEX.glow).img;
      glow.setPosition(a.x, a.y).setTint(glowColor)
        .setDisplaySize(base * (a.def.boss ? 1.4 : 1.1) * scale, base * (a.def.boss ? 1.4 : 1.1) * scale)
        .setAlpha(glowAlpha * alpha);

      const key = alienTexture(a);
      const body = this.alienBodies.get(a.id, key).img;
      body.setTexture(key).setPosition(a.x, a.y).setRotation(a.angle + UP_OFFSET)
        .setDisplaySize(base * scale, base * scale).setAlpha(alpha);
      if (a.phase === 'warping') body.setTint(0xb48cff).setTintMode(Phaser.TintModes.ADD);
      else if (a.flash > 0) this.flash(body, true);
      else if (frozen) body.setTint(0x5fb8e8).setTintMode(Phaser.TintModes.ADD);
      else if (rage && Math.sin(t * 16 + a.id) > -0.2) body.setTint(0xff2040).setTintMode(Phaser.TintModes.ADD);
      else if (a.burn > 0 && Math.sin(t * 25 + a.id) > 0) body.setTint(0xff9a50).setTintMode(Phaser.TintModes.ADD);
      else if (a.emp > 0 && Math.sin(t * 30 + a.id) > 0.3) body.setTint(0x6aa8ff).setTintMode(Phaser.TintModes.ADD);
      else this.flash(body, false);

      if (a.phase !== 'active') continue;
      this.alienOverlays(a, t);
    }
    this.alienBodies.end();
    this.alienGlows.end();
  }

  private alienOverlays(a: World['aliens'][number], t: number): void {
    const g = this.overlay;
    if (a.def.shield) {
      const s = shieldStrength(a);
      if (s > 0) {
        g.lineStyle(6, 0xffb070, 0.25 + 0.6 * s);
        g.beginPath();
        g.arc(a.x, a.y, a.def.radius * 1.35, a.angle - a.def.shield.halfAngle, a.angle + a.def.shield.halfAngle);
        g.strokePath();
      }
    }
    if (a.armed && a.def.proximityBomb) {
      g.lineStyle(3, 0xff3020, 0.35 + 0.3 * Math.sin(t * 12));
      g.strokeCircle(a.x, a.y, a.def.proximityBomb.trigger);
    }
    if (a.def.behaviour === 'sniper' && a.actionState === 'windup') {
      g.lineStyle(2, 0xff3355, 0.4 + 0.4 * Math.sin(t * 30));
      g.lineBetween(a.x, a.y, a.x + Math.cos(a.angle) * 1400, a.y + Math.sin(a.angle) * 1400);
    }
    if (a.def.behaviour === 'warlord' && a.actionState === 'windup') {
      g.lineStyle(5, 0xff7a2f, 0.7);
      g.strokeCircle(a.x, a.y, 300 * (1 - a.actionTimer / 0.8));
    }
    if (a.def.heal && a.emp <= 0) {
      g.lineStyle(2, 0x3dffc5, 0.12 + 0.06 * Math.sin(t * 3));
      g.strokeCircle(a.x, a.y, a.def.heal.radius);
    }
    if (a.hull < a.maxHull && a.maxHull >= 150 && !a.def.boss) {
      const w = a.def.radius * 2;
      const y = a.y - a.def.radius * 1.6;
      g.fillStyle(0x000000, 0.5).fillRect(a.x - w / 2, y, w, 6);
      g.fillStyle(0xff5466, 0.9).fillRect(a.x - w / 2, y, (w * Math.max(0, a.hull)) / a.maxHull, 6);
    }
  }

  private drawProjectiles(t: number): void {
    this.shots.begin();
    for (const p of this.world.projectiles) {
      if (p.life <= 0) continue;
      const look = PROJECTILE_LOOK[p.kind];
      if (look.scale === 0) continue; // invisible fuses, or drawn elsewhere
      const color = p.tint ?? look.color;
      const img = this.shots.get(p.id, look.tex).img;
      const d = p.radius * 2 * look.scale;
      // Bullets thin out over the last stretch of their range. What goes off at the end of it stays bright.
      const fade = p.splash > 0 ? 1 : Math.min(1, p.life / (p.maxLife * FADE_OUT));
      img.setTexture(look.tex).setPosition(p.x, p.y).setRotation(Math.atan2(p.vy, p.vx));
      if (p.kind === 'flame') {
        // Hot core turning to fading green smoke.
        const k = 1 - p.life / p.maxLife;
        img.setTint(k < 0.3 ? 0xeaff9a : 0x4dff88).setDisplaySize(d * 1.6, d * 1.6).setAlpha(0.85 * (1 - k));
      } else if (look.tex === TEX.glow) {
        const pulse = p.kind === 'stormOrb' || p.kind === 'breaker' ? 1 + 0.15 * Math.sin(t * 30) : 1;
        img.setTint(color).setDisplaySize(d * pulse, d * pulse).setAlpha(fade);
      } else {
        img.setTint(color).setDisplaySize(d * 2.4 * look.stretch, d).setAlpha(fade);
      }
    }
    this.shots.end();
  }

  private drawPools(t: number): void {
    this.pools.begin();
    for (const p of this.world.pools) {
      const k = p.life / p.maxLife;
      const img = this.pools.get(p.id, TEX.glow).img;
      const flicker = 1 + 0.06 * Math.sin(t * 14 + p.id);
      img.setPosition(p.x, p.y).setTint(k > 0.5 ? 0x9dff5a : 0x4dff88)
        .setDisplaySize(p.radius * 2.3 * flicker, p.radius * 2.3 * flicker).setAlpha(0.55 * Math.min(1, k * 3));
    }
    this.pools.end();
  }

  private drawDrops(t: number): void {
    this.drops.begin();
    for (const d of this.world.drops) {
      const tex = d.kind === 'tech' ? TEX.tech : TEX.capsule;
      const img = this.drops.get(d.id, tex).img;
      const bob = Math.sin(t * 4 + d.id) * 6;
      const blink = d.life < 3 && Math.sin(t * 20) > 0 ? 0.4 : 1;
      img.setTexture(tex).setPosition(d.x, d.y + bob).setDisplaySize(64, 64).setAlpha(blink).setRotation(Math.sin(t * 2 + d.id) * 0.2);
      if (d.kind !== 'tech') {
        img.setTint(POWERUPS[d.kind].color);
        this.overlay.lineStyle(3, POWERUPS[d.kind].color, 0.5 * blink).strokeCircle(d.x, d.y + bob, 42 + 4 * Math.sin(t * 6));
      } else {
        img.clearTint();
      }
    }
    this.drops.end();
  }

  private drawPortals(t: number): void {
    this.portals.begin();
    for (const p of this.world.portals) {
      const k = p.age / p.duration;
      const open = k < 0.2 ? k / 0.2 : k > 0.75 ? (1 - k) / 0.25 : 1;
      const img = this.portals.get(p.id, TEX.ring).img;
      img.setPosition(p.x, p.y).setTint(0xa070ff).setDisplaySize(240 * open, 240 * open).setRotation(t * 3).setAlpha(open);
      this.overlay.fillStyle(0x6a3cff, 0.25 * open).fillCircle(p.x, p.y, 100 * open);
    }
    this.portals.end();
  }

  /** The comms boundary is invisible until you get close to it. */
  private drawBoundary(t: number): void {
    const p = this.world.player;
    const d = Math.hypot(p.x, p.y);
    const near = this.world.scripted ? 0 : Phaser.Math.Clamp((d - (COMMS_RANGE - 500)) / 500, 0, 1);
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
