/** Draws the landing film (story/film/LandingFilm.ts): the home station as a city to the horizon, its traffic, and the way in. */
import type Phaser from 'phaser';
import { smooth } from '../../core/ease';
import { clamp } from '../../core/math';
import { LandingFilm, STATION_TILE, TOUCHDOWN_AT, type Approach, type Craft } from '../../story/film/LandingFilm';
import { along, axes, horizon, type Lens } from '../../story/film/Lens';
import { TEX } from '../textures';
import { filmFlame, filmShip } from './filmShip';
import { FilmStage } from './FilmStage';
import { HullPlane } from './HullPlane';
import { Pyro, mixColor } from './Pyro';

const FALCON = 86;
const VIOLET = 0xa060ff;
const AMBER = 0xffb45a;
const HAZE = 0x2a1a55;
/** Runway lamps on each side. */
const LAMPS = 14;

export class LandingPicture {
  readonly film: LandingFilm;
  private readonly sky: FilmStage;
  private readonly hull: HullPlane;
  private readonly stage: FilmStage;
  private readonly pyro: Pyro;

  constructor(scene: Phaser.Scene, start: Approach, private readonly shipKey: string) {
    this.film = new LandingFilm(start);
    this.sky = new FilmStage(scene, -20);
    this.hull = new HullPlane(scene, -10, {
      ground: TEX.stationHull, tile: STATION_TILE, decal: TEX.stationBay, haze: HAZE, hazeFrom: 2600, hazeRate: 0.00013, relief: 34, rim: 0x5a35a0, torn: false, wall: 520,
    });
    this.stage = new FilmStage(scene, 0);
    this.pyro = new Pyro(scene, this.stage);
  }

  show(t: number): void {
    const { film, stage } = this;
    const lens = film.lens(t);
    const ship = film.ship(t);
    this.heavens(lens, t);
    this.hull.show(lens, {
      time: t, south: film.edge, north: film.edge - 11000, side: 7400, alpha: 1, decal: film.bay, blast: null,
      shadow: { x: ship.x + ship.z * 0.25, y: ship.y + ship.z * 0.2, radius: FALCON * (0.62 + ship.z / 260), power: 0.75 * clamp(1 - ship.z / 420, 0, 1) },
    });
    stage.begin(lens);
    const far = horizon(lens, stage.height);
    stage.flat(TEX.glow, stage.width / 2, far, stage.width * 2.4, stage.height * 0.26, { tint: 0x6a45d8, alpha: 0.4 * smooth((t - 2) / 3), glow: true, angle: lens.roll }, 1e5);
    this.streets(t);
    this.guides(t);
    for (const c of film.craft(t)) this.craft(c, t);
    filmFlame(stage, ship, ship, FALCON, ship.thrust, t);
    filmShip(stage, this.shipKey, ship, ship, { size: FALCON, layers: 7 });
    this.touchdown(t);
    stage.end();
  }

  destroy(): void {
    this.sky.destroy();
    this.hull.destroy();
    this.stage.destroy();
  }

  /** The sky from the hangar window, and the station's own spires standing over its horizon. */
  private heavens(lens: Lens, t: number): void {
    const { sky, film } = this;
    const { width: w, height: h } = sky;
    sky.begin(lens);
    const y = horizon(lens, h);
    const c = Math.cos(lens.roll);
    const s = Math.sin(lens.roll);
    // Turns with the picture around its middle.
    const at = (dx: number, dy: number): [number, number] => [w / 2 + dx * c - dy * s, h / 2 + dx * s + dy * c];
    const drop = clamp(y, -h, h) - h / 2;
    const [sx, sy] = at(0, drop * 0.16);
    // Big enough to fill the corners at any turn.
    const wide = Math.max(w * Math.abs(c) + h * Math.abs(s), ((w * Math.abs(s) + h * Math.abs(c) + h * 0.5) * 1916) / 821);
    sky.flat(TEX.menu(1), sx, sy, wide, wide * (821 / 1916), { angle: lens.roll, alpha: smooth(t / 1.6) }, 100);
    if (y > -h) {
      // The middle of the station, far behind the deck; it grows as she nears.
      const depth = lens.y - (film.edge - 9000);
      const k = (lens.focal / depth) * 11000;
      const [tx, ty] = at(0, y - h / 2 + k * 0.055);
      sky.flat(TEX.menu(2), tx, ty, k * 1.7, k * 1.7 * (941 / 1672), { angle: lens.roll, tint: 0x9a8cc8, alpha: smooth((t - 1.2) / 1.4), originX: 0.525, originY: 0.5 }, 80);
    }
    sky.end();
  }

  /** Lights running along the hull: somebody is always on the way somewhere. */
  private streets(t: number): void {
    for (const l of this.film.lanes) {
      const run = ((((l.phase + (t * l.speed) / 2400) % 1) + 1) % 1) - 0.5;
      const p = { x: l.x + (l.along === 'x' ? run * 2400 : 0), y: Math.min(this.film.edge - 60, l.y + (l.along === 'y' ? run * 2400 : 0)), z: 40 };
      // Not across the open deck.
      if (Math.abs(p.x) < this.film.bay.w * 0.5 && p.y > this.film.bay.y - this.film.bay.h * 0.5) continue;
      this.pyro.light(p, 46, l.warm ? AMBER : 0x9fd8ff, 0.8 * (1 - Math.abs(run) * 1.7));
    }
  }

  private guides(t: number): void {
    const { film, pyro, stage } = this;
    const { bay, beacons } = film;
    const on = smooth((t - 0.8) / 1.4);
    const pairs = beacons.length / 2;
    beacons.forEach((b, i) => {
      const lit = film.lit(t, pairs - 1 - Math.floor(i / 2), pairs + LAMPS) * on;
      stage.billboard(TEX.ring, b, 34, 34, { tint: VIOLET, alpha: 0.8 * on });
      pyro.light(b, 60 + lit * 90, VIOLET, 0.35 * on + lit * 0.65);
      pyro.light(b, 24, 0xffffff, lit);
    });
    for (let i = 0; i < LAMPS; i++) {
      const y = bay.from + (bay.to - bay.from) * (i / (LAMPS - 1));
      const lit = film.lit(t, pairs + i, pairs + LAMPS) * on;
      for (const side of [-1, 1]) {
        const p = { x: side * bay.lampX, y, z: 4 };
        pyro.light(p, 50 + lit * 120, VIOLET, 0.25 * on + lit * 0.7);
        pyro.light(p, 26, 0xf0e4ff, lit);
      }
    }
    // Warm light falls out of the open hangar.
    stage.plate(TEX.glow, { x: 0, y: bay.gate + 120, z: 30 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 900, 620, { tint: AMBER, alpha: 0.3 + 0.05 * Math.sin(t * 2), glow: true });
  }

  private craft(c: Craft, t: number): void {
    const { stage, pyro } = this;
    filmShip(stage, TEX.traffic(c.kind), c, c, { size: c.size, height: 0.14, layers: c.size > 300 ? 9 : 6 });
    const { nose, right } = axes(c);
    if (c.kind === 3) {
      pyro.light(c, 40, 0x9fe8ff, 0.4 + 0.3 * Math.sin(t * 5 + c.x));
      return;
    }
    pyro.light(along(c, nose, -c.size * 0.46), c.size * 0.42, c.kind === 1 || c.kind === 5 ? AMBER : 0x9f8cff, 0.6);
    // Running lights blink out of step.
    const blink = Math.sin(t * 5 + c.size) > 0.75 ? 1 : 0.1;
    for (const side of [-1, 1]) pyro.light(along(c, right, side * c.size * 0.24), c.size * 0.12 + 12, side < 0 ? 0xff5050 : 0x60ff9a, blink);
  }

  /** The pad answers as she comes down: its ring brightens, and the last thrust blows out over the deck. */
  private touchdown(t: number): void {
    const { film, stage } = this;
    const flat = { right: { x: 1, y: 0, z: 0 }, down: { x: 0, y: 1, z: 0 } };
    const pad = { x: 0, y: film.pad, z: 3 };
    const near = smooth((t - TOUCHDOWN_AT + 4) / 3.4);
    const size = film.bay.padRadius * 2;
    const down = t - TOUCHDOWN_AT;
    const tint = down > 0 ? mixColor(VIOLET, 0x7dffb0, smooth(down / 0.5)) : VIOLET;
    stage.plate(TEX.ring, pad, flat.right, flat.down, size, size, { tint, alpha: near * (0.55 + 0.3 * Math.sin(t * 6)), glow: true, lift: -20 });
    if (down > 0) stage.plate(TEX.ring, pad, flat.right, flat.down, size * (1 + down * 1.4), size * (1 + down * 1.4), { tint, alpha: Math.max(0, 0.8 - down), glow: true, lift: -20 });
    // Vapour, from the last metres until it has thinned out.
    for (let i = 0; i < 26; i++) {
      const born = TOUCHDOWN_AT - 1.5 + i * 0.07;
      const age = (t - born) / 2.2;
      if (age <= 0 || age >= 1) continue;
      const a = i * 2.4;
      const r = 26 + 190 * (1 - (1 - age) ** 2);
      this.pyro.puff({ x: Math.cos(a) * r, y: film.pad + Math.sin(a) * r, z: 6 }, 60 + age * 150, a + age, 0xb8b4d0, 0.26 * (1 - age), false, true);
    }
  }
}
