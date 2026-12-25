/** Draws the opening film (story/film/EscapeFilm.ts): the Titan's hull to the horizon, the blast, the chase. */
import type Phaser from 'phaser';
import { clamp } from '../../core/math';
import { BOOM_AT, EscapeFilm, FAILING, FALCON_SIZE, TITAN_TILE, WOUND, boltAt, type Bolt } from '../../story/film/EscapeFilm';
import { along, axes, horizon, type Lens, type V3 } from '../../story/film/Lens';
import { rockTexture } from '../hazardTextures';
import { TEX } from '../textures';
import { filmFlame, filmShip } from './filmShip';
import { FilmStage } from './FilmStage';
import { HullPlane, type HullLook } from './HullPlane';
import { Pyro, mixColor } from './Pyro';

export const TITAN_HULL: HullLook = {
  ground: TEX.titanHull, tile: TITAN_TILE, decal: TEX.titanWound, haze: 0x3a1012, hazeFrom: 700, hazeRate: 0.00034, relief: 46, rim: 0x7a2410, torn: true,
};
const HAZE = TITAN_HULL.haze;
const STINGER = 118;

export class EscapePicture {
  readonly film = new EscapeFilm();
  private readonly sky: FilmStage;
  private readonly hull: HullPlane;
  private readonly stage: FilmStage;
  private readonly pyro: Pyro;

  constructor(scene: Phaser.Scene) {
    this.sky = new FilmStage(scene, -20);
    this.hull = new HullPlane(scene, -10, TITAN_HULL);
    this.stage = new FilmStage(scene, 0);
    this.pyro = new Pyro(scene, this.stage);
  }

  show(t: number): void {
    const { film, stage } = this;
    const lens = film.lens(t);
    const story = film.story(t);
    const after = t - BOOM_AT;
    this.heavens(lens, t);
    const failing = clamp((after + FAILING) / FAILING, 0, 1);
    this.hull.show(lens, {
      time: t, south: 1e6, north: -1e6, alpha: 1,
      decal: after > 0.05 ? { x: WOUND.x, y: WOUND.y, w: WOUND.size, h: WOUND.size } : null,
      blast: after < 0 ? { ...WOUND, radius: 500, power: failing ** 2 * (0.55 + 0.35 * Math.sin(t * 43)) } : { ...WOUND, radius: 1500, power: 1.6 * Math.exp(-story * 1.15) + 0.12 },
      shadow: null,
    });

    stage.begin(lens);
    // Glowing dust along the horizon joins the ground to what is behind it.
    const far = horizon(lens, stage.height);
    stage.flat(TEX.glow, stage.width / 2, far, stage.width * 2.6, stage.height * 0.3, { tint: 0xa8301c, alpha: 0.42, glow: true }, 1e5);
    this.city(lens, after > 0 ? Math.exp(-story * 1.1) : 0);
    for (const b of film.bursts) this.pyro.blast(b.at, b.radius, (t - b.from) / b.seconds, Math.round(b.from * 100) % 977, b.rise);
    if (after > 0) this.eruption(t, story);
    this.hunters(t);
    for (const b of film.bolts) if (t >= b.from && t < b.until) this.bolt(b, t);
    this.falcon(t);
    if (after > 0 && after < 0.4) stage.flat('__WHITE', stage.width / 2, stage.height / 2, stage.width, stage.height, { tint: 0xffe9c0, alpha: (1 - after / 0.4) ** 2 * 0.85 }, -1e6);
    const dark = 1 - clamp(t / 3.4, 0, 1);
    stage.flat('__WHITE', stage.width / 2, stage.height / 2, stage.width, stage.height, { tint: 0x000000, alpha: dark }, -1e6);
    stage.end();
  }

  destroy(): void {
    this.sky.destroy();
    this.hull.destroy();
    this.stage.destroy();
  }

  /** Behind the hull: space, a red haze, and the Titan's own claws and eyes above the horizon. */
  private heavens(lens: Lens, t: number): void {
    const { sky } = this;
    const { width: w, height: h } = sky;
    const y = horizon(lens, h);
    sky.begin(lens);
    if (y > -h * 0.6) {
      const spaceW = w * 1.25;
      sky.flat(TEX.battleBg(0), w / 2 - lens.roll * 200, y + 60, spaceW, Math.max(h * 0.95, spaceW * 0.42), { originY: 1 }, 100);
      sky.flat(TEX.glow, w / 2, y, w * 2.2, h * 0.95, { tint: 0x8a1512, alpha: 0.5, glow: true }, 90);
      // Nearer with every second, and still far too big for the picture.
      const near = 1 + clamp(t / 26, 0, 1) * 0.35;
      const tw = w * 1.35 * near;
      const th = tw * (941 / 1672);
      sky.flat(TEX.titanFull, w / 2, y + th * 0.56, tw, th, { tint: 0x8a5a5c, originY: 1, angle: lens.roll }, 80);
      const breath = 0.5 + 0.5 * Math.sin(t * 1.3);
      for (const x of [-0.108, 0, 0.108]) sky.flat(TEX.glow, w / 2 + x * tw, y + th * (0.56 - 0.745 - (x === 0 ? 0.01 : 0)), tw * 0.07, tw * 0.07, { tint: 0xff2a20, alpha: 0.5 + breath * 0.45, glow: true }, 70);
    }
    sky.end();
  }

  /** Towers and guns stand up from the hull; from straight above they fold into it. */
  private city(lens: Lens, fire: number): void {
    const tall = Math.sin(lens.pitch);
    if (tall < 0.1) return;
    for (const tower of this.film.towers) {
      const base = { x: tower.x, y: tower.y, z: -tower.size * 0.07 };
      const s = this.stage.spot(base);
      if (s.depth < 60 || s.depth > 6500) continue;
      const far = clamp((s.depth - 700) / 4200, 0, 1);
      const size = tower.size * s.scale;
      const alpha = clamp((6500 - s.depth) / 1800, 0, 1) * clamp((s.depth - 60) / 120, 0, 1) * clamp((tall - 0.1) / 0.45, 0, 1);
      this.stage.flat(tower.gun ? rockTexture('titan', 2) : TEX.titanTower, s.x, s.y, size * (tower.gun ? 0.8 : 1), size * tall * (tower.gun ? 0.8 : 1), {
        originY: 1, tint: mixColor(mixColor(0xb0a4a4, 0xffb489, fire), mixColor(HAZE, 0xffffff, 0.14), far), alpha,
      }, s.depth);
    }
  }

  /** `s`: story seconds since the blast. */
  private eruption(t: number, s: number): void {
    const { pyro, stage, film } = this;
    const up = (z: number): V3 => ({ x: WOUND.x, y: WOUND.y, z });
    pyro.blast(up(30), 330, s / 3.4, 1, 420);
    pyro.blast({ x: WOUND.x - 170, y: WOUND.y + 40, z: 20 }, 190, (s - 0.05) / 2.6, 2, 260);
    pyro.blast({ x: WOUND.x + 190, y: WOUND.y - 70, z: 20 }, 210, (s - 0.09) / 2.8, 3, 300);
    pyro.sparks(up(20), s, 150, 1150, 5, 1.1);
    // The shock runs out along the hull.
    const ring = s * 1500;
    stage.plate(TEX.ring, up(4), { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, ring * 2, ring * 2, { tint: 0xffc890, alpha: 0.4 * Math.max(0, 1 - s * 1.3), glow: true });
    for (const c of film.chunks(t)) {
      const hot = Math.exp(-s * 1.4);
      filmShip(stage, rockTexture('titan', c.look), c, c.turn, { size: c.size, height: 0.16, layers: c.size > 60 ? 4 : 2, alpha: clamp((5 - s) / 1.5, 0, 1), tint: mixColor(0x9a9298, 0xffb070, hot) });
    }
  }

  private hunters(t: number): void {
    for (const h of this.film.hunters(t)) {
      filmShip(this.stage, TEX.alien('stinger'), h, h, { size: STINGER, height: 0.17, layers: 6 });
      const { nose } = axes(h);
      this.pyro.light(along(h, nose, -STINGER * 0.35), 60, 0xff3a30, 0.35 + 0.15 * Math.sin(t * 30 + h.id));
    }
  }

  private bolt(b: Bolt, t: number): void {
    const head = boltAt(b, t);
    const tail = boltAt(b, Math.max(b.from, t - (b.flak ? 0.09 : 0.045)));
    const w = b.flak ? 15 : 12;
    this.stage.streak(TEX.streak, tail, head, w * 1.5, { tint: b.flak ? 0xff5a1e : 0xff2838, alpha: 0.9, glow: true });
    this.stage.streak(TEX.streak, tail, head, w * 0.6, { tint: 0xffe6d4, glow: true });
    this.pyro.light(head, 60, b.flak ? 0xff6a28 : 0xff2838, 0.5);
  }

  private falcon(t: number): void {
    const { film, stage, pyro } = this;
    const pose = film.falcon(t);
    if (!pose) return;
    // Burning gas out of the blast, then smoke.
    for (let i = 0; i < 44; i++) {
      const q = 0.05 + i * 0.045;
      if (q > pose.age) break;
      const age = (pose.age - q) / (0.5 + q * 0.5);
      if (age >= 1) continue;
      const p = film.falcon(film.when(q))!;
      const { nose } = axes(p);
      pyro.trail(along(p, nose, -30), 42 + age * 70, age, q < 0.5, i);
    }
    const heat = Math.exp(-pose.age * 2);
    filmFlame(stage, pose, pose, FALCON_SIZE, pose.thrust, t);
    filmShip(stage, TEX.ship('falcon'), pose, pose, { size: FALCON_SIZE, tint: mixColor(0xffffff, 0xffb070, heat), layers: 7 });
  }
}
