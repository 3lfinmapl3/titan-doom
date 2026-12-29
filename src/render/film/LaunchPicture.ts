/** Draws the way out (story/film/LaunchFilm.ts): the runway, open space, the hollow wreck, and the mission's own sky at the end. */
import type Phaser from 'phaser';
import { smooth } from '../../core/ease';
import { clamp, lerp } from '../../core/math';
import { Rng } from '../../core/rng';
import { STATION_TILE } from '../../story/film/LandingFilm';
import { DIVE_AT, LAUNCH_SECONDS, LaunchFilm, OUT_AT, WRECK } from '../../story/film/LaunchFilm';
import { along, axes, type Lens } from '../../story/film/Lens';
import { Backdrop, skyCover } from '../Backdrop';
import { rockTexture } from '../hazardTextures';
import { TEX } from '../textures';
import { filmFlame, filmShip } from './filmShip';
import { FilmStage } from './FilmStage';
import { HullPlane } from './HullPlane';
import { Pyro, mixColor } from './Pyro';

/** The mission's sky: the film ends on it. */
const SKY = 3;
const FALCON = 86;
const VIOLET = 0xa060ff;
const STARLIGHT = 0xcfe4ff;
/** What the dark inside the wreck looks like from afar. */
const GLOOM = 0x141826;
const LAMPS = 16;
const SPECKS = 90;

export class LaunchPicture {
  readonly film = new LaunchFilm();
  private readonly backdrop: Backdrop;
  private readonly sky: FilmStage;
  private readonly station: HullPlane;
  private readonly floor: HullPlane;
  private readonly stage: FilmStage;
  private readonly pyro: Pyro;
  private readonly specks: readonly { x: number; z: number; phase: number }[];

  /** `flash`: colour of the light the take-off ends in; the film opens out of it. */
  constructor(private readonly scene: Phaser.Scene, private readonly shipKey: string, private readonly flash: number) {
    this.backdrop = new Backdrop(scene, SKY);
    this.sky = new FilmStage(scene, -20);
    this.station = new HullPlane(scene, -10, {
      ground: TEX.stationHull, tile: STATION_TILE, decal: TEX.stationBay, haze: 0x2a1a55, hazeFrom: 2600, hazeRate: 0.00013, relief: 34, rim: 0x5a35a0, torn: false,
    });
    this.floor = new HullPlane(scene, -9, {
      ground: TEX.stationHull, tile: 1500, decal: TEX.stationBay, haze: GLOOM, hazeFrom: 500, hazeRate: 0.0005, relief: 40, rim: 0x33405e, torn: true,
    });
    this.stage = new FilmStage(scene, 0);
    this.pyro = new Pyro(scene, this.stage);
    const rng = new Rng(5);
    this.specks = Array.from({ length: SPECKS }, () => ({ x: rng.range(-900, 900), z: rng.range(-420, 620), phase: rng.next() }));
  }

  show(t: number): void {
    const { film, stage } = this;
    const lens = film.lens(t);
    const ship = film.ship(t);
    this.heavens(lens, t);
    if (lens.y > film.edge && lens.z > 1) {
      this.station.show(lens, {
        time: t, south: 9000, north: film.edge, side: 7400, alpha: 1, decal: film.bay, blast: null,
        shadow: { x: ship.x + ship.z * 0.25, y: ship.y, radius: FALCON * (0.62 + Math.max(0, ship.z) / 260), power: 0.75 * clamp(1 - ship.z / 420, 0, 1) },
      });
    } else this.station.hide();
    if (t > DIVE_AT - 3.4 && t < OUT_AT + 3) {
      this.floor.show(lens, { time: t, south: film.mouth, north: film.exit, side: WRECK.floor, alpha: smooth((t - DIVE_AT + 3.4) / 0.8), decal: null, blast: null, shadow: { x: ship.x, y: ship.y, radius: 90, power: 0.5 } });
    } else this.floor.hide();

    stage.begin(lens);
    if (t < DIVE_AT) this.departure(t);
    this.scrap(t);
    if (t > 2 && t < OUT_AT + 3) this.wreck(lens, t);
    this.rush(t);
    filmFlame(stage, ship, ship, FALCON, ship.thrust, t);
    filmShip(stage, this.shipKey, ship, ship, { size: FALCON, layers: 7 });
    const light = Math.max(clamp(1 - t / 0.9, 0, 1) ** 1.5, t > OUT_AT - 0.35 ? 0.5 * clamp(1 - Math.abs(t - OUT_AT) / (t < OUT_AT ? 0.35 : 0.8), 0, 1) : 0);
    stage.flat('__WHITE', stage.width / 2, stage.height / 2, stage.width, stage.height, { tint: this.flash, alpha: light }, -1e6);
    stage.end();
  }

  destroy(): void {
    this.backdrop.destroy();
    this.sky.destroy();
    this.station.destroy();
    this.floor.destroy();
    this.stage.destroy();
  }

  /** One painting all the way: nearer and lower while she looks ahead, and exactly the mission's by the time she looks down. */
  private heavens(lens: Lens, t: number): void {
    const { sky, film, scene } = this;
    const { width: w, height: h } = sky;
    const end = film.ship(LAUNCH_SECONDS);
    const [x, y] = [lens.x - end.x, film.ship(t).y - end.y];
    this.backdrop.update({ midPoint: { x, y }, scrollX: x - w / 2, scrollY: y - h / 2 });
    sky.begin(lens);
    const ahead = Math.sin(lens.pitch) ** 2;
    const cover = skyCover(scene, SKY);
    const size = cover.scale * (1 + ahead * (0.5 + t * 0.012));
    const drift = clamp(y * cover.rate, -cover.drift, cover.drift);
    const there = 1 - smooth((t - LAUNCH_SECONDS + 1.8) / 1.5);
    sky.flat(TEX.battleBg(SKY), w / 2 - x * 0.05 - lens.roll * 160, h / 2 - lerp(drift, 0, ahead) + ahead * h * 0.06, cover.width * size, cover.height * size, {
      angle: lens.roll, alpha: there, tint: mixColor(cover.tint, 0xd0d0e0, ahead),
    }, 100);
    // The dark of the wreck closes in around the picture.
    const inside = smooth((t - DIVE_AT) / 0.5) * (1 - smooth((t - OUT_AT + 0.3) / 0.5));
    sky.flat('__WHITE', w / 2, h / 2, w, h, { tint: 0x05070f, alpha: inside * 0.72 }, 50);
    sky.end();
  }

  /** The runway's lamps race ahead of her; a freighter comes in over her head. */
  private departure(t: number): void {
    const { film, pyro, stage } = this;
    const { bay } = film;
    for (let i = 0; i < LAMPS; i++) {
      const y = lerp(bay.from, bay.to, i / (LAMPS - 1));
      const lit = 0.3 + 0.7 * Math.max(0, 1 - ((((t * 1.6 - i / LAMPS) % 1) + 1) % 1) * 3.5);
      for (const side of [-1, 1]) {
        const p = { x: side * bay.lampX, y, z: 4 };
        pyro.light(p, 60 + lit * 130, VIOLET, 0.3 + lit * 0.65);
        pyro.light(p, 28, 0xf0e4ff, lit);
      }
    }
    const f = film.freighter(t);
    filmShip(stage, TEX.traffic(0), f, f, { size: 760, height: 0.16, layers: 10 });
    const { nose, right } = axes(f);
    pyro.light(along(f, nose, -350), 330, 0x9f8cff, 0.65);
    for (const side of [-1, 1]) pyro.light(along(f, right, side * 170), 80, side < 0 ? 0xff5050 : 0x60ff9a, Math.sin(t * 5) > 0.2 ? 1 : 0.15);
  }

  private scrap(t: number): void {
    // Gone before the picture becomes the mission's, whose own rocks wait further out.
    const alpha = 1 - smooth((t - LAUNCH_SECONDS + 3) / 1.6);
    for (const r of this.film.rocks) {
      const s = this.stage.spot(r);
      if (s.depth < 20 || s.depth > 6500) continue;
      const far = clamp((s.depth - 900) / 5000, 0, 1);
      this.stage.billboard(rockTexture('yard', r.look), r, r.size, r.size, { angle: r.spin * t + r.size, tint: mixColor(0xd8d8e4, 0x3a3d55, far), alpha: alpha * clamp((6500 - s.depth) / 1500, 0, 1), fade: r.size });
    }
  }

  /** Its torn end, ring after ring, sparks from dead cables, and starlight at the far end. */
  private wreck(lens: Lens, t: number): void {
    const { film, stage, pyro } = this;
    const middle = { x: 0, y: film.mouth, z: WRECK.middle };
    const shade = (depth: number): number => mixColor(0xc4cbe0, GLOOM, clamp((depth - 250) / 3000, 0, 1));
    const mouth = stage.spot(middle);
    if (mouth.depth > 20) {
      const seen = clamp((9000 - mouth.depth) / 2500, 0, 1);
      stage.billboard(TEX.wreckMouth, middle, 2350, 1660, { tint: mixColor(0xe4e8f4, 0x2c3048, clamp((mouth.depth - 500) / 6500, 0, 1)), alpha: seen, fade: 120 });
    }
    for (const r of film.rings) {
      const depth = lens.y - r.y;
      if (depth < 15 || depth > 4300) continue;
      stage.billboard(TEX.wreckRib(r.kind), r, r.size, r.size, { angle: r.angle, tint: shade(depth), alpha: clamp((4300 - depth) / 900, 0, 1), fade: 50 });
      // Emergency lamps still burn on some.
      if (Math.round(r.angle * 10) % 3 === 0) pyro.light({ x: r.x + Math.cos(r.angle) * 330, y: r.y + 4, z: r.z + Math.sin(r.angle) * 330 }, 150, 0xffa040, 0.55 + 0.35 * Math.sin(t * 7 + r.angle));
    }
    for (const s of film.shorts) {
      const age = t - s.from;
      if (age <= 0 || age > 2) continue;
      pyro.light(s, 260, 0x9fd0ff, Math.max(0, 0.9 - age) * (Math.sin(t * 60) > 0 ? 1 : 0.4));
      pyro.sparks(s, age, 26, 420, Math.round(s.from * 100), -0.9);
    }
    const out = { x: 0, y: film.exit - 500, z: WRECK.middle };
    const on = smooth((t - DIVE_AT + 1) / 2) * (1 - smooth((t - OUT_AT) / 0.5));
    pyro.light(out, 1500, STARLIGHT, 0.75 * on);
    pyro.light(out, 620, 0xffffff, 0.7 * on);
  }

  /** Dust that turns into lines with speed. */
  private rush(t: number): void {
    const ship = this.film.ship(t);
    const speed = (this.film.ship(t - 0.05).y - ship.y) / 0.05;
    const alpha = 0.55 * smooth((t - 0.4) / 1) * (1 - smooth((t - OUT_AT - 1.4) / 2));
    if (alpha <= 0) return;
    for (const s of this.specks) {
      const deep = 2200;
      const y = ship.y + 300 - ((((s.phase * deep - ship.y) % deep) + deep) % deep);
      if (y > this.film.edge && ship.z + s.z < 10) continue;
      const at = { x: ship.x + s.x, y, z: ship.z + s.z };
      this.stage.streak(TEX.streak, { ...at, y: y - speed * 0.045 }, at, 2.4, { tint: STARLIGHT, alpha: alpha * clamp((ship.y + 300 - y) / 300, 0, 1), glow: true });
    }
  }
}
