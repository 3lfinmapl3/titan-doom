/**
 * The home base seen from above, 200x200: a plated ring around a hub, joined by
 * four spokes, with solar wings and a docking arm that reaches south, towards
 * ships coming home.
 */
import { pixels, type MakeGrid, type PixelGrid, type Point, type Ramp } from './PixelGrid';

export const STATION = 200;
const C = STATION / 2;
/** Where the running lights sit, in the picture's coordinates. */
export const STATION_LIGHTS: readonly { x: number; y: number; color: number }[] = [
  ...Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    return { x: C + Math.cos(a) * 62, y: C + Math.sin(a) * 62, color: 0x7fe9ff };
  }),
  { x: C - 13, y: 190, color: 0x6dff9e }, { x: C + 13, y: 190, color: 0x6dff9e },
];

const PLATE: Ramp = [0x141a24, 0x2b3543, 0x4d5b6b, 0x7c8b99, 0xb4c0ca, 0xeaf0f4];
const DARK: Ramp = [0x0a0e15, 0x151d29, 0x243142, 0x384a5e];
const SOLAR: Ramp = [0x0a1838, 0x123066, 0x1f52a0, 0x4b8ee0];
const GOLD: Ramp = [0x6a4a12, 0xb8862a, 0xf0c860];
const GLOW: Ramp = [0x0f5d76, 0x38c8e8, 0xd8fbff];

const at = (a: number, r: number): Point => [C + Math.cos(a) * r, C + Math.sin(a) * r];

/** Light from the upper left: how bright a surface facing direction `a` is. */
const facing = (a: number): number => 0.55 + Math.cos(a + Math.PI * 0.75) * 0.25;

function ring(g: PixelGrid, inner: number, outer: number, ramp: Ramp, plates: number, light: number): void {
  for (let i = 0; i < plates; i++) {
    const a0 = (i / plates) * Math.PI * 2;
    const a1 = ((i + 1.08) / plates) * Math.PI * 2;
    const seam = (i % 3) * 0.05;
    g.poly([at(a0, inner), at(a0, outer), at(a1, outer), at(a1, inner)], ramp, () => facing((a0 + a1) / 2) + light - seam);
  }
}

export function drawStation(make: MakeGrid = pixels): PixelGrid {
  const g = make(STATION, STATION);
  // Solar wings on both sides.
  for (const s of [-1, 1]) {
    g.poly([[C + s * 60, C - 3], [C + s * 97, C - 3], [C + s * 97, C + 3], [C + s * 60, C + 3]], DARK, () => 0.8);
    for (const y of [-30, 6]) {
      g.poly([[C + s * 76, C + y], [C + s * 97, C + y], [C + s * 97, C + y + 24], [C + s * 76, C + y + 24]], SOLAR, (u, v) => 0.5 - u * 0.2 - v * 0.25);
      for (let k = 1; k < 4; k++) g.line(C + s * 76, C + y + k * 6, C + s * 96, C + y + k * 6, SOLAR[0]!);
      g.line(C + s * 86, C + y, C + s * 86, C + y + 23, SOLAR[0]!);
    }
  }
  // Docking arm and its mouth.
  g.poly([[C - 9, C + 58], [C + 9, C + 58], [C + 9, 184], [C - 9, 184]], PLATE, (u, v) => 0.62 - u * 0.3 - v * 0.08);
  g.poly([[C - 16, 170], [C + 16, 170], [C + 16, 194], [C - 16, 194]], PLATE, (u, v) => 0.7 - u * 0.25 - v * 0.2);
  g.poly([[C - 9, 176], [C + 9, 176], [C + 9, 194], [C - 9, 194]], GLOW, (_, v) => 0.75 - v * 0.35);
  for (let y = C + 66; y < 168; y += 9) g.line(C - 8, y, C + 8, y, PLATE[1]!);
  // Spokes.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const side = (r: number, w: number): Point => [C + Math.cos(a) * r - Math.sin(a) * w, C + Math.sin(a) * r + Math.cos(a) * w];
    g.poly([side(18, -5), side(56, -5), side(56, 5), side(18, 5)], PLATE, (u, v) => 0.5 - u * 0.2 - v * 0.2);
    g.line(...side(20, 0), ...side(54, 0), GOLD[1]!);
  }
  // The ring: dark flanks, bright deck, a line of windows.
  ring(g, 50, 70, DARK, 36, 0.05);
  ring(g, 53, 67, PLATE, 36, 0.05);
  ring(g, 66, 68, GOLD, 36, 0);
  for (let i = 0; i < 72; i++) {
    if (i % 9 === 0) continue;
    const [x, y] = at((i / 72) * Math.PI * 2, 58);
    g.set(x, y, i % 5 === 0 ? 0xffd59a : 0xbdf3ff);
  }
  // Habitat blocks on the ring.
  for (let i = 0; i < 6; i++) {
    const [x, y] = at((i / 6) * Math.PI * 2 + 0.52, 61);
    g.ellipse(x, y, 6.5, 6.5, PLATE);
    g.ellipse(x, y, 2.6, 2.6, GLOW, () => 0.55);
  }
  // Hub, bridge dome and mast.
  g.ellipse(C, C, 26, 26, DARK, (u, v) => 0.7 - u * 0.3 - v * 0.3);
  g.ellipse(C, C, 22, 22, PLATE);
  ring(g, 14, 16, GOLD, 24, 0);
  g.ellipse(C, C, 11, 11, GLOW, (u, v) => 0.85 - Math.hypot(u + 0.3, v + 0.35) * 0.55);
  return g.outline(0x05070c);
}
