/** The player's cadet: a helmeted 96x96 bust for the comms panel. The face stays hidden, so it can be anyone. */
import { BUST } from './hoffman';
import { pixels, type MakeGrid, type PixelGrid, type Ramp } from './PixelGrid';

const SHELL: Ramp = [0x1a2029, 0x36404d, 0x5b6876, 0x8d9aa6, 0xc3cdd4, 0xf0f5f7];
const SUIT: Ramp = [0x0a0f17, 0x141d2a, 0x22303f, 0x354759, 0x51677a];
const VISOR: Ramp = [0x04141d, 0x083246, 0x0f5d76, 0x239db0, 0x7fe9ff, 0xe8ffff];
const CYAN = 0x38e8ff;
const INK = 0x07070f;

/** `light` 0..1 slides a reflection across the visor. */
export function drawPilot(light: number, make: MakeGrid = pixels): PixelGrid {
  const g = make(BUST, BUST);
  // Flight suit, collar ring and harness.
  g.poly([[4, 96], [7, 84], [20, 77], [38, 72], [57, 72], [75, 77], [88, 84], [91, 96]], SUIT);
  g.poly([[24, 76], [31, 74], [40, 96], [31, 96]], SHELL, () => 0.25);
  g.poly([[71, 76], [64, 74], [55, 96], [64, 96]], SHELL, () => 0.15);
  g.line(27, 76, 36, 95, CYAN).line(68, 76, 59, 95, 0x1c7f95);
  g.poly([[31, 68], [64, 68], [68, 77], [27, 77]], SHELL, (u, v) => 0.5 - u * 0.3 - v * 0.2);
  g.line(28, 76, 67, 76, SHELL[0]!);
  // Helmet with a cyan crest and ear pieces.
  g.ellipse(47.5, 39, 30, 32, SHELL);
  g.poly([[44, 7], [51, 7], [52, 24], [43, 24]], [0x0f5d76, 0x239db0, CYAN], (u) => 0.7 - u * 0.4);
  for (const x of [18, 77]) {
    g.ellipse(x, 42, 5, 9, SUIT, (u, v) => 0.7 - u * 0.2 - v * 0.3);
    g.rect(x - 1, 38, 2, 7, CYAN);
  }
  // Visor.
  g.poly([[23, 32], [32, 24], [63, 24], [72, 32], [70, 47], [60, 55], [35, 55], [25, 47]], SHELL, () => 0.05);
  g.poly([[25, 33], [33, 26], [62, 26], [70, 33], [68, 46], [59, 53], [36, 53], [27, 46]], VISOR, (u, v) => {
    const band = Math.abs(u + v * 0.35 - (light * 3 - 1.5));
    return 0.34 - v * 0.24 + (band < 0.14 ? 0.5 : band < 0.24 ? 0.18 : 0);
  });
  // Breather and the marks of a bad day.
  g.poly([[38, 58], [57, 58], [54, 69], [41, 69]], SUIT, (u, v) => 0.75 - u * 0.2 - v * 0.3);
  for (let i = 0; i < 3; i++) g.line(43, 61 + i * 3, 52, 61 + i * 3, SUIT[0]!);
  g.line(59, 11, 63, 17, SHELL[1]!).line(63, 17, 61, 22, SHELL[1]!).line(27, 58, 31, 63, SHELL[1]!);
  return g.outline(INK);
}
