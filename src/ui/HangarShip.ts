/**
 * The pilot's ship, parked on the hangar floor with its engines to the player
 * and its nose to the open bay: a solid model (render/ship3d) that turns a
 * little as the view moves. `launch` spools the engines up, then throws it out
 * of the bay on a wall of fire; the battle opens out of the light it leaves.
 */
import Phaser from 'phaser';
import type { ShipId } from '../config/ships';
import { clamp } from '../core/math';
import { keyed, type Keys } from '../core/ease';
import { liftOff } from '../audio/sounds';
import { hullOf } from '../render/ship3d/hulls';
import { ShipModel } from '../render/ship3d/ShipModel';
import { TEX } from '../render/textures';

export const LAUNCH_LIGHT = [205, 232, 255] as const;

/** Eye height above the floor, distance, and where the horizon of the painted hangar is on the screen. */
const EYE = { height: 0.43, distance: 1.75, horizon: 0.6 } as const;
/** Where the ship stands on the screen's height. */
const FLOOR = 0.885;
/** Nose up on its long front leg, ready to go. */
const PITCH = 0.15;
/** The Falcon's wings, in ship units: the other ships are scaled to match. */
const SPAN = 0.7;

/** The launch, in seconds: engines rise, she lifts, and at BURST everything lets go. */
const BURST = 0.62;
const FADE_AT = 1.6;
const FADE = 340;
const HEAT: Keys = [[0, 0.3], [0.5, 0.95], [BURST, 1.05], [BURST + 0.05, 2.6], [1.1, 1.9], [2, 1.7]];
const PLUME: Keys = [[0, 0.1], [0.5, 0.3], [BURST, 0.34], [BURST + 0.07, 1.75], [1.15, 1.35], [2, 1.1]];
const LIFT: Keys = [[0.2, 0], [0.38, -0.012], [BURST, 0.05]];
const GEAR: Keys = [[0.42, 1], [0.8, 0]];
const ROLL: Keys = [[BURST, 0], [1, 0.16], [1.6, 0.5]];
/** How hard the burst throws her, units/s², and the climb out of the bay. */
const PUSH = 19;
const CLIMB = 0.128;

const LAMP = 0.045;
const DISCS = 13;
const SPARKS = 60;
/** Vapour the blast drives over the floor. */
const PUFFS = 26;

interface Puff {
  img: Phaser.GameObjects.Image;
  side: number;
  reach: number;
  size: number;
  life: number;
}

interface Spark {
  img: Phaser.GameObjects.Image;
  angle: number;
  speed: number;
  delay: number;
  life: number;
}

export class HangarShip {
  private readonly model: ShipModel;
  private readonly shadows: Phaser.GameObjects.Image[];
  private readonly pool: Phaser.GameObjects.Image;
  private readonly plume: Phaser.GameObjects.Image[];
  private readonly lamps: Phaser.GameObjects.Image[];
  private readonly flash: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly sparks: Spark[] = [];
  private readonly puffs: Puff[] = [];
  private readonly glow: number;
  /** Seconds since LAUNCH, or null while parked. */
  private away: number | null = null;
  private burst = false;

  /** Fills `room` pixels of the screen around `x`. */
  constructor(private readonly scene: Phaser.Scene, private readonly x: number, private readonly room: number, ship: ShipId, tier: number) {
    const image = (key: string, tint: number, add = true): Phaser.GameObjects.Image => {
      const img = scene.add.image(0, 0, key).setTint(tint);
      return add ? img.setBlendMode(Phaser.BlendModes.ADD) : img;
    };
    this.glow = hullOf(ship, tier).glow;
    this.shadows = [0, 1, 2].map(() => image(TEX.glow, 0x000000, false));
    this.pool = image(TEX.glow, this.glow);
    this.model = new ShipModel(scene, ship, tier);
    this.plume = this.model.mesh.mouths.flatMap(() => Array.from({ length: DISCS }, () => image(TEX.glow, this.glow)));
    this.lamps = this.model.mesh.tips.map((_, i) => image(TEX.glow, i === 0 ? 0xff3b30 : 0x3dff7a));
    this.ring = image(TEX.ring, this.glow).setVisible(false);
    this.flash = image(TEX.glow, 0xffffff).setVisible(false);
  }

  /** `view`: how far the hangar has moved on the screen, and where the player looks. */
  update(time: number, dt: number, view: { shiftX: number; shiftY: number; x: number; y: number }): void {
    const { model } = this;
    const { height } = this.scene.scale;
    const t = time / 1000;
    const a = this.away === null ? 0 : (this.away += dt);
    if (this.away !== null && !this.burst && a >= BURST) this.letGo();

    // Nearer than the back of the hangar, so it moves a little more.
    const eye = model.eye;
    eye.distance = EYE.distance;
    eye.height = EYE.height;
    eye.focal = (this.room / SPAN) * EYE.distance;
    eye.x = this.x + view.shiftX * 1.3;
    eye.horizon = height * FLOOR - (EYE.height * eye.focal) / EYE.distance + view.shiftY * 1.3;

    const flying = Math.max(0, a - BURST);
    const gone = 0.5 * PUSH * flying * flying;
    const tremble = a > 0 && a < BURST ? (a / BURST) * 0.0035 : 0;
    Object.assign(model.pose, {
      x: Math.sin(t * 71) * tremble,
      y: model.stance + (a > 0 ? keyed(a, LIFT) : 0) + gone * CLIMB + Math.sin(t * 83) * tremble,
      z: gone,
      yaw: view.x * 0.2 * Math.exp(-gone),
      pitch: PITCH - view.y * 0.06 + Math.min(0.12, gone * 0.05),
      roll: a > 0 ? keyed(a, ROLL) : 0,
    });
    model.gear = a > 0 ? keyed(a, GEAR) : 1;
    model.mirror = 0.2 * Math.exp(-gone * 2);
    const flicker = 1 + 0.07 * Math.sin(t * 31) * Math.sin(t * 17);
    model.heat = (a > 0 ? keyed(a, HEAT) : 0.3 + 0.05 * Math.sin(t * 1.7)) * flicker;

    this.drawFloor(gone, a);
    this.drawPlume(a > 0 ? keyed(a, PLUME) : 0.1, flicker, t);
    this.drawLamps(t, gone);
    this.drawBurst(flying);
  }

  launch(done: () => void): void {
    this.away = 0;
    const { scene } = this;
    liftOff(BURST);
    scene.cameras.main.shake(BURST * 1000, 0.0022);
    scene.time.delayedCall(FADE_AT * 1000, () => flyOut(scene, done));
  }

  /** The moment everything lets go. */
  private letGo(): void {
    this.burst = true;
    this.scene.cameras.main.shake(620, 0.014, true);
    for (let i = 0; i < PUFFS; i++) {
      const lit = i % 3 === 0;
      this.puffs.push({
        img: this.scene.add.image(0, 0, TEX.glow).setTint(lit ? blend(this.glow, 0xffffff, 0.45) : 0x8f86a8),
        side: (i % 2 ? 1 : -1) * (0.12 + Math.random() * 0.88), reach: 0.25 + Math.random() * 0.75, size: 0.34 + Math.random() * 0.4, life: 0.75 + Math.random() * 0.6,
      });
    }
    for (let i = 0; i < SPARKS; i++) {
      const hot = i % 3 === 0;
      this.sparks.push({
        img: this.scene.add.image(0, 0, TEX.streak).setTint(hot ? 0xffffff : this.glow).setBlendMode(Phaser.BlendModes.ADD).setOrigin(1, 0.5),
        // Mostly along the floor, to both sides.
        angle: (i % 2 ? 0 : Math.PI) + (Math.random() - 0.35) * 1.5 * (i % 2 ? 1 : -1),
        speed: 900 + Math.random() * 2100, delay: Math.random() * 0.16, life: 0.32 + Math.random() * 0.4,
      });
    }
  }

  private drawFloor(gone: number, a: number): void {
    const { model } = this;
    const { mesh, pose } = model;
    const high = Math.max(0, pose.y - model.stance);
    const dark = Math.max(0, 0.8 - high * 6) * Math.exp(-gone);
    const cast = (img: Phaser.GameObjects.Image, x: number, z: number, w: number, d: number, alpha: number): void => {
      const at = model.floor(x, z);
      const depth = Math.abs(model.floor(x, z - d / 2).y - model.floor(x, z + d / 2).y);
      img.setPosition(at.x, at.y).setDisplaySize(w * at.scale * 1.5, depth * 1.7).setAlpha(alpha);
    };
    cast(this.shadows[0]!, 0, 0.02, 0.36, 0.75, dark);
    cast(this.shadows[1]!, -0.17, -0.08, 0.42, 0.34, dark * 0.8);
    cast(this.shadows[2]!, 0.17, -0.08, 0.42, 0.34, dark * 0.8);
    // The engines light the floor behind her.
    const burn = Math.min(1, model.heat * 0.42) * Math.exp(-gone * 0.6);
    cast(this.pool, 0, mesh.mouths[0]!.z - 0.22, 0.75 + (a > BURST ? 0.8 : 0), 0.62, burn * 0.75);
  }

  /** Fire as a row of soft lights from the nozzle towards the player: seen from behind it is a depth, not a shape. */
  private drawPlume(length: number, flicker: number, t: number): void {
    const { model } = this;
    model.mesh.mouths.forEach((m, e) => {
      for (let i = 0; i < DISCS; i++) {
        const k = i / (DISCS - 1);
        const img = this.plume[e * DISCS + i]!;
        const p = model.project({ x: m.x, y: m.y, z: m.z - 0.004 - k * length * 0.62 * flicker });
        // Swells behind the nozzle, then runs out.
        const wide = m.r * (1.15 + 2.1 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5) * Math.min(1, length)) * (1 - k * k * 0.82);
        const beat = 1 + 0.12 * Math.sin(t * 60 + i * 2.1 + e);
        const size = clamp(wide * 2 * p.scale * beat, 1, 1500);
        const white = clamp(1 - k * 2.2, 0, 1) * Math.min(1, 0.35 + length);
        img.setPosition(p.x, p.y).setDisplaySize(size, size).setTint(blend(this.glow, 0xffffff, white * 0.8))
          .setAlpha(clamp((0.1 + length * 0.55) * (1 - k * 0.85), 0, 0.8));
      }
    });
  }

  private drawLamps(t: number, gone: number): void {
    this.model.mesh.tips.forEach((tip, i) => {
      const p = this.model.project(tip);
      const on = Math.pow(Math.max(0, Math.sin(t * 2.6)), 6);
      this.lamps[i]!.setPosition(p.x, p.y).setDisplaySize(LAMP * p.scale, LAMP * p.scale).setAlpha((0.25 + 0.75 * on) * Math.exp(-gone * 0.4));
    });
  }

  private drawBurst(flying: number): void {
    if (!this.burst) return;
    const { model } = this;
    const mouth = model.floor(0, -0.35);
    const y = mouth.y - 0.2 * mouth.scale;
    const pop = Math.exp(-flying * 7);
    this.flash.setVisible(pop > 0.02).setPosition(mouth.x, y).setDisplaySize(1500 * (0.6 + flying * 3), 1000 * (0.6 + flying * 3)).setAlpha(pop * 0.9);
    // A shock wave over the floor.
    const wave = flying / 0.5;
    this.ring.setVisible(wave < 1).setPosition(mouth.x, mouth.y - 10).setDisplaySize(300 + wave * 2600, 70 + wave * 620).setAlpha(Math.max(0, 1 - wave) * 0.8);
    for (const p of this.puffs) {
      const k = flying / p.life;
      p.img.setVisible(k < 1);
      if (k >= 1) continue;
      // Rolls out to the sides and towards the player, and lifts as it thins.
      const out = 1 - Math.pow(1 - k, 3);
      const at = model.floor(p.side * (0.15 + out * 1.15), -0.4 - p.reach * out * 0.75);
      const size = p.size * (0.35 + out) * at.scale;
      p.img.setPosition(at.x, at.y - size * (0.12 + k * 0.16)).setDisplaySize(size * 1.5, size * 0.9).setAlpha(Math.min(1, k * 12) * (1 - k) * 0.34);
    }
    for (const s of this.sparks) {
      const k = (flying - s.delay) / s.life;
      s.img.setVisible(k > 0 && k < 1);
      if (k <= 0 || k >= 1) continue;
      const r = 40 + s.speed * s.life * k * (0.5 + k * 0.8);
      s.img.setPosition(mouth.x + Math.cos(s.angle) * r, y + Math.sin(s.angle) * r * 0.62).setRotation(Math.atan2(Math.sin(s.angle) * 0.62, Math.cos(s.angle)))
        .setDisplaySize(60 + s.speed * 0.09 * (0.4 + k), 3 + 5 * k).setAlpha((1 - k) * 0.95);
    }
  }
}

function blend(a: number, b: number, k: number): number {
  const mix = (shift: number): number => Math.round(((a >> shift) & 255) * (1 - k) + ((b >> shift) & 255) * k) << shift;
  return mix(16) | mix(8) | mix(0);
}

/** The light a launch ends in. The battle fades in from the same colour. */
export function flyOut(scene: Phaser.Scene, done: () => void): void {
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, done);
  scene.cameras.main.fadeOut(FADE, ...LAUNCH_LIGHT);
}
