/**
 * A small software canvas for pixel art: hard edges, limited colour ramps and
 * ordered dithering. Engine-free, so the art can be tested and drawn anywhere.
 */
import { clamp } from '../../core/math';

export type Point = readonly [number, number];
/** Colours from dark to light, as 0xRRGGBB. */
export type Ramp = readonly number[];
/** Brightness (0..1) of a pixel. `u` and `v` run from -1 to 1 across the shape's bounds. */
export type Shade = (u: number, v: number, x: number, y: number) => number;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
/** Ordered-dither threshold in (0, 1) for a pixel. */
export const bayer = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;

/** Light from the upper left, the default for everything in the story scenes. */
export const lit: Shade = (u, v) => 0.5 - u * 0.28 - v * 0.3;
/** A rounded form lit from the upper left. */
export const round: Shade = (u, v) => 0.95 - Math.hypot(u + 0.35, v + 0.4) * 0.62;

/** Makes the surface a drawing goes on: pixels by default, or SmoothGrid for the painted look. */
export type MakeGrid = (width: number, height: number) => PixelGrid;
export const pixels: MakeGrid = (w, h) => new PixelGrid(w, h);

export class PixelGrid {
  /** RGBA bytes, row by row. */
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  /** The same pixels as one number each, for fast copies. */
  private readonly words: Uint32Array;

  constructor(readonly width: number, readonly height: number) {
    this.data = new Uint8ClampedArray(width * height * 4);
    this.words = new Uint32Array(this.data.buffer);
  }

  set(x: number, y: number, color: number): void {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return;
    this.words[py * this.width + px] = word(color);
  }

  rect(x: number, y: number, w: number, h: number, color: number): this {
    const x0 = clamp(Math.round(x), 0, this.width);
    const x1 = clamp(Math.round(x + w), x0, this.width);
    const y1 = Math.min(this.height, Math.round(y + h));
    for (let py = Math.max(0, Math.round(y)); py < y1; py++) this.words.fill(word(color), py * this.width + x0, py * this.width + x1);
    return this;
  }

  /** Mixes a colour over an area. */
  tint(x: number, y: number, w: number, h: number, color: number, amount: number): this {
    const rgb = [color >> 16, (color >> 8) & 255, color & 255];
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        const i = (py * this.width + px) * 4;
        for (let c = 0; c < 3; c++) this.data[i + c] = this.data[i + c]! + (rgb[c]! - this.data[i + c]!) * amount;
      }
    }
    return this;
  }

  /** Copies another grid in, skipping its empty pixels. `from` picks a part of it. */
  blit(src: PixelGrid, x: number, y: number, from = { x: 0, y: 0, w: src.width, h: src.height }): this {
    const dx = Math.round(x);
    const dy = Math.round(y);
    for (let sy = Math.max(0, -dy); sy < from.h && dy + sy < this.height; sy++) {
      const row = (from.y + sy) * src.width + from.x;
      const to = (dy + sy) * this.width + dx;
      for (let sx = Math.max(0, -dx); sx < from.w && dx + sx < this.width; sx++) {
        const w = src.words[row + sx]!;
        if (w !== 0) this.words[to + sx] = w;
      }
    }
    return this;
  }

  /**
   * Draws another grid centred on a point, scaled, turned (radians) slanted (rows shift by
   * `slant` per column) or narrowed across its own width (`squash`, for a rolling ship). */
  stamp(src: PixelGrid, cx: number, cy: number, { scale = 1, angle = 0, slant = 0, squash = 1 } = {}): this {
    const cos = Math.cos(angle) / scale;
    const sin = Math.sin(angle) / scale;
    const reach = Math.ceil((Math.hypot(src.width, src.height) / 2) * scale) + 1;
    const ox = Math.round(cx);
    const oy = Math.round(cy);
    for (let y = Math.max(-reach, -oy); y <= reach && oy + y < this.height; y++) {
      for (let x = Math.max(-reach, -ox); x <= reach && ox + x < this.width; x++) {
        const v = y - Math.round(x * slant);
        const sx = Math.floor((x * cos + v * sin) / squash + src.width / 2);
        const sy = Math.floor(v * cos - x * sin + src.height / 2);
        if (sx < 0 || sy < 0 || sx >= src.width || sy >= src.height) continue;
        const w = src.words[sy * src.width + sx]!;
        if (w !== 0) this.words[(oy + y) * this.width + ox + x] = w;
      }
    }
    return this;
  }

  filled(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height && this.data[(y * this.width + x) * 4 + 3]! > 0;
  }

  erase(x: number, y: number): void {
    if (this.filled(x, y)) this.words[y * this.width + x] = 0;
  }

  /** Filled polygon, shaded with a dithered ramp. */
  poly(points: readonly Point[], ramp: Ramp, shade: Shade = lit, dither = 0.7): this {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    return this.region(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => inside(points, x, y), ramp, shade, dither);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, shade: Shade = round, dither = 0.7): this {
    return this.region(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, ramp, shade, dither);
  }

  line(x1: number, y1: number, x2: number, y2: number, color: number): this {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
    for (let i = 0; i <= steps; i++) this.set(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, color);
    return this;
  }

  /** Copies the left half onto the right. `light` dims the copy, so it reads as the shadow side. */
  mirror(light = 1): this {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width >> 1; x++) {
        const from = (y * this.width + x) * 4;
        const to = (y * this.width + this.width - 1 - x) * 4;
        for (let c = 0; c < 3; c++) this.data[to + c] = this.data[from + c]! * light;
        this.data[to + 3] = this.data[from + 3]!;
      }
    }
    return this;
  }

  /** Tears a hole with a glowing rim. */
  hole(cx: number, cy: number, radius: number, glow: Ramp): this {
    const reach = radius + 10;
    for (let y = Math.floor(cy - reach); y <= cy + reach; y++) {
      for (let x = Math.floor(cx - reach); x <= cx + reach; x++) {
        const d = Math.hypot(x - cx, (y - cy) * 1.25) + (bayer(x * 3, y * 5) - 0.5) * 9;
        if (d < radius) this.erase(x, y);
        else if (d < radius + 4 && this.filled(x, y)) this.set(x, y, glow[d < radius + 2 ? 4 : 2]!);
      }
    }
    return this;
  }

  /** One-pixel outline around everything drawn so far. */
  outline(color: number): this {
    const edge: Point[] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!this.filled(x, y) && (this.filled(x - 1, y) || this.filled(x + 1, y) || this.filled(x, y - 1) || this.filled(x, y + 1))) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.set(x, y, color);
    return this;
  }

  protected region(x0: number, y0: number, x1: number, y1: number, hit: (x: number, y: number) => boolean, ramp: Ramp, shade: Shade, dither: number): this {
    const w = Math.max(1, x1 - x0);
    const h = Math.max(1, y1 - y0);
    for (let y = Math.floor(y0); y <= y1; y++) {
      for (let x = Math.floor(x0); x <= x1; x++) {
        if (!hit(x, y)) continue;
        const level = shade(((x - x0) / w) * 2 - 1, ((y - y0) / h) * 2 - 1, x, y) * (ramp.length - 1);
        this.set(x, y, ramp[clamp(Math.floor(level + 0.5 + (bayer(x, y) - 0.5) * dither), 0, ramp.length - 1)]!);
      }
    }
    return this;
  }
}

/** 0xRRGGBB as a little-endian RGBA pixel (every platform the game runs on). */
const word = (color: number): number => (0xff000000 | ((color & 255) << 16) | (color & 0xff00) | (color >> 16)) >>> 0;

export function inside(points: readonly Point[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]!;
    const [xj, yj] = points[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Limits an image to `levels` steps per colour channel with ordered dithering, and hardens its edges. */
export function posterize(data: Uint8ClampedArray, width: number, levels: number, dither = 0.8): void {
  const step = 255 / (levels - 1);
  for (let i = 0; i < data.length; i += 4) {
    const p = i >> 2;
    const d = (bayer(p % width, Math.floor(p / width)) - 0.5) * step * dither;
    for (let c = 0; c < 3; c++) data[i + c] = Math.round((data[i + c]! + d) / step) * step;
    data[i + 3] = data[i + 3]! > 110 ? 255 : 0;
    if (data[i + 3] === 0) data[i] = data[i + 1] = data[i + 2] = 0;
  }
}
