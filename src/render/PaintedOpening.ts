/**
 * The painted look of the opening cutscene: the same OpeningFilm as the pixel
 * version, drawn at full resolution with the game's own art, smooth renderings
 * of the story drawings, and soft fire and smoke.
 */
import Phaser from 'phaser';
import { clamp, lerp, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { BARS, BOOM_AT, CHASE_BLAST_AT, CHASE_SECONDS, FAILING, OpeningFilm, REVEAL_SECONDS, SCENE_HEIGHT, storyTime, type Debris } from '../story/OpeningFilm';
import { MOTHERSHIP, blowUnit, drawMothership } from '../story/pixel/mothership';
import type { Ramp } from '../story/pixel/PixelGrid';
import { drawFalconFront, drawStingerFront } from '../story/pixel/ships';
import { SmoothGrid, noise, smooth } from '../story/pixel/SmoothGrid';
import { Easel } from './Easel';
import { gridTexture } from './pixelTexture';
import { TEX } from './textures';

const ART = { ship: 'painted-mothership', wreck: 'painted-mothership-hit', falcon: 'painted-falcon', bug: 'painted-stinger-', rock: 'painted-rock-', puff: 'painted-puff' } as const;
const ROCKS = 4;
const FALCON_FRONT = { w: 132, h: 64 };
const STINGER_FRONT = { w: 84, h: 64 };

const FIRE: Ramp = [0xfffbe0, 0xffe27a, 0xffab35, 0xf0562a, 0xa3202c, 0x4a2030, 0x241c28, 0x15131c];
const ROCK: Ramp = [0x0b0c15, 0x1a1b29, 0x2b2c3f, 0x565a72, 0x7d8299];

export class PaintedOpening {
  private readonly easel: Easel;
  private readonly film: OpeningFilm;
  /** Screen pixels per scene unit. */
  private readonly u: number;
  private readonly w: number;

  constructor(private readonly scene: Phaser.Scene) {
    const { width, height } = scene.scale;
    this.u = height / SCENE_HEIGHT;
    this.w = width / this.u;
    this.film = new OpeningFilm(this.w);
    this.easel = new Easel(scene, 0);
    paintTextures(scene);
  }

  /** `t` runs through both shots, like the film. */
  show(t: number): void {
    this.easel.begin();
    if (t < REVEAL_SECONDS) this.reveal(t);
    else this.chase(t - REVEAL_SECONDS);
    this.easel.end();
  }

  destroy(): void {
    this.easel.destroy();
  }

  // ---------------------------------------------------------------- shot 1

  private reveal(t: number): void {
    const { film } = this;
    const after = t - BOOM_AT;
    const [jx, jy] = film.shake(t);
    const debris = film.debris(t);
    this.sky(film.pan(t) * 0.55 + 0.12, jx * 0.5, jy * 0.5);
    this.stars(film.pan(t) * 60);
    this.rocks(debris, t, false);
    this.relic(t);

    const [mx, my] = film.mothership(t);
    const breath = 0.5 + Math.sin(t * 1.7) * 0.5;
    this.image(after > 0.06 ? ART.wreck : ART.ship, mx + MOTHERSHIP.width / 2, my + MOTHERSHIP.height / 2, MOTHERSHIP.width, MOTHERSHIP.height);
    const { x: cx, y: cy } = MOTHERSHIP.core;
    this.light(mx + cx, my + cy, 90 + breath * 22, 0xff2a30, 0.42 + breath * 0.2);
    this.light(mx + cx, my + cy, 30, 0xffd0a0, 0.5 + breath * 0.3);
    for (const d of [-26, 0, 26]) this.light(mx + cx + d, my + cy - 43, 22, 0xff3a3a, 0.5 + 0.2 * Math.sin(t * 2.3 + d));
    for (const s of after > 0 ? [-1] : [-1, 1]) this.light(mx + cx + s * (MOTHERSHIP.unit.x - cx), my + MOTHERSHIP.unit.y + 1, 52, 0xff2030, 0.35);

    const [ux, uy] = film.unit(t);
    if (after > 0) this.escape(after, ux, uy);
    else if (after > -FAILING) this.failing(after + FAILING, ux, uy);
    this.rocks(debris, t, true);

    if (after > 0 && after < 0.35) this.veil(0xfffbe0, (1 - after / 0.35) ** 2);
    this.block(0, 0, this.w, BARS, 0x000000);
    this.block(0, SCENE_HEIGHT - BARS, this.w, BARS, 0x000000);
    this.veil(0x000000, 1 - clamp(t / 3, 0, 1));
  }

  private failing(t: number, ux: number, uy: number): void {
    for (let i = 0; i < 6; i++) {
      const r = new Rng(i + 40);
      this.blast(ux + r.range(-20, 22), uy + r.range(-10, 11), 9 + i * 2, (t - 0.15 - i * 0.25) / 0.45, i);
    }
    this.light(ux, uy, 60 + t * 40, 0xff7a2a, (t / FAILING) * (0.5 + 0.3 * Math.sin(t * 50)));
  }

  private escape(after: number, ux: number, uy: number): void {
    const s = storyTime(after);
    // The light of the blast on everything around it, then a thin shock ring.
    this.light(ux, uy, 420, 0xff8a3a, 0.75 * Math.exp(-s * 1.7));
    const ring = s * 330;
    this.easel.draw(TEX.ring, ux * this.u, uy * this.u, { w: ring * 2 * this.u, h: ring * 1.1 * this.u, tint: 0xffd9a8, alpha: 0.26 * Math.max(0, 1 - s * 1.6), glow: true });
    this.blast(ux + 4, uy, 84, s / 2.6, 1);
    this.blast(ux + 34, uy - 16, 42, (s - 0.08) / 1.9, 2);
    this.blast(ux - 20, uy + 22, 36, (s - 0.14) / 1.8, 3);
    this.sparks(ux, uy, s);

    const pose = this.film.falcon(after);
    if (!pose) return;
    for (const [i, p] of this.film.trail(after).entries()) {
      const size = p.radius * 3.6;
      if (p.burning) this.puff(p.x, p.y, size, i * 1.7, blend(FIRE, p.age * 0.75), (1 - p.age) * 0.85, p.age < 0.45);
      else this.puff(p.x, p.y, size, i * 1.7 + p.age, blend([0x8a7d88, 0x4b4552, 0x26242e], p.age), (1 - p.age) * 0.5, false);
    }
    const side = this.u * pose.scale;
    if (pose.thrust > 0.03) {
      const cos = Math.cos(pose.heading);
      const sin = Math.sin(pose.heading);
      const flicker = 0.92 + Math.sin(after * 90) * 0.08;
      const x = (pose.x - cos * 25 * pose.scale) * this.u;
      const y = (pose.y - sin * 25 * pose.scale) * this.u;
      for (const [len, wide, tint] of [[70, 17, 0x2f8dff], [46, 10, 0xbdf4ff]] as const) {
        this.easel.draw(TEX.flame, x, y, { w: len * pose.thrust * flicker * side, h: wide * side, angle: pose.heading, originX: 1, tint, alpha: 0.95, glow: true });
      }
      this.light(pose.x - cos * 26 * pose.scale, pose.y - sin * 26 * pose.scale, 34 * pose.scale, 0x4fc4ff, pose.thrust * 0.8);
    }
    const heat = Math.exp(-s * 2.2);
    this.easel.draw(TEX.ship('falcon'), pose.x * this.u, pose.y * this.u, { w: 64 * side * pose.roll, h: 64 * side, angle: pose.heading + Math.PI / 2, tint: mixColor(0xffffff, 0xffb070, heat) });
  }

  private sparks(ux: number, uy: number, s: number): void {
    const r = new Rng(5);
    for (let i = 0; i < 90; i++) {
      const a = r.range(0, TAU);
      const v0 = r.range(70, 330);
      const life = r.range(0.7, 2.3);
      const k = s / life;
      if (k >= 1) continue;
      const d = (v0 * (1 - Math.exp(-s * 1.4))) / 1.4;
      const len = 2 + v0 * 0.075 * (1 - k);
      this.easel.draw(TEX.streak, (ux + Math.cos(a) * d) * this.u, (uy + Math.sin(a) * d * 0.85) * this.u, {
        w: len * this.u, h: (i % 6 ? 1.1 : 2.4) * this.u, angle: Math.atan2(Math.sin(a) * 0.85, Math.cos(a)), tint: blend(FIRE, k * 0.6), alpha: 1 - k * k, glow: true,
      });
    }
  }

  // ---------------------------------------------------------------- shot 2

  private chase(t: number): void {
    const { film, u } = this;
    const [cx, cy] = film.vanishing();
    this.sky(0.8 + Math.sin(t * 0.7) * 0.02, 0, 0);
    // The mothership burning, far behind.
    this.light(cx, cy, 150, 0xff6a2a, 0.5 + Math.sin(t * 7) * 0.05);
    this.image(ART.wreck, cx, cy, MOTHERSHIP.width * 0.3, MOTHERSHIP.height * 0.3);
    for (let i = 0; i < 9; i++) this.puff(cx + 24 + Math.sin(i * 2.4) * 11, cy + 2 + Math.cos(i * 3.1) * 8 - i, 20 + (i % 3) * 6, i + t * 0.25, i % 2 ? 0xffab35 : 0xf0562a, 0.5, true);
    this.speedLines(t, cx, cy);

    const close = clamp(t / CHASE_SECONDS, 0, 1);
    const flap = Math.floor(t * 24) % 2;
    for (const i of [0, 1] as const) {
      const [bx, by] = film.bug(i, t);
      const k = 0.75 + close * 0.45;
      this.easel.draw(ART.bug + flap, bx * u, by * u, { w: STINGER_FRONT.w * k * u, h: STINGER_FRONT.h * k * u, angle: Math.sin(t * 1.9 + i * 2) * 0.12 });
      this.light(bx, by - 5 * k, 46 * k, 0xff2030, 0.45);
    }

    const ship = film.runner(t);
    const shots = film.shots(t);
    const bolt = ({ head, tail, size }: (typeof shots)[number]): void => {
      const length = Math.hypot(head[0] - tail[0], head[1] - tail[1]) + size * 2;
      const angle = Math.atan2(head[1] - tail[1], head[0] - tail[0]);
      const at = { x: head[0] * u, y: head[1] * u };
      this.easel.draw(TEX.streak, at.x, at.y, { w: length * u, h: size * 2.6 * u, angle, originX: 0.92, tint: 0xff2838, alpha: 0.95, glow: true });
      this.easel.draw(TEX.streak, at.x, at.y, { w: length * 0.7 * u, h: size * 1.1 * u, angle, originX: 0.92, tint: 0xffe0d0, glow: true });
    };
    shots.filter((s) => s.size < 3.6).forEach(bolt);
    const k = 1 + close * 0.25;
    this.light(ship.x, ship.y - 6, 120 * k, 0x3aa8ff, 0.4 + Math.sin(t * 40) * 0.06);
    this.light(ship.x, ship.y - 6, 54 * k, 0xd8fbff, 0.7);
    this.easel.draw(ART.falcon, ship.x * u, ship.y * u, { w: FALCON_FRONT.w * k * u, h: FALCON_FRONT.h * k * u, angle: ship.bank });
    shots.filter((s) => s.size >= 3.6).forEach(bolt);

    const end = (t - CHASE_BLAST_AT) / (CHASE_SECONDS - CHASE_BLAST_AT);
    if (end > 0) {
      this.blast(cx + 30, 130, 120 + end * 300, 0.06 + end * 0.2, 7);
      this.light(cx + 30, 130, 300 + end * 700, 0xffb060, end);
      this.veil(0xfffbe0, clamp((end - 0.35) / 0.45, 0, 1));
    } else this.veil(0xfffbe0, 1 - clamp(t / 0.25, 0, 1));
  }

  private speedLines(t: number, cx: number, cy: number): void {
    const r = new Rng(3);
    for (let i = 0; i < 90; i++) {
      const a = r.range(0, TAU);
      const p = (r.next() + t * r.range(0.5, 1.1)) % 1;
      const d = 30 + p * p * 380;
      this.easel.draw(TEX.streak, (cx + Math.cos(a) * d) * this.u, (cy + Math.sin(a) * d * 0.75) * this.u, {
        w: (2 + p * 30) * this.u, h: (0.4 + p * 0.9) * this.u, angle: Math.atan2(Math.sin(a) * 0.75, Math.cos(a)), tint: 0xa8dcf0, alpha: p * 0.75, glow: true,
      });
    }
  }

  // ---------------------------------------------------------------- pieces

  /** Fire and smoke: seeded billows that swell, cool from white to ember and drift apart as smoke. */
  private blast(x: number, y: number, radius: number, age: number, seed: number): void {
    if (age <= 0 || age >= 1) return;
    const grow = 1 - (1 - age) ** 3;
    const billows = Array.from({ length: radius > 25 ? 34 : 12 }, (_, i) => {
      const r = new Rng(seed * 100 + i);
      const out = Math.sqrt(r.next());
      const a = r.range(0, TAU);
      return { x: x + Math.cos(a) * out * radius * grow * 0.8, y: y + Math.sin(a) * out * radius * grow * 0.72 - age * radius * 0.08, size: radius * r.range(0.55, 1.05) * (0.45 + grow * 0.75), heat: clamp(age * 1.15 + out * 0.3 - 0.08, 0, 1), turn: r.range(0, TAU) + age * r.range(-0.8, 0.8) };
    });
    // Cold smoke behind, hot gas in front.
    billows.sort((p, q) => q.heat - p.heat);
    for (const b of billows) this.puff(b.x, b.y, b.size, b.turn, blend(FIRE, b.heat), Math.min(1, (1 - age) * 1.8) * (b.heat > 0.6 ? 0.55 : 0.8), b.heat < 0.52);
    this.light(x, y, radius * 3 * grow, 0xff9a40, (1 - age) ** 2 * 0.8);
    this.light(x, y, radius * 1.3 * grow, 0xfff2c8, Math.max(0, 1 - age * 3));
  }

  private rocks(debris: readonly Debris[], t: number, near: boolean): void {
    for (const d of debris) {
      if (d.near !== near) continue;
      const size = d.size * 2.5 * this.u;
      this.easel.draw(ART.rock + d.look, d.x * this.u, d.y * this.u, { w: size, h: size, angle: d.angle, tint: near ? 0xffffff : mixColor(0x3a3d55, 0xb0b4c8, d.depth * 2) });
      if (d.light && near) this.light(d.x, d.y, 9, 0xff4a46, 0.45 + 0.45 * Math.sin(t * 2 + d.angle));
    }
  }

  private relic(t: number): void {
    const { x, y, tilt } = this.film.relic(t);
    this.light(x, y, 70, 0x1fae90, 0.3);
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * TAU;
      const front = Math.sin(a) * tilt > 0;
      this.easel.draw(TEX.spark, (x + Math.cos(a) * 21) * this.u, (y + Math.sin(a) * 21 * tilt) * this.u, { w: 4.2 * this.u, h: 4.2 * this.u, tint: front ? 0x93aeba : 0x46565f });
      if (i % 11 === 0) this.light(x + Math.cos(a) * 21, y + Math.sin(a) * 21 * tilt, 9, 0x9affd8, 0.9);
    }
    this.light(x, y, 26 + Math.sin(t * 2.2) * 4, 0x57e0b5, 0.9);
    this.light(x, y, 11, 0xffffff, 0.9);
  }

  private sky(slide: number, jx: number, jy: number): void {
    const src = this.scene.textures.get(TEX.battleBg(0)).getSourceImage();
    const h = 310 * this.u;
    const w = Math.max(this.w * this.u * 1.08, (h * src.width) / src.height);
    this.easel.draw(TEX.battleBg(0), -(w - this.w * this.u) * slide + jx * this.u, (jy - 20) * this.u, { w, h: Math.max(h, (w * src.height) / src.width), originX: 0, originY: 0 });
  }

  /** Two sheets of stars sliding at different speeds give the void its depth. */
  private stars(slide: number): void {
    for (const [key, rate] of [[TEX.starsFar, 0.4], [TEX.stars, 0.9]] as const) {
      const tile = 128;
      const from = -((slide * rate) % tile);
      for (let x = from; x < this.w; x += tile) for (let y = 0; y < SCENE_HEIGHT; y += tile) this.easel.draw(key, x * this.u, y * this.u, { w: tile * this.u, h: tile * this.u, originX: 0, originY: 0, alpha: 0.55 });
    }
  }

  private image(key: string, x: number, y: number, w: number, h: number): void {
    this.easel.draw(key, x * this.u, y * this.u, { w: w * this.u, h: h * this.u });
  }

  private light(x: number, y: number, size: number, tint: number, alpha: number): void {
    this.easel.draw(TEX.glow, x * this.u, y * this.u, { w: size * this.u, h: size * this.u, tint, alpha: clamp(alpha, 0, 1), glow: true });
  }

  private puff(x: number, y: number, size: number, angle: number, tint: number, alpha: number, glow: boolean): void {
    this.easel.draw(ART.puff, x * this.u, y * this.u, { w: size * this.u, h: size * this.u, angle, tint, alpha, glow });
  }

  private block(x: number, y: number, w: number, h: number, tint: number, alpha = 1): void {
    this.easel.draw('__WHITE', x * this.u, y * this.u, { w: w * this.u, h: h * this.u, tint, alpha, originX: 0, originY: 0 });
  }

  private veil(tint: number, alpha: number): void {
    this.block(0, 0, this.w + 1, SCENE_HEIGHT, tint, alpha);
  }
}

// ---------------------------------------------------------------- textures

/** Drawn once and kept: they are the same for every showing. */
function paintTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(ART.ship)) return;
  const ship = drawMothership(false, smooth(4));
  gridTexture(scene, ART.ship, ship);
  // The slowest drawing by far, so it is made once and then damaged.
  gridTexture(scene, ART.wreck, blowUnit(ship));
  gridTexture(scene, ART.falcon, drawFalconFront(smooth(5)));
  for (const flap of [0, 1] as const) gridTexture(scene, ART.bug + flap, drawStingerFront(flap, smooth(5)));
  for (let i = 0; i < ROCKS; i++) {
    const rng = new Rng(i + 60);
    const n = 9;
    const g = new SmoothGrid(28, 28, 5, 0.6);
    const points = Array.from({ length: n }, (_, k) => [14 + Math.cos((k / n) * TAU) * rng.range(7, 12.5), 14 + Math.sin((k / n) * TAU) * rng.range(7, 12.5)] as const);
    g.poly(points, ROCK, (u, v) => 0.5 - u * 0.4 - v * 0.45);
    // A few facets, so it reads as a broken piece and not a pebble.
    for (let k = 0; k < 3; k++) {
      const a = points[(k * 3) % n]!;
      const b = points[(k * 3 + 2) % n]!;
      g.poly([a, b, [14 + rng.range(-3, 3), 14 + rng.range(-3, 3)]], ROCK, () => 0.18 + k * 0.22);
    }
    gridTexture(scene, ART.rock + i, g);
  }
  gridTexture(scene, ART.puff, drawPuff(128));
}

/** A ragged billow: layered noise inside a soft, uneven edge. White, so it can be tinted. */
function drawPuff(size: number): SmoothGrid {
  const g = new SmoothGrid(size, size, 1);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 2 - 1;
      const v = (y / size) * 2 - 1;
      const n = noise(x / 22, y / 22) * 0.55 + noise(x / 10 + 9, y / 10) * 0.3 + noise(x / 5, y / 5 + 7) * 0.15;
      const edge = clamp((0.98 - Math.hypot(u, v) - (n - 0.5) * 0.75) / 0.5, 0, 1);
      const i = (y * size + x) * 4;
      const shade = lerp(150, 255, clamp(n * 1.5 - 0.25, 0, 1));
      g.data[i] = g.data[i + 1] = g.data[i + 2] = shade;
      g.data[i + 3] = edge * edge * (3 - 2 * edge) * 255 * clamp(1 - Math.hypot(u, v) ** 6, 0, 1);
    }
  }
  return g;
}

function mixColor(a: number, b: number, k: number): number {
  let out = 0;
  for (const s of [16, 8, 0]) out |= Math.round(lerp((a >> s) & 255, (b >> s) & 255, clamp(k, 0, 1))) << s;
  return out;
}

const blend = (ramp: Ramp, k: number): number => {
  const at = clamp(k, 0, 1) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(at));
  return mixColor(ramp[i]!, ramp[i + 1]!, at - i);
};
