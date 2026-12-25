/**
 * A ship as a solid thing in space. The game's ships are painted from above;
 * a few copies stacked along the ship's own height, dark at the bottom, give
 * the painting a hull that can roll, tumble and be seen from behind.
 */
import { along, axes, type Attitude, type V3 } from '../../story/film/Lens';
import { TEX } from '../textures';
import type { FilmStage } from './FilmStage';
import { mixColor } from './Pyro';

export interface ShipLook {
  /** Length in units, and how tall the hull is as a share of it. */
  size: number;
  height?: number;
  layers?: number;
  tint?: number;
  alpha?: number;
}

const SHADE = 0x1a1d28;

export function filmShip(stage: FilmStage, key: string, p: V3, turn: Attitude, look: ShipLook): void {
  const { size, height = 0.13, layers = 6, tint = 0xffffff, alpha = 1 } = look;
  const { nose, right, top } = axes(turn);
  const down = { x: -nose.x, y: -nose.y, z: -nose.z };
  for (let i = 0; i < layers; i++) {
    const k = layers === 1 ? 1 : i / (layers - 1);
    // Narrower towards the belly; the painted deck is the top layer.
    const s = size * (0.86 + 0.14 * k);
    stage.plate(key, along(p, top, (k - 0.6) * size * height), right, down, s, s, { tint: i === layers - 1 ? tint : mixColor(SHADE, tint, k * 0.45), alpha });
  }
}

/** Engine flame: `power` 0..1, `clock` for the flicker. */
export function filmFlame(stage: FilmStage, p: V3, turn: Attitude, size: number, power: number, clock: number, side = 0): void {
  if (power <= 0.03) return;
  const { nose, right } = axes(turn);
  const flicker = 0.9 + Math.sin(clock * 90) * 0.06 + Math.sin(clock * 57) * 0.04;
  const tail = along(along(p, nose, -size * 0.4), right, side * size);
  for (const [len, wide, tint] of [[1.25, 0.2, 0x2f8dff], [0.8, 0.11, 0xbdf4ff]] as const) {
    stage.streak(TEX.flame, along(tail, nose, -size * len * power * flicker), tail, size * wide, { tint, alpha: 0.95, glow: true, lift: 4 });
  }
  stage.billboard(TEX.glow, tail, size * 0.6, size * 0.6, { tint: 0x4fc4ff, alpha: power * 0.5, glow: true, lift: 6 });
  stage.billboard(TEX.glow, tail, size * 0.2, size * 0.2, { tint: 0xffffff, alpha: power * 0.8, glow: true, lift: 7 });
}
