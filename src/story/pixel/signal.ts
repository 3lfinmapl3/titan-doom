/**
 * What the comms panel shows when nobody is on it: static while it searches,
 * a strong signal once it is connected, a warning when the ship is in trouble.
 */
import { BUST } from './hoffman';
import { pixels, type MakeGrid, type PixelGrid, type Ramp } from './PixelGrid';

export type Sign = 'search' | 'linked' | 'alarm';

export const SIGN_LOOK: Readonly<Record<Sign, { name: string; color: number }>> = {
  search: { name: 'COMMS', color: 0x7fe9ff },
  linked: { name: 'COMMS', color: 0x6dff9e },
  alarm: { name: 'WARNING', color: 0xff5a4a },
};

/** The picture steps through this many frames, SIGN_FPS a second. */
export const SIGN_FRAMES = 6;
export const SIGN_FPS = 5;

const CYAN: Ramp = [0x0f5d76, 0x239db0, 0x7fe9ff];
const GREEN: Ramp = [0x0f6a3c, 0x2fc070, 0x9dffc0];
const DIM: Ramp = [0x10283a, 0x16364c, 0x1c4259];
const RED: Ramp = [0x6a0d12, 0xd42a2a, 0xff7a5a];
const DARK: Ramp = [0x24070a, 0x35090d];

export function drawSign(sign: Sign, frame: number, make: MakeGrid = pixels): PixelGrid {
  const g = make(BUST, BUST);
  if (sign === 'alarm') {
    const lit = frame % SIGN_FRAMES < SIGN_FRAMES / 2;
    g.poly([[48, 12], [88, 82], [8, 82]], lit ? RED : [RED[0]!, 0x8a1a1c]);
    g.poly([[48, 23], [79, 77], [17, 77]], DARK);
    g.poly([[43, 38], [53, 38], [50, 61], [46, 61]], lit ? RED : [RED[0]!, 0x8a1a1c]);
    g.ellipse(48, 69, 3.6, 3.6, lit ? RED : [RED[0]!, 0x8a1a1c]);
    return g;
  }
  // A mast with waves running out from it: one after another while searching, all at once when linked.
  const on = sign === 'linked' ? GREEN : CYAN;
  const reach = sign === 'linked' ? 3 : frame % 4;
  g.poly([[45, 46], [51, 46], [58, 84], [38, 84]], on, (u) => 0.6 - u * 0.4);
  g.ellipse(48, 42, 6, 6, on);
  for (let ring = 1; ring <= 3; ring++) {
    const r = 6 + ring * 10;
    for (const side of [0, Math.PI]) {
      for (let i = -4; i < 4; i++) {
        const at = (k: number, radius: number): [number, number] => [48 + Math.cos(side + (k / 4) * 0.75) * radius, 42 + Math.sin(side + (k / 4) * 0.75) * radius];
        g.poly([at(i, r - 2.4), at(i + 1.06, r - 2.4), at(i + 1.06, r + 2.4), at(i, r + 2.4)], ring <= reach ? on : DIM, () => 0.7);
      }
    }
  }
  return g;
}
