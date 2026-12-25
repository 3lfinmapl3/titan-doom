/**
 * The painted look: the same drawing calls as PixelGrid, rendered `k` times
 * larger with blended colours, soft edges and a worn-metal grain. Drawings keep
 * their own coordinates, so one drawing serves both looks.
 */
import { clamp, lerp } from '../../core/math';
import { Rng } from '../../core/rng';
import { PixelGrid, type MakeGrid, type Ramp, type Shade } from './PixelGrid';

export class SmoothGrid extends PixelGrid {
  constructor(width: number, height: number, private readonly k: number, private readonly grain = 0.16) {
    super(width * k, height * k);
  }

  override set(x: number, y: number, color: number): void {
    this.dot((Math.round(x) + 0.5) * this.k, (Math.round(y) + 0.5) * this.k, this.k * 0.62, color);
  }

  override filled(x: number, y: number): boolean {
    return super.filled(Math.floor((x + 0.5) * this.k), Math.floor((y + 0.5) * this.k));
  }

  override erase(x: number, y: number): void {
    for (let j = 0; j < this.k; j++) for (let i = 0; i < this.k; i++) this.data[((y * this.k + j) * this.width + x * this.k + i) * 4 + 3] = 0;
  }

  override line(x1: number, y1: number, x2: number, y2: number, color: number): this {
    const k = this.k;
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 3));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.dot((lerp(x1, x2, t) + 0.5) * k, (lerp(y1, y2, t) + 0.5) * k, k * 0.42, color);
    }
    return this;
  }

  override rect(x: number, y: number, w: number, h: number, color: number): this {
    super.rect(x * this.k, y * this.k, w * this.k, h * this.k, color);
    return this;
  }

  override hole(cx: number, cy: number, radius: number, glow: Ramp): this {
    const { k } = this;
    const reach = (radius + 9) * k;
    for (let py = Math.max(0, Math.floor(cy * k - reach)); py <= Math.min(this.height - 1, cy * k + reach); py++) {
      for (let px = Math.max(0, Math.floor(cx * k - reach)); px <= Math.min(this.width - 1, cx * k + reach); px++) {
        const x = px / k;
        const y = py / k;
        const d = Math.hypot(x - cx, (y - cy) * 1.25) + (noise(x * 0.45, y * 0.45) - 0.5) * 9 + (noise(x * 1.7, y * 1.7) - 0.5) * 4;
        const i = py * this.width + px;
        if (d < radius) this.data[i * 4 + 3] = 0;
        // White-hot at the tear, then red, then scorched metal.
        else if (d < radius + 7 && this.data[i * 4 + 3]! > 0) {
          const heat = 1 - (d - radius) / 7;
          this.mix(i, heat > 0.35 ? blend(glow, heat) : 0x07060b, heat > 0.35 ? 1 : 0.35 + heat);
        }
      }
    }
    return this;
  }

  /** A thin dark contour instead of a whole pixel. */
  override outline(color: number): this {
    const r = Math.max(1, Math.round(this.k * 0.3));
    const solid = new Uint8Array(this.width * this.height);
    for (let i = 0; i < solid.length; i++) solid[i] = this.data[i * 4 + 3]! > 0 ? 1 : 0;
    const { width: w, height: h } = this;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (solid[i]) continue;
        if ((x >= r && solid[i - r]) || (x + r < w && solid[i + r]) || (y >= r && solid[i - r * w]) || (y + r < h && solid[i + r * w])) this.mix(i, color, 0.8);
      }
    }
    return this;
  }

  protected override region(x0: number, y0: number, x1: number, y1: number, hit: (x: number, y: number) => boolean, ramp: Ramp, shade: Shade): this {
    const { k, data, width } = this;
    const w = Math.max(1, x1 - x0);
    const h = Math.max(1, y1 - y0);
    const top = Math.max(0, Math.floor(y0 * k));
    const left = Math.max(0, Math.floor(x0 * k));
    const right = Math.min(width - 1, Math.floor((x1 + 1) * k));
    // Is each pixel's corner inside? Only pixels whose corners disagree lie on an edge and need a closer look.
    const cols = right - left + 2;
    let above = new Uint8Array(cols);
    let below = new Uint8Array(cols);
    const scan = (row: Uint8Array, y: number): void => {
      for (let i = 0; i < cols; i++) row[i] = hit((left + i) / k, y) ? 1 : 0;
    };
    scan(below, top / k);
    const last = ramp.length - 1;
    const wear = worn();
    for (let py = top; py <= Math.min(this.height - 1, (y1 + 1) * k); py++) {
      [above, below] = [below, above];
      scan(below, (py + 1) / k);
      const y = py / k;
      const v = ((y - y0) / h) * 2 - 1;
      for (let px = left; px <= right; px++) {
        const c = px - left;
        const corners = above[c]! + above[c + 1]! + below[c]! + below[c + 1]!;
        if (corners === 0) continue;
        const x = px / k;
        let cover = 1;
        if (corners < 4) {
          let n = 0;
          for (const [ox, oy] of SAMPLES) if (hit(x + ox / k, y + oy / k)) n++;
          if (n === 0) continue;
          cover = n / SAMPLES.length;
        }
        const level = shade(((x - x0) / w) * 2 - 1, v, Math.floor(x), Math.floor(y)) + wear[((py & 511) << 9) | (px & 511)]! * this.grain;
        if (cover < 1) {
          this.mix(py * width + px, blend(ramp, level), cover);
          continue;
        }
        const at = clamp(level, 0, 1) * last;
        const i = Math.max(0, Math.min(last - 1, Math.floor(at)));
        const a = ramp[i]!;
        const b = ramp[Math.min(last, i + 1)]!;
        const t = at - i;
        const p = (py * width + px) * 4;
        data[p] = lerp(a >> 16, b >> 16, t);
        data[p + 1] = lerp((a >> 8) & 255, (b >> 8) & 255, t);
        data[p + 2] = lerp(a & 255, b & 255, t);
        data[p + 3] = 255;
      }
    }
    return this;
  }

  private dot(cx: number, cy: number, r: number, color: number): void {
    for (let y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(this.height - 1, cy + r + 1); y++) {
      for (let x = Math.max(0, Math.floor(cx - r - 1)); x <= Math.min(this.width - 1, cx + r + 1); x++) {
        const cover = clamp(r + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy), 0, 1);
        if (cover > 0) this.mix(y * this.width + x, color, cover);
      }
    }
  }

  private mix(i: number, color: number, amount: number): void {
    const d = this.data;
    const p = i * 4;
    const under = d[p + 3]! / 255;
    const out = amount + under * (1 - amount);
    for (let c = 0; c < 3; c++) {
      const v = (color >> (16 - c * 8)) & 255;
      d[p + c] = (v * amount + d[p + c]! * under * (1 - amount)) / out;
    }
    d[p + 3] = out * 255;
  }
}

export const smooth = (k: number, grain?: number): MakeGrid => (w, h) => new SmoothGrid(w, h, k, grain);

const SAMPLES = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const;

function blend(ramp: Ramp, level: number): number {
  const at = clamp(level, 0, 1) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(at));
  if (ramp.length === 1) return ramp[0]!;
  const t = at - i;
  let out = 0;
  for (const s of [16, 8, 0]) out |= Math.round(lerp((ramp[i]! >> s) & 255, (ramp[i + 1]! >> s) & 255, t)) << s;
  return out;
}

/** Random lattice, repeating every 256 steps. */
const LATTICE = (() => {
  const rng = new Rng(97);
  return Float32Array.from({ length: 65536 }, () => rng.next());
})();
const hash = (x: number, y: number): number => LATTICE[((y & 255) << 8) | (x & 255)]!;

/** Smooth value noise, 0..1. */
export function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
  const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}

/** Worn metal, 512 x 512 and repeating, so drawing only has to look it up. Around 0. */
let wornTile: Float32Array | null = null;
function worn(): Float32Array {
  if (wornTile) return wornTile;
  const out = (wornTile = new Float32Array(512 * 512));
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) out[(y << 9) | x] = noise(x / 4.4, y / 4.4) + noise(x / 1.5 + 40, y / 1.5) * 0.6 + noise(x / 8, y / 0.8) * 0.5 - 1.05;
  }
  return out;
}
