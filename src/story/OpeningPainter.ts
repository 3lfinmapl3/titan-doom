/**
 * The pixel look of the opening cutscene: draws OpeningFilm, frame by frame,
 * into a small PixelGrid.
 *
 * 1. `reveal`: a slow pan over drifting wreckage to the alien mothership, the
 *    blast, and the Falcon thrown out of it.
 * 2. `chase`: the Falcon from the front with two Stingers behind it, until an
 *    explosion fills the picture (which hides the cut to the real battle view).
 *
 * Engine-free and driven by time alone: the same `t` always gives the same
 * picture.
 */
import { clamp, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { BARS, BOOM_AT, CHASE_BLAST_AT, CHASE_SECONDS, FAILING, OpeningFilm, SCENE_HEIGHT, storyTime, type Debris } from './OpeningFilm';
import { MOTHERSHIP, drawMothership } from './pixel/mothership';
import { PixelGrid, bayer, type Ramp } from './pixel/PixelGrid';
import { drawFalconFront, drawStingerFront } from './pixel/ships';

/** The game's own art, reduced to scene pixels. */
export interface SourceArt {
  sky: PixelGrid;
  /** The Falcon from above, nose up. */
  falcon: PixelGrid;
}

const FIRE: Ramp = [0xfffbe0, 0xffe27a, 0xffab35, 0xf0562a, 0xa3202c, 0x4a1530, 0x1c0f22];
const SMOKE: Ramp = [0x6a5560, 0x4a3b48, 0x352c3a, 0x241f2d, 0x181624];
const THRUST: Ramp = [0xffffff, 0xd6fbff, 0x7fe9ff, 0x38b8e8, 0x1f6fb0, 0x1b3a70, 0x101c3a];
const ROCK: Ramp = [0x0b0c15, 0x1a1b29, 0x2b2c3f, 0x565a72];
const FAR_ROCK: Ramp = [0x10111c, 0x1a1b2b, 0x24253a, 0x363953];
const WHITE = 0xfffbe0;

export class OpeningPainter {
  readonly frame: PixelGrid;
  private readonly w: number;
  private readonly film: OpeningFilm;
  private readonly falconFront = drawFalconFront();
  private readonly stingers = [drawStingerFront(0), drawStingerFront(1)] as const;
  private readonly whole = drawMothership(false);
  private readonly wreck = drawMothership(true);

  constructor(private readonly art: SourceArt, width: number) {
    this.w = width;
    this.film = new OpeningFilm(width);
    this.frame = new PixelGrid(width, SCENE_HEIGHT);
  }

  reveal(t: number): PixelGrid {
    const { frame: f, film } = this;
    const after = t - BOOM_AT;
    const [jx, jy] = film.shake(t);
    const debris = film.debris(t);

    f.blit(this.art.sky, jx - this.skyRoom() * (0.12 + 0.55 * film.pan(t)), jy - 20);
    this.drawDebris(debris, t, false);
    this.drawRelic(t);

    const [mx, my] = film.mothership(t);
    f.blit(after > 0.06 ? this.wreck : this.whole, mx, my);
    // The reactor breathes.
    f.rect(mx + MOTHERSHIP.core.x - 3, my + MOTHERSHIP.core.y - 2, 6, 4, Math.sin(t * 1.7) > 0 ? 0xfff2d8 : 0xffb08a);
    const [ux, uy] = film.unit(t);
    if (after > 0) this.escape(after, ux, uy);
    else if (after > -FAILING) this.failing(after + FAILING, ux, uy);
    this.drawDebris(debris, t, true);

    if (after > 0 && after < 0.07) f.rect(0, 0, this.w, SCENE_HEIGHT, WHITE);
    f.rect(0, 0, this.w, BARS, 0).rect(0, SCENE_HEIGHT - BARS, this.w, BARS, 0);
    this.fade(t / 2.6);
    return f;
  }

  chase(t: number): PixelGrid {
    const { frame: f, film } = this;
    f.blit(this.art.sky, -this.skyRoom() * 0.8 - Math.sin(t * 0.7) * 10, -22);
    const [cx, cy] = film.vanishing();
    // The mothership burning, far behind.
    f.stamp(this.wreck, cx, cy, { scale: 0.3 });
    this.blast(cx + 24, cy, 24, 0.34 + Math.sin(t * 5) * 0.015, FIRE);
    this.streaks(t, cx, cy);

    const flap = Math.floor(t * 16) % 2;
    const close = clamp(t / CHASE_SECONDS, 0, 1);
    for (const i of [0, 1] as const) {
      const [bx, by] = film.bug(i, t);
      f.stamp(this.stingers[flap]!, bx, by, { scale: 0.75 + close * 0.45 });
    }
    // Bolts still behind the ship, the ship, then the ones already past it.
    const ship = film.runner(t);
    const shots = film.shots(t);
    const bolt = ({ head, tail, size }: (typeof shots)[number]): void => {
      const s = Math.min(26, size);
      for (let k = 0; k <= 1; k += 0.12) f.rect(tail[0] + (head[0] - tail[0]) * k - (s * k) / 2, tail[1] + (head[1] - tail[1]) * k - (s * k) / 2, Math.max(1, s * k), Math.max(1, s * k), k < 0.5 ? 0xa80f1f : 0xf0283a);
      f.rect(head[0] - s / 4, head[1] - s / 4, Math.max(1, s / 2), Math.max(1, s / 2), 0xffe3d0);
    };
    shots.filter((s) => s.size < 3.6).forEach(bolt);
    this.blast(ship.x, ship.y - 6, 24, 0.12, THRUST);
    f.stamp(this.falconFront, ship.x, ship.y, { slant: ship.bank, scale: 1 + close * 0.25 });
    shots.filter((s) => s.size >= 3.6).forEach(bolt);

    // A shot finds something: the blast swallows the picture.
    const end = (t - CHASE_BLAST_AT) / (CHASE_SECONDS - CHASE_BLAST_AT);
    if (end > 0) {
      this.blast(cx + 30, 130, 120 + end * 260, 0.08 + end * 0.12, FIRE);
      if (end > 0.6) f.rect(0, 0, this.w, SCENE_HEIGHT, WHITE);
    } else if (t < 0.1) f.rect(0, 0, this.w, SCENE_HEIGHT, WHITE);
    return f;
  }

  /** How far the sky picture can slide. */
  private skyRoom(): number {
    return Math.max(0, this.art.sky.width - this.w - 12);
  }

  /** Small bursts running along the unit before it goes. */
  private failing(t: number, ux: number, uy: number): void {
    for (let i = 0; i < 6; i++) {
      const at = 0.15 + i * 0.25;
      const r = new Rng(i + 40);
      this.blast(ux + r.range(-20, 22), uy + r.range(-10, 11), 7 + i * 1.6, (t - at) / 0.4, FIRE);
    }
  }

  /** The unit blows out and the Falcon is thrown clear, tumbling until the pilot catches it. */
  private escape(after: number, ux: number, uy: number): void {
    const f = this.frame;
    const s = storyTime(after);
    this.blast(ux + 4, uy, 80, s / 1.9, FIRE);
    this.blast(ux + 34, uy - 16, 38, (s - 0.1) / 1.3, FIRE);
    this.blast(ux - 20, uy + 22, 32, (s - 0.16) / 1.3, FIRE);
    const r = new Rng(5);
    for (let i = 0; i < 70; i++) {
      const a = r.range(0, TAU);
      const v = (r.range(60, 260) * (1 - Math.exp(-s * 1.4))) / 1.4;
      const size = i % 5 ? 1 : 3;
      f.rect(ux + Math.cos(a) * v, uy + Math.sin(a) * v * 0.8, size, Math.min(2, size), FIRE[Math.min(6, Math.floor(s * 3 + r.next() * 2))]!);
    }
    const pose = this.film.falcon(after);
    if (!pose) return;
    for (const p of this.film.trail(after)) this.blast(p.x, p.y, p.radius * 1.4, 0.18 + p.age * 0.8, p.burning ? FIRE : SMOKE);
    const cos = Math.cos(pose.heading);
    const sin = Math.sin(pose.heading);
    // Flame from the nozzle, longer with more thrust.
    for (let i = 0; i < 16; i++) {
      const back = (24 + i * 3.2 * pose.thrust) * pose.scale;
      if (pose.thrust > 0.05) this.blast(pose.x - cos * back, pose.y - sin * back, (9 - i * 0.45) * pose.scale * (0.5 + pose.thrust * 0.5), 0.12 + i * 0.042, THRUST);
    }
    f.stamp(this.art.falcon, pose.x, pose.y, { scale: pose.scale, angle: pose.heading + Math.PI / 2, squash: pose.roll });
  }

  private drawDebris(debris: readonly Debris[], t: number, near: boolean): void {
    for (const d of debris) {
      if (d.near !== near) continue;
      this.frame.poly(d.shape, near ? ROCK : FAR_ROCK, (u, v) => 0.55 - u * 0.45 - v * 0.5);
      if (d.light && near) this.frame.rect(d.x, d.y, 2, 1, Math.sin(t * 2 + d.angle) > 0 ? 0xff4a46 : 0x7d0a1a);
    }
  }

  /** Something that is not wreckage and not a ship: a ring turning around a pale light. Never explained here. */
  private drawRelic(t: number): void {
    const { x, y, tilt } = this.film.relic(t);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU;
      const front = Math.sin(a) * tilt > 0;
      this.frame.rect(x + Math.cos(a) * 21, y + Math.sin(a) * 21 * tilt, 2, 2, i % 9 === 0 ? 0x9affd8 : front ? 0x5a6f7a : 0x2b3844);
    }
    this.frame.ellipse(x, y, 5, 5, [0x0c3a34, 0x1f7f6c, 0x57e0b5, 0xeafff6], (u, v) => 1 - Math.hypot(u, v) * (0.75 + Math.sin(t * 2.2) * 0.15));
  }

  private streaks(t: number, cx: number, cy: number): void {
    const r = new Rng(3);
    for (let i = 0; i < 80; i++) {
      const a = r.range(0, TAU);
      const p = (r.next() + t * r.range(0.5, 1.1)) % 1;
      const d = 30 + p * p * 340;
      const color = p > 0.6 ? 0x9fd8e8 : p > 0.3 ? 0x4d6f8e : 0x2a3550;
      const len = 1 + p * 14;
      this.frame.line(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.75, cx + Math.cos(a) * (d + len), cy + Math.sin(a) * (d + len) * 0.75, color);
    }
  }

  /** A dithered ball of fire. `age` runs 0..1: it swells, darkens and opens in the middle. */
  private blast(cx: number, cy: number, radius: number, age: number, colors: Ramp): void {
    if (age <= 0 || age >= 1) return;
    const r = radius * (1 - (1 - age) ** 3);
    const reach = r * 1.05;
    const hole = age * 1.5 - 0.75;
    for (let py = Math.max(0, Math.floor(cy - reach)); py <= Math.min(SCENE_HEIGHT - 1, cy + reach); py++) {
      for (let px = Math.max(0, Math.floor(cx - reach)); px <= Math.min(this.w - 1, cx + reach); px++) {
        const x = px - cx;
        const y = py - cy;
        const len = Math.hypot(x, y);
        if (len > reach) continue;
        const a = Math.atan2(y, x);
        const lump = 0.86 + Math.sin(a * 3 + radius) * 0.07 + Math.sin(a * 7 + radius * 2.3 + age * 3) * 0.05 + Math.sin(a * 13 - radius) * 0.04;
        // Billows: brighter and darker lobes inside the ball.
        const billow = radius > 20 ? Math.sin(x * 0.21 + radius) * Math.sin(y * 0.24 - age * 5) * 0.13 : 0;
        const d = len / (r * lump) + (len / r) * billow;
        const grain = bayer(px, py) - 0.5;
        if (d > 1 || (hole > 0 && d < hole + grain * 0.3)) continue;
        const i = Math.floor((d * 0.6 + age * 0.75) * colors.length + grain * 1.6);
        if (i < colors.length) this.frame.set(px, py, colors[Math.max(0, i)]!);
      }
    }
  }

  /** Dithered fade from black; 1 = fully visible. */
  private fade(visible: number): void {
    if (visible >= 1) return;
    for (let y = 0; y < SCENE_HEIGHT; y++) for (let x = 0; x < this.w; x++) if (bayer(x, y) >= visible) this.frame.set(x, y, 0);
  }
}
