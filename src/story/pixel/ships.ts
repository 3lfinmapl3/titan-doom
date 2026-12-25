/** Front views of the ships that chase or flee towards the camera. */
import { pixels, type MakeGrid, type PixelGrid, type Point, type Ramp } from './PixelGrid';

const STEEL: Ramp = [0x10151d, 0x222b36, 0x3a4654, 0x596878, 0x8495a3, 0xb9c8d1];
const GLASS: Ramp = [0x07303f, 0x0d5a70, 0x1c91a6, 0x5cd3dc, 0xd8ffff];
const SHELL: Ramp = [0x08070b, 0x15131b, 0x25222e, 0x3b3745, 0x5c5768];
const GLOW: Ramp = [0x5a0712, 0xa80f1f, 0xf0283a, 0xff7a6b, 0xffe3d0];
const INK = 0x05060b;

/** The Falcon from the front, 132x64. Drawn as a left half and mirrored. */
export function drawFalconFront(make: MakeGrid = pixels): PixelGrid {
  const g = make(132, 64);
  const top = (points: readonly Point[], base: number): void => void g.poly(points, STEEL, (u, v) => base + u * 0.12 - v * 0.3);
  // Canted tail fin.
  top([[46, 3], [51, 4], [62, 27], [55, 30]], 0.5);
  g.line(46, 3, 55, 29, STEEL[5]!);
  // Main wing: a lit upper face over a dark underside.
  g.poly([[3, 45], [5, 43], [56, 30], [57, 40], [30, 45]], STEEL, (u, v) => 0.58 + u * 0.15 - v * 0.35);
  g.poly([[3, 45], [30, 44], [57, 39], [57, 44], [28, 48]], STEEL, () => 0.14);
  g.line(5, 43, 56, 30, STEEL[5]!).line(18, 43, 22, 39, STEEL[1]!).line(36, 42, 39, 35, STEEL[1]!);
  // Missiles under the wing.
  for (const [x, y] of [[21, 50], [33, 51]] as const) {
    g.line(x, y - 4, x, y - 1, STEEL[1]!);
    g.ellipse(x, y, 2.6, 2.6, STEEL);
    g.set(x, y, 0xff5a3c);
  }
  // Intake.
  top([[45, 31], [58, 27], [62, 46], [48, 47]], 0.55);
  g.poly([[47, 34], [57, 31], [59, 43], [49, 44]], [0x030407, 0x0b1018, 0x18222e], (u, v) => 0.5 - v * 0.6 + u * 0.2);
  // Cannon.
  g.ellipse(44, 40, 2.5, 2.5, STEEL);
  g.set(44, 40, INK);
  // Fuselage, nose and canopy.
  g.poly([[56, 27], [61, 14], [66, 11], [66, 53], [60, 50], [55, 40]], STEEL, (u, v) => 0.62 + u * 0.2 - v * 0.4);
  g.poly([[58, 40], [62, 35], [66, 34], [66, 53], [61, 50]], STEEL, (u, v) => 0.72 + u * 0.2 - v * 0.5);
  g.poly([[59, 29], [62, 17], [66, 14], [66, 32], [61, 33]], GLASS, (u, v) => 0.4 - v * 0.4 - u * 0.1);
  g.line(62, 20, 61, 26, 0xffffff);
  g.mirror(0.78);
  // Spine of light down the nose, and a frame across the glass.
  g.line(65, 36, 65, 44, STEEL[5]!).line(61, 24, 70, 24, STEEL[1]!);
  g.ellipse(65.5, 45, 1.6, 1.6, STEEL, () => 0.95);
  return g.outline(INK);
}

/** A Stinger from the front, 84x64. `spin` flips the rotor blades. */
export function drawStingerFront(spin: 0 | 1, make: MakeGrid = pixels): PixelGrid {
  const g = make(84, 64);
  const rotor = (cx: number, cy: number, rx: number, ry: number): void => {
    g.ellipse(cx, cy, rx, ry, SHELL, (_u, v) => 0.85 - v * 0.4);
    g.ellipse(cx, cy, rx - 2, ry - 1.5, GLOW, () => 0.12);
    const s = spin ? 1 : -1;
    g.line(cx - rx + 3, cy + s * 1.4, cx + rx - 3, cy - s * 1.4, GLOW[2]!);
    g.set(cx, cy, GLOW[4]!);
  };
  // Legs.
  for (const [x1, y1, x2, y2, x3, y3] of [[34, 34, 20, 42, 15, 56], [35, 38, 25, 48, 23, 61], [37, 42, 32, 51, 33, 60]] as const) {
    g.line(x1, y1, x2, y2, SHELL[3]!).line(x1, y1 + 1, x2, y2 + 1, SHELL[2]!);
    g.line(x2, y2, x3, y3, SHELL[4]!);
    g.set(x2, y2, GLOW[2]!);
  }
  // Rotor arms and rotors.
  g.line(36, 26, 14, 15, SHELL[3]!).line(36, 27, 14, 16, SHELL[2]!).line(35, 33, 13, 32, SHELL[3]!).line(35, 34, 13, 33, SHELL[1]!);
  rotor(13, 14, 12, 5);
  rotor(12, 32, 10, 4);
  // Abdomen, thorax, head.
  g.ellipse(42, 42, 10, 13, SHELL);
  g.line(35, 42, 42, 46, GLOW[1]!).line(36, 48, 42, 51, GLOW[1]!);
  g.ellipse(42, 32, 13, 11, SHELL);
  g.ellipse(42, 25, 10, 9, SHELL);
  // Antennae and mandibles.
  g.line(37, 18, 30, 7, SHELL[4]!).line(30, 7, 26, 9, SHELL[4]!);
  g.poly([[35, 32], [38, 33], [40, 40], [36, 38]], SHELL, () => 0.95);
  // Twin barrels.
  g.poly([[35, 12], [39, 12], [39, 21], [35, 21]], SHELL, (u) => 0.8 - u * 0.4);
  g.line(36, 13, 38, 13, GLOW[3]!);
  g.mirror(0.8);
  // Visor.
  g.poly([[33, 24], [51, 24], [49, 29.5], [35, 29.5]], GLOW, (u, v) => 0.62 - Math.abs(u) * 0.3 - v * 0.2);
  g.line(38, 25, 45, 25, GLOW[4]!);
  return g.outline(INK);
}
