/**
 * The pilot's ship, parked on the hangar floor with its engines to the player
 * and its nose to the open bay: a solid model (render/ship3d) that turns a
 * little as the view moves. `launch` is the take-off of something heavy: the
 * reactor catches (wake), the engines climb and she squats against them
 * (spool), hangs over the floor (hold), and only then lets go (release) in a
 * wall of fire; the battle opens out of the light it leaves.
 */
import Phaser from 'phaser';
import type { ShipId } from '../config/ships';
import { clamp } from '../core/math';
import { keyed, type Keys } from '../core/ease';
import { engineWake, liftOff } from '../audio/sounds';
import { hullOf } from '../render/ship3d/hulls';
import { ShipModel, type Livery } from '../render/ship3d/ShipModel';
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

/** The launch, in seconds: the reactor catches, the engines climb from SPOOL, and at BURST everything lets go. */
const IGNITE = 0.42;
const SPOOL = 0.95;
const BURST = 2.65;
const FADE_AT = 3.3;
const FADE = 340;
/** A second tap of the finger that pressed LAUNCH doesn't count as hurrying. */
const PATIENCE = 0.35;
const HEAT: Keys = [[0, 0.3], [0.15, 0.05], [IGNITE - 0.06, 0.05], [IGNITE, 1], [0.62, 0.42], [SPOOL, 0.55], [2.2, 1.25], [BURST, 1.4], [BURST + 0.07, 2.6], [3.2, 1.9], [4, 1.7]];
const PLUME: Keys = [[0, 0.1], [0.15, 0.02], [IGNITE - 0.06, 0.02], [IGNITE, 0.4], [0.64, 0.13], [SPOOL, 0.18], [2.2, 0.5], [BURST, 0.56], [BURST + 0.1, 1.75], [3.25, 1.35], [4, 1.1]];
/** Down on her legs as the thrust comes on, then slowly, reluctantly, up. */
const LIFT: Keys = [[SPOOL, 0], [1.4, -0.02], [1.85, -0.012], [BURST, 0.08]];
const NOSE: Keys = [[SPOOL, 0], [1.4, -0.05], [1.9, -0.03], [BURST, 0.06]];
const GEAR: Keys = [[2.25, 1], [2.95, 0]];
/** She rocks on her own thrust before she steadies. */
const ROLL: Keys = [[1.8, 0], [2.12, -0.035], [2.42, 0.022], [BURST, 0], [3.2, 0.14], [3.8, 0.4]];
/** The hangar sinks into the dark behind her light. */
const DIM: Keys = [[0, 0], [0.4, 0.42], [BURST, 0.5], [BURST + 0.12, 0]];
/** Kicks of the camera: when, for how long, how hard. */
const SHAKES = [[IGNITE, 300, 0.005], [SPOOL, 640, 0.0016], [1.55, 560, 0.003], [2.1, 560, 0.0048], [BURST, 720, 0.015]] as const;
/** The release: ship lengths after `t` seconds is PUSH * t^WEIGHT. Slow to start, then nothing stops her. */
const PUSH = 14;
const WEIGHT = 2.4;
const CLIMB = 0.128;

const LAMP = 0.045;
/** Her own colour, when the lamps answer by themselves. */
const CYAN = 0x4df3ff;
const DISCS = 13;
const SPARKS = 60;
/** Vapour the blast drives over the floor, and what the engines blow up before it. */
const PUFFS = 26;
const WASH = 34;

interface Puff {
  img: Phaser.GameObjects.Image;
  side: number;
  reach: number;
  size: number;
  life: number;
  /** When it starts, on the launch clock. */
  born: number;
  thick: number;
}

interface Spark {
  img: Phaser.GameObjects.Image;
  angle: number;
  speed: number;
  delay: number;
  life: number;
}

export class HangarShip {
  /** Engines while she stands: 0 cold, 0.3 idling, up to 1. */
  idle = 0.3;
  /** Her lamps while they do something of their own, 0..1; null = as always. */
  blink: number | null = null;
  private readonly model: ShipModel;
  private readonly shadows: Phaser.GameObjects.Image[];
  private readonly pool: Phaser.GameObjects.Image;
  private readonly plume: Phaser.GameObjects.Image[];
  private readonly lamps: Phaser.GameObjects.Image[];
  /** The white heart of each lamp when it answers. */
  private readonly cores: Phaser.GameObjects.Image[];
  private readonly flash: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly sparks: Spark[] = [];
  private readonly puffs: Puff[] = [];
  private readonly glow: number;
  /** Seconds since LAUNCH, or null while parked. */
  private away: number | null = null;
  private burst = false;
  private shaken = 0;
  private done: (() => void) | null = null;
  private hush: () => void = () => undefined;
  private readonly dark: Phaser.GameObjects.Rectangle;

  /** Fills `room` pixels of the screen around `x`. */
  constructor(private readonly scene: Phaser.Scene, private readonly x: number, private readonly room: number, ship: ShipId, look: Livery) {
    const image = (key: string, tint: number, add = true): Phaser.GameObjects.Image => {
      const img = scene.add.image(0, 0, key).setTint(tint);
      return add ? img.setBlendMode(Phaser.BlendModes.ADD) : img;
    };
    this.glow = hullOf(ship, look === 'damaged' ? 0 : look).glow;
    this.dark = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x02030a).setOrigin(0).setAlpha(0);
    this.shadows = [0, 1, 2].map(() => image(TEX.glow, 0x000000, false));
    this.pool = image(TEX.glow, this.glow);
    this.model = new ShipModel(scene, ship, look);
    this.plume = this.model.mesh.mouths.flatMap(() => Array.from({ length: DISCS }, () => image(TEX.glow, this.glow)));
    this.lamps = this.model.mesh.tips.map((_, i) => image(TEX.glow, i === 0 ? 0xff3b30 : 0x3dff7a));
    this.cores = this.lamps.map(() => image(TEX.glow, 0xffffff).setVisible(false));
    this.ring = image(TEX.ring, this.glow).setVisible(false);
    this.flash = image(TEX.glow, 0xffffff).setVisible(false);
  }

  /** `view`: how far the hangar has moved on the screen, and where the player looks. */
  update(time: number, dt: number, view: { shiftX: number; shiftY: number; x: number; y: number }): void {
    const { model } = this;
    const { height } = this.scene.scale;
    const t = time / 1000;
    const a = this.away === null ? 0 : (this.away += dt);
    while (a > 0 && this.shaken < SHAKES.length && a >= SHAKES[this.shaken]![0]) {
      const [, ms, force] = SHAKES[this.shaken++]!;
      this.scene.cameras.main.shake(ms, force, true);
    }
    if (a >= BURST && !this.burst) this.letGo();
    if (a >= FADE_AT && this.done) {
      flyOut(this.scene, this.done);
      this.done = null;
    }
    this.dark.setAlpha(a > 0 ? keyed(a, DIM) : 0);

    // She stands on the painted floor, so she moves with it and stays between its lines.
    const eye = model.eye;
    eye.distance = EYE.distance;
    eye.height = EYE.height;
    eye.focal = (this.room / SPAN) * EYE.distance;
    eye.x = this.x + view.shiftX;
    eye.horizon = height * FLOOR - (EYE.height * eye.focal) / EYE.distance + view.shiftY;

    const flying = Math.max(0, a - BURST);
    const gone = PUSH * Math.pow(flying, WEIGHT);
    const tremble = a > IGNITE && a < BURST ? Math.pow(a / BURST, 2) * 0.004 : 0;
    Object.assign(model.pose, {
      x: Math.sin(t * 71) * tremble,
      y: model.stance + (a > 0 ? keyed(a, LIFT) : 0) + gone * CLIMB + Math.sin(t * 83) * tremble,
      z: gone,
      yaw: view.x * 0.2 * Math.exp(-gone),
      pitch: PITCH - view.y * 0.06 + (a > 0 ? keyed(a, NOSE) * Math.exp(-gone) : 0) + Math.min(0.12, gone * 0.05),
      roll: a > 0 ? keyed(a, ROLL) : 0,
    });
    model.gear = a > 0 ? keyed(a, GEAR) : 1;
    model.mirror = 0.2 * Math.exp(-gone * 2);
    const flicker = 1 + 0.07 * Math.sin(t * 31) * Math.sin(t * 17);
    model.heat = (a > 0 ? keyed(a, HEAT) : this.idle * (1 + 0.16 * Math.sin(t * 1.7))) * flicker;

    this.drawFloor(gone, a);
    this.drawPlume(a > 0 ? keyed(a, PLUME) : this.idle * 0.33, flicker, t);
    this.drawLamps(t, gone);
    this.drawPuffs(a);
    this.drawBurst(flying);
  }

  /** How the lamps are stacked: above whatever darkens the hangar, they shine through it. */
  lampsAt(depth: number): void {
    for (const l of [...this.lamps, ...this.cores]) l.setDepth(depth);
  }

  /** Out of sight for a view from inside her, or while another stands there. */
  show(on: boolean): void {
    for (const o of [...this.shadows, this.pool, this.model, ...this.plume, ...this.lamps]) o.setVisible(on);
    for (const c of this.cores) c.setVisible(false);
  }

  launch(done: () => void): void {
    this.away = 0;
    this.done = done;
    this.hush = engineWake(IGNITE, BURST);
    for (let i = 0; i < WASH; i++) {
      const k = i / WASH;
      this.addPuff(i, SPOOL + 0.1 + k * (BURST - SPOOL), 0.25 + 0.6 * k);
    }
  }

  /** The pilot won't wait: straight to the release. */
  hurry(): void {
    if (this.away === null || this.away < PATIENCE || this.away >= BURST) return;
    this.away = BURST;
    this.shaken = SHAKES.length - 1;
    for (const p of this.puffs) p.born = Math.min(p.born, BURST - 0.1);
  }

  /** The moment everything lets go. */
  private letGo(): void {
    this.burst = true;
    this.hush();
    liftOff();
    for (let i = 0; i < PUFFS; i++) this.addPuff(i, BURST, 1);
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

  private addPuff(i: number, born: number, thick: number): void {
    const lit = i % 3 === 0;
    this.puffs.push({
      img: this.scene.add.image(0, 0, TEX.puff).setTint(lit ? blend(this.glow, 0xffffff, 0.45) : 0x8f86a8).setRotation(Math.random() * 6).setVisible(false),
      side: (i % 2 ? 1 : -1) * (0.12 + Math.random() * 0.88), reach: 0.25 + Math.random() * 0.75, size: 0.34 + Math.random() * 0.4, life: 0.75 + Math.random() * 0.6,
      born, thick,
    });
  }

  /** Rolls out to the sides and towards the player, and lifts as it thins. */
  private drawPuffs(a: number): void {
    const { model } = this;
    for (const p of this.puffs) {
      const k = (a - p.born) / p.life;
      p.img.setVisible(k > 0 && k < 1);
      if (k <= 0 || k >= 1) continue;
      const out = 1 - Math.pow(1 - k, 3);
      const at = model.floor(p.side * (0.15 + out * 1.15), -0.4 - p.reach * out * 0.75);
      const size = p.size * (0.35 + out) * at.scale;
      p.img.setPosition(at.x, at.y - size * (0.12 + k * 0.16)).setDisplaySize(size * 1.3, size * 1.1).setAlpha(Math.min(1, k * 12) * (1 - k) * 0.4 * p.thick);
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
      const on = this.blink ?? Math.pow(Math.max(0, Math.sin(t * 2.6)), 6);
      const size = LAMP * p.scale * (this.blink === null ? 1 : 1 + 7 * this.blink);
      this.lamps[i]!.setTint(this.blink !== null ? CYAN : i === 0 ? 0xff3b30 : 0x3dff7a).setPosition(p.x, p.y).setDisplaySize(size, size).setAlpha((this.blink === null ? 0.25 + 0.75 * on : on) * Math.exp(-gone * 0.4));
      this.cores[i]!.setVisible(this.blink !== null && this.lamps[i]!.visible).setPosition(p.x, p.y).setDisplaySize(size * 0.4, size * 0.4).setAlpha(on);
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
export function flyOut(scene: Phaser.Scene, done: () => void, camera = scene.cameras.main): void {
  camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, done);
  camera.fadeOut(FADE, ...LAUNCH_LIGHT);
}
