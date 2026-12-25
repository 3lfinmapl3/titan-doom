/**
 * The alien mothership of the opening, 380x210. Its core, claws and legs copy
 * the TITAN on purpose: the player meets its shape long before its name.
 */
import { Rng } from '../../core/rng';
import { PixelGrid, bayer, type Ramp } from './PixelGrid';

export const MOTHERSHIP = { width: 380, height: 210, core: { x: 190, y: 108 }, unit: { x: 292, y: 136 } } as const;

const HULL: Ramp = [0x05050b, 0x0c0c16, 0x171624, 0x262436, 0x3b364d, 0x5b5370];
const GLOW: Ramp = [0x3a0511, 0x7d0a1a, 0xc9182c, 0xff4a46, 0xffb08a, 0xfff2d8];

export function drawMothership(damaged: boolean, seed = 7): PixelGrid {
  const g = new PixelGrid(MOTHERSHIP.width, MOTHERSHIP.height);
  const rng = new Rng(seed);
  const { x: cx, y: cy } = MOTHERSHIP.core;

  /** A tapering, armoured limb along a quadratic curve. */
  const limb = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, r0: number, r1: number): void => {
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * x1 + t * t * x2;
      const y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * y1 + t * t * y2;
      const joint = i % 15 === 0;
      const r = r0 + (r1 - r0) * t + (joint ? 1.5 : 0);
      g.ellipse(x, y, r, r, HULL, (u, v) => 0.55 - u * 0.25 - v * 0.45 - (i % 15 === 1 ? 0.3 : 0));
      if (joint && r > 3) g.ellipse(x, y, 1.6, 1.6, GLOW, () => 0.55);
    }
  };

  for (const s of [-1, 1]) {
    const X = (d: number): number => cx + s * d;
    // Landing legs.
    limb(X(96), cy + 14, X(150), cy + 18, X(164), cy + 74, 7, 1.2);
    limb(X(80), cy + 26, X(118), cy + 44, X(124), cy + 92, 6, 1.2);
    limb(X(58), cy + 34, X(78), cy + 58, X(76), cy + 98, 5, 1.2);
    // Claw arms and pincers.
    limb(X(88), cy - 14, X(150), cy - 18, X(140), cy - 62, 11, 8);
    limb(X(140), cy - 62, X(152), cy - 96, X(104), cy - 100, 11, 1.2);
    limb(X(136), cy - 58, X(112), cy - 66, X(102), cy - 84, 7, 1.2);
    // Upper spires.
    for (const [d, h] of [[24, 34], [44, 24], [64, 28]] as const) g.poly([[X(d - 5), cy - 42], [X(d), cy - 46 - h], [X(d + 5), cy - 40]], HULL, (u) => 0.6 - u * 0.4);
  }

  // Carapace: two stacked shells.
  g.poly([[cx - 124, cy], [cx - 88, cy - 34], [cx - 36, cy - 52], [cx + 36, cy - 52], [cx + 88, cy - 34], [cx + 124, cy], [cx + 84, cy + 34], [cx + 34, cy + 50], [cx - 34, cy + 50], [cx - 84, cy + 34]], HULL, (u, v) => 0.6 - Math.hypot(u, v * 1.1) * 0.3 - v * 0.28 - u * 0.12);
  g.poly([[cx - 86, cy - 4], [cx - 50, cy - 36], [cx + 50, cy - 36], [cx + 86, cy - 4], [cx + 46, cy + 30], [cx - 46, cy + 30]], HULL, (u, v) => 0.72 - Math.hypot(u, v) * 0.22 - v * 0.3 - u * 0.12);
  g.line(cx - 86, cy - 4, cx - 50, cy - 36, HULL[5]!).line(cx - 50, cy - 36, cx + 50, cy - 36, HULL[5]!).line(cx + 86, cy - 4, cx + 46, cy + 30, HULL[0]!).line(cx - 46, cy + 30, cx + 46, cy + 30, HULL[0]!).line(cx - 86, cy - 4, cx - 46, cy + 30, HULL[0]!);
  g.line(cx - 124, cy, cx - 88, cy - 34, HULL[5]!).line(cx - 88, cy - 34, cx - 36, cy - 52, HULL[5]!).line(cx - 36, cy - 52, cx + 36, cy - 52, HULL[5]!);

  // Glowing seams running out from the core.
  for (let i = 0; i < 12; i++) {
    let a = (i / 12) * Math.PI * 2 + 0.2;
    let x = cx + Math.cos(a) * 20;
    let y = cy + Math.sin(a) * 15;
    for (let k = 0; k < 4; k++) {
      const len = rng.range(8, 17);
      const nx = x + Math.cos(a) * len;
      const ny = y + Math.sin(a) * len * 0.5;
      if (g.filled(Math.round(nx), Math.round(ny))) g.line(x, y, nx, ny, GLOW[k < 2 ? 2 : 1]!);
      x = nx;
      y = ny;
      a += rng.range(-0.6, 0.6);
    }
  }
  // Windows: rows of tiny lights that give the ship its size.
  for (let row = 0; row < 9; row++) {
    const y = cy - 45 + row * 11;
    for (let x = cx - 116; x < cx + 116; x += 3) {
      if (rng.chance(0.24) && Math.hypot(x - cx, (y - cy) * 1.4) > 30 && g.filled(x, y - 2) && g.filled(x, y + 2)) g.set(x, y, rng.pick([0xff8a5a, 0xffd59a, 0xc9182c, 0x8a5a72]));
    }
  }
  // Reactor core.
  g.ellipse(cx, cy, 23, 18, HULL, (u, v) => 0.25 + u * 0.2 + v * 0.25);
  g.ellipse(cx, cy, 19, 15, HULL, () => 0);
  g.ellipse(cx, cy, 15, 12, GLOW, (u, v) => 1 - Math.hypot(u, v) * 0.85);
  // Three eyes above it, like the TITAN's.
  for (const d of [-26, 0, 26]) g.ellipse(cx + d, cy - 43, 5, 4, GLOW, round3);

  // Hangar units on each flank; the right one is the unit that blows out.
  const { x: ux, y: uy } = MOTHERSHIP.unit;
  for (const s of [-1, 1]) {
    const x = cx + s * (ux - cx);
    g.poly([[x - 25, uy - 13], [x + 18, uy - 15], [x + 27, uy - 4], [x + 22, uy + 13], [x - 20, uy + 14], [x - 28, uy + 2]], HULL, (u, v) => 0.68 - u * 0.15 - v * 0.35);
    g.line(x - 25, uy - 13, x + 18, uy - 15, HULL[5]!);
    g.poly([[x - 16, uy - 4], [x + 15, uy - 5], [x + 13, uy + 6], [x - 14, uy + 7]], GLOW, (u, v) => 0.3 + v * 0.2 - Math.abs(u) * 0.1);
    g.line(x - 6, uy - 4, x - 6, uy + 6, HULL[1]!).line(x + 5, uy - 4, x + 5, uy + 6, HULL[1]!);
  }
  if (damaged) {
    for (let y = uy - 17; y <= uy + 17; y++) {
      for (let x = ux - 14; x <= ux + 30; x++) {
        const d = Math.hypot(x - ux - 8, (y - uy) * 1.25) + (bayer(x * 3, y * 5) - 0.5) * 9;
        if (d < 14) g.erase(x, y);
        else if (d < 18 && g.filled(x, y)) g.set(x, y, GLOW[d < 16 ? 4 : 2]!);
      }
    }
  }
  return g.outline(0x020207);
}

function round3(u: number, v: number): number {
  return 1 - Math.hypot(u, v) * 0.7;
}
