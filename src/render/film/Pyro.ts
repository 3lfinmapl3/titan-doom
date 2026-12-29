/** Fire, smoke and sparks in space, for the story films. Everything is worked out from its age, so any moment can be drawn. */
import type Phaser from 'phaser';
import { clamp, lerp, TAU } from '../../core/math';
import { hills } from '../../core/noise';
import { Rng } from '../../core/rng';
import type { V3 } from '../../story/film/Lens';
import { TEX } from '../textures';
import type { FilmStage } from './FilmStage';

const PUFF = 'film-puff';
type Ramp = readonly number[];
const FIRE: Ramp = [0xfffbe0, 0xffe27a, 0xffab35, 0xf0562a, 0xa3202c, 0x4a2030, 0x241c28, 0x15131c];
const SMOKE: Ramp = [0x8a7d88, 0x4b4552, 0x26242e];

export function mixColor(a: number, b: number, k: number): number {
  let out = 0;
  for (const s of [16, 8, 0]) out |= Math.round(lerp((a >> s) & 255, (b >> s) & 255, clamp(k, 0, 1))) << s;
  return out;
}

const blend = (ramp: Ramp, k: number): number => {
  const at = clamp(k, 0, 1) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(at));
  return mixColor(ramp[i]!, ramp[i + 1]!, at - i);
};

export class Pyro {
  constructor(scene: Phaser.Scene, private readonly stage: FilmStage) {
    if (!scene.textures.exists(PUFF)) paintPuff(scene);
  }

  /** A ball of burning gas that swells, cools to smoke and thins out. `age` 0..1; `rise` is how far it climbs. */
  blast(p: V3, radius: number, age: number, seed: number, rise = 0, thick = false): void {
    if (age <= 0 || age >= 1) return;
    const grow = 1 - (1 - age) ** 3;
    const n = radius > 90 ? 38 : radius > 30 ? 20 : 9;
    // Many flames over each other would burn out to plain white.
    const density = thick ? 0.17 : radius > 90 ? 0.36 : 0.6;
    for (let i = 0; i < n; i++) {
      const r = new Rng(seed * 100 + i);
      const out = Math.cbrt(r.next());
      const a = r.range(0, TAU);
      const up = r.range(-1, 1);
      const flat = Math.sqrt(1 - up * up) * out * radius * grow * 0.85;
      const size = radius * r.range(0.6, 1.15) * (0.45 + grow * 0.8);
      const heat = clamp(age * 1.2 + out * 0.3 - 0.1, 0, 1);
      const at = { x: p.x + Math.cos(a) * flat, y: p.y + Math.sin(a) * flat, z: p.z + up * out * radius * grow * 0.7 + rise * grow * (0.35 + out * 0.65) };
      this.puff(at, size, r.range(0, TAU) + age * r.range(-0.8, 0.8), blend(FIRE, heat), Math.min(1, (1 - age) * 1.8) * (heat < 0.5 ? density : 0.5), heat < 0.5, false, thick ? 0.5 : 3);
    }
    this.light({ ...p, z: p.z + rise * 0.3 * grow }, radius * 3.4 * grow, 0xff9a40, (1 - age) ** 2 * 0.7);
    this.light(p, radius * 1.5 * grow, 0xfff2c8, Math.max(0, 1 - age * 3));
  }

  /** Glowing splinters thrown out of a point; `s` seconds after. */
  sparks(p: V3, s: number, count: number, speed: number, seed: number, up = 0.6): void {
    const r = new Rng(seed);
    for (let i = 0; i < count; i++) {
      const a = r.range(0, TAU);
      const lift = r.range(-0.1, 1) * up;
      const v = speed * r.range(0.25, 1);
      const life = r.range(0.6, 2.2);
      const k = s / life;
      if (k >= 1) continue;
      const at = (t: number): V3 => {
        const d = (v * (1 - Math.exp(-t * 1.2))) / 1.2;
        return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, z: p.z + d * lift };
      };
      this.stage.streak(TEX.streak, at(Math.max(0, s - 0.05)), at(s), i % 6 ? 2.2 : 4.5, { tint: blend(FIRE, k * 0.6), alpha: 1 - k * k, glow: true });
    }
  }

  /** `below`: under whatever is at the same place. `veil`: how far ahead of the lens it thins out, in sizes. */
  puff(p: V3, size: number, angle: number, tint: number, alpha: number, glow: boolean, below = false, veil = 3): void {
    this.stage.billboard(PUFF, p, size, size, { angle, tint, alpha, glow, fade: size * veil, lift: below ? -60 : 0 });
  }

  /** What a burning ship leaves behind it. */
  trail(p: V3, size: number, age: number, burning: boolean, seed: number): void {
    if (burning) this.puff(p, size, seed * 1.7, blend(FIRE, age * 0.75), (1 - age) * 0.8, age < 0.45);
    else this.puff(p, size, seed * 1.7 + age, blend(SMOKE, age), (1 - age) * 0.42, false);
  }

  light(p: V3, size: number, tint: number, alpha: number): void {
    this.stage.billboard(TEX.glow, p, size, size, { tint, alpha: clamp(alpha, 0, 1), glow: true, lift: 5 });
  }
}

/** A ragged billow: layered noise inside a soft, uneven edge. White, so it can be tinted. */
function paintPuff(scene: Phaser.Scene): void {
  const size = 128;
  const tex = scene.textures.createCanvas(PUFF, size, size);
  if (!tex) return;
  const img = tex.context.createImageData(size, size);
  const noise = hills(77);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 2 - 1;
      const v = (y / size) * 2 - 1;
      const n = noise(x / 22, y / 22) * 0.55 + noise(x / 10 + 9, y / 10) * 0.3 + noise(x / 5, y / 5 + 7) * 0.15;
      const edge = clamp((0.98 - Math.hypot(u, v) - (n - 0.5) * 0.75) / 0.5, 0, 1);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = lerp(150, 255, clamp(n * 1.5 - 0.25, 0, 1));
      img.data[i + 3] = edge * edge * (3 - 2 * edge) * 255 * clamp(1 - Math.hypot(u, v) ** 6, 0, 1);
    }
  }
  tex.context.putImageData(img, 0, 0);
  tex.refresh();
}
