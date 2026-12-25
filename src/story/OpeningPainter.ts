/**
 * Paints the opening cutscene, frame by frame, into a small PixelGrid:
 *
 * 1. `reveal`: a slow pan over drifting wreckage to the alien mothership, the
 *    blast, and the Falcon tumbling out of it in slow motion.
 * 2. `chase`: the Falcon from the front with two Stingers behind it, until an
 *    explosion fills the picture (which hides the cut to the real battle view).
 *
 * Engine-free and driven by time alone: the same `t` always gives the same
 * picture, so scenes can be replayed, skipped into, or varied later.
 */
import { clamp, lerp, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { MOTHERSHIP, drawMothership } from './pixel/mothership';
import { PixelGrid, bayer, type Point, type Ramp } from './pixel/PixelGrid';
import { drawFalconFront, drawStingerFront } from './pixel/ships';

export const SCENE_HEIGHT = 270;
/** Seconds: when the mothership's unit blows, and how long each shot lasts. */
export const BOOM_AT = 11;
export const REVEAL_SECONDS = 15.6;
export const CHASE_SECONDS = 6.5;
/** The last explosion of the chase starts here. */
export const CHASE_BLAST_AT = 5.7;
const PAN_SECONDS = 9.5;
const BARS = 20;

/** The game's own art, reduced to scene pixels. */
export interface SourceArt {
  sky: PixelGrid;
  /** The Falcon from above, nose up. */
  falcon: PixelGrid;
}

const FIRE: Ramp = [0xfffbe0, 0xffe27a, 0xffab35, 0xf0562a, 0xa3202c, 0x4a1530, 0x1c0f22];
const THRUST: Ramp = [0xffffff, 0xd6fbff, 0x7fe9ff, 0x38b8e8, 0x1f6fb0, 0x1b3a70, 0x101c3a];
const ROCK: Ramp = [0x0b0c15, 0x1a1b29, 0x2b2c3f, 0x565a72];
const FAR_ROCK: Ramp = [0x10111c, 0x1a1b2b, 0x24253a, 0x363953];
const WHITE = 0xfffbe0;

interface Debris {
  x: number;
  y: number;
  depth: number;
  spin: number;
  phase: number;
  light: boolean;
  shape: readonly (readonly [number, number])[];
}

export class OpeningPainter {
  readonly frame: PixelGrid;
  private readonly w: number;
  private readonly falconFront = drawFalconFront();
  private readonly stingers = [drawStingerFront(0), drawStingerFront(1)] as const;
  private readonly whole = drawMothership(false);
  private readonly wreck = drawMothership(true);
  private readonly debris: Debris[];

  constructor(private readonly art: SourceArt, width: number) {
    this.w = width;
    this.frame = new PixelGrid(width, SCENE_HEIGHT);
    const rng = new Rng(21);
    this.debris = Array.from({ length: 58 }, () => {
      const depth = rng.next() ** 1.6;
      const size = lerp(1.6, 13, depth);
      const n = rng.int(5, 8);
      return {
        x: rng.range(0, width + 160), depth,
        // Near pieces keep to the top and bottom, clear of the mothership's face.
        y: depth > 0.45 ? (rng.chance(0.5) ? rng.range(26, 62) : rng.range(200, 250)) : rng.range(24, 246),
        spin: rng.range(-0.35, 0.35), phase: rng.range(0, 6), light: rng.chance(0.3),
        shape: Array.from({ length: n }, (_, i) => [(i / n) * TAU, size * rng.range(0.45, 1.15)] as const),
      };
    });
  }

  reveal(t: number): PixelGrid {
    const f = this.frame;
    const k = clamp(t / PAN_SECONDS, 0, 1);
    const ease = k * k * (3 - 2 * k);
    const after = t - BOOM_AT;
    const shake = after > 0 && after < 1.3 ? (1.3 - after) * 5 : 0;
    const jx = Math.round(Math.sin(t * 71) * shake);
    const jy = Math.round(Math.cos(t * 57) * shake);
    const pan = ease * 260;

    f.blit(this.art.sky, jx - this.skyRoom() * (0.12 + 0.55 * ease), jy - 20);
    this.drawDebris(t, pan, false);
    this.drawRelic(t, pan);

    const rest = this.w / 2 - MOTHERSHIP.width / 2 - 26;
    const mx = Math.round(lerp(this.w + 60, rest, ease)) + jx;
    const my = Math.round(26 + Math.sin(t * 0.5) * 2) + jy;
    f.blit(after > 0.12 ? this.wreck : this.whole, mx, my);
    // The reactor breathes.
    f.rect(mx + MOTHERSHIP.core.x - 3, my + MOTHERSHIP.core.y - 2, 6, 4, Math.sin(t * 1.7) > 0 ? 0xfff2d8 : 0xffb08a);
    const ux = mx + MOTHERSHIP.unit.x;
    const uy = my + MOTHERSHIP.unit.y;
    if (after > 0) this.escape(after, ux, uy);
    this.drawDebris(t, pan, true);

    if (after > 0 && after < 0.12) f.rect(0, 0, this.w, SCENE_HEIGHT, WHITE);
    f.rect(0, 0, this.w, BARS, 0).rect(0, SCENE_HEIGHT - BARS, this.w, BARS, 0);
    this.fade(t / 2.6);
    return f;
  }

  chase(t: number): PixelGrid {
    const f = this.frame;
    f.blit(this.art.sky, -this.skyRoom() * 0.8 - Math.sin(t * 0.7) * 10, -22);
    const cx = this.w / 2;
    const cy = 118;
    // The mothership burning, far behind.
    this.blast(cx, cy - 4, 40, 0.34 + Math.sin(t * 5) * 0.015, FIRE);
    this.streaks(t, cx, cy);

    const flap = Math.floor(t * 16) % 2;
    const close = clamp(t / CHASE_SECONDS, 0, 1);
    const bugs = [
      { x: cx - 98 + Math.sin(t * 1.9) * 14, y: 78 + Math.sin(t * 2.7) * 8 },
      { x: cx + 104 + Math.sin(t * 1.6 + 2) * 16, y: 70 + Math.cos(t * 2.3) * 9 },
    ];
    for (const b of bugs) f.stamp(this.stingers[flap]!, b.x, b.y, { scale: 0.75 + close * 0.45 });

    const fx = cx + Math.sin(t * 1.3) * 26;
    const fy = 172 + Math.sin(t * 2.1) * 7;
    // Shots passing the ship towards the camera.
    bugs.forEach((b, i) => {
      const p = (t * 1.5 + i * 0.5) % 1;
      const s = 1 + p * 7;
      const x = lerp(b.x, i ? this.w - 10 : 10, p * p);
      const y = lerp(b.y + 4, 262, p * p);
      f.rect(x - s / 2, y - s / 2, s, s, 0xf0283a).rect(x - s / 4, y - s / 4, s / 2, s / 2, 0xffe3d0);
    });
    this.blast(fx, fy - 6, 24, 0.12, THRUST);
    f.stamp(this.falconFront, fx, fy, { slant: Math.cos(t * 1.3) * 0.16, scale: 1 + close * 0.25 });

    // A shot finds something: the blast swallows the picture.
    const end = (t - CHASE_BLAST_AT) / (CHASE_SECONDS - CHASE_BLAST_AT);
    if (end > 0) {
      this.blast(cx + 30, 130, 120 + end * 260, 0.08 + end * 0.12, FIRE);
      if (end > 0.6) f.rect(0, 0, this.w, SCENE_HEIGHT, WHITE);
    } else if (t < 0.14) f.rect(0, 0, this.w, SCENE_HEIGHT, WHITE);
    return f;
  }

  /** How far the sky picture can slide. */
  private skyRoom(): number {
    return Math.max(0, this.art.sky.width - this.w - 12);
  }

  /** The unit blows out: real time for the blast, then slow motion for the Falcon. */
  private escape(after: number, ux: number, uy: number): void {
    const f = this.frame;
    const slow = after < 0.4 ? after : 0.4 + (after - 0.4) * 0.26;
    this.blast(ux + 4, uy, 80, slow / 1.9, FIRE);
    this.blast(ux + 34, uy - 16, 38, (slow - 0.12) / 1.3, FIRE);
    this.blast(ux - 20, uy + 22, 32, (slow - 0.2) / 1.3, FIRE);
    const r = new Rng(5);
    for (let i = 0; i < 70; i++) {
      const a = r.range(0, TAU);
      const v = r.range(40, 200) * slow;
      const size = i % 5 ? 1 : 3;
      f.rect(ux + Math.cos(a) * v, uy + Math.sin(a) * v * 0.8, size, Math.min(2, size), FIRE[Math.min(6, Math.floor(slow * 4 + r.next() * 2))]!);
    }
    const p = clamp((after - 0.3) / 4.1, 0, 1);
    if (p <= 0) return;
    const fx = ux + p * 92;
    const fy = uy + p * 66;
    // Sliding: the nose swings about before it settles.
    const turn = 2.3 + Math.sin(after * 3.1) * 0.55 * (1 - p);
    for (let i = 0; i < 10; i++) this.blast(fx - 8 - i * 6 * p, fy - 6 - i * 5 * p, 9 - i * 0.6, 0.15 + i * 0.07, THRUST);
    f.stamp(this.art.falcon, fx, fy, { scale: 0.36 + p * 0.78, angle: turn });
  }

  private drawDebris(t: number, pan: number, near: boolean): void {
    const span = this.w + 160;
    for (const d of this.debris) {
      if (d.depth > 0.45 !== near) continue;
      const x = ((((d.x - pan * lerp(0.4, 2.2, d.depth) + t * 2 * d.depth) % span) + span) % span) - 80;
      const a = d.phase + t * d.spin;
      const points = d.shape.map(([pa, r]): Point => [x + Math.cos(pa + a) * r, d.y + Math.sin(pa + a) * r]);
      this.frame.poly(points, near ? ROCK : FAR_ROCK, (u, v) => 0.55 - u * 0.45 - v * 0.5);
      if (d.light && near) this.frame.rect(x, d.y, 2, 1, Math.sin(t * 2 + d.phase) > 0 ? 0xff4a46 : 0x7d0a1a);
    }
  }

  /** Something that is not wreckage and not a ship: a ring turning around a pale light. Never explained here. */
  private drawRelic(t: number, pan: number): void {
    const x = this.w * 0.62 - pan * 1.1;
    const y = 96 + Math.sin(t * 0.6) * 3;
    const tilt = Math.cos(t * 0.45);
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
