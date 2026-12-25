/** Cmdr. Hoffman: a 96x96 bust for the comms panel. */
import { pixels, type MakeGrid, type PixelGrid, type Point, type Ramp } from './PixelGrid';

export type Mood = 'stern' | 'grief' | 'alert';
export interface Face {
  mood: Mood;
  /** Mouth opening: 0 closed, 1 half, 2 open. */
  mouth: 0 | 1 | 2;
  blink: boolean;
}

export const BUST = 96;
const NAVY: Ramp = [0x0b0d1a, 0x141931, 0x1f2747, 0x2d385f, 0x42507c];
const RED: Ramp = [0x2c0711, 0x560d1b, 0x8a1626, 0xb92a34, 0xdc4c47];
const GOLD: Ramp = [0x4b2b0c, 0x8a5716, 0xc98f2b, 0xf0c558, 0xfff0a8];
const SKIN: Ramp = [0x3a1d1f, 0x6a3a31, 0x9a5f49, 0xc48a68, 0xe3b48e];
const HAIR: Ramp = [0x34363f, 0x595d69, 0x868b96, 0xb4b9c1, 0xdfe3e6];
const INK = 0x07070f;

const flip = (points: readonly Point[]): Point[] => points.map(([x, y]) => [95 - x, y]);

export function drawHoffman({ mood, mouth, blink }: Face, make: MakeGrid = pixels): PixelGrid {
  const g = make(BUST, BUST);
  const both = (points: readonly Point[], ramp: Ramp): void => {
    g.poly(points, ramp);
    g.poly(flip(points), ramp, (u, v) => 0.36 - u * 0.15 - v * 0.25);
  };

  // Greatcoat, lapels, epaulettes.
  g.poly([[1, 96], [4, 84], [14, 77], [36, 70], [59, 70], [81, 77], [91, 84], [94, 96]], NAVY);
  both([[34, 70], [47, 92], [47, 96], [33, 96], [25, 80], [27, 73]], RED);
  both([[8, 81], [23, 73], [27, 76], [12, 86]], GOLD);
  for (let i = 0; i < 6; i++) {
    g.line(9 + i * 3, 86 - i, 9 + i * 3, 90 - i, i % 2 ? GOLD[1]! : GOLD[3]!);
    g.line(86 - i * 3, 86 - i, 86 - i * 3, 90 - i, i % 2 ? GOLD[0]! : GOLD[2]!);
  }
  // Medal ribbons and the station pin.
  [0xb92a34, 0xf0c558, 0x3f7fb8, 0xd8dbe0].forEach((c, i) => {
    g.line(68 + i * 4, 87, 70 + i * 4, 87, c);
    g.line(68 + i * 4, 88, 70 + i * 4, 88, c);
  });
  // Neck and high collar.
  g.poly([[38, 58], [57, 58], [58, 74], [37, 74]], SKIN, () => 0.12);
  both([[34, 64], [38, 66], [47, 79], [46, 84], [33, 73]], NAVY);
  g.line(34, 65, 46, 81, GOLD[3]!).line(61, 65, 49, 81, GOLD[2]!);

  // Head and ears.
  g.ellipse(30, 46, 3, 6, SKIN, () => 0.6);
  g.ellipse(65, 46, 3, 6, SKIN, () => 0.2);
  g.poly([[32, 28], [63, 28], [65, 42], [63, 55], [57, 64], [51, 69], [44, 69], [38, 64], [32, 55], [30, 42]], SKIN, (u, v) => 0.68 - u * 0.36 - Math.max(0, u - 0.45) * 0.4 - Math.abs(v) * 0.06);
  // Cheekbones and hollow cheeks.
  g.poly([[34, 50], [40, 53], [38, 58], [34, 55]], SKIN, () => 0.38);
  g.poly([[61, 50], [55, 53], [57, 58], [61, 55]], SKIN, () => 0.12);
  // Sideburns and a short beard.
  g.poly([[30, 34], [34, 34], [35, 47], [33, 54], [31, 49]], HAIR, () => 0.5);
  g.poly([[65, 34], [61, 34], [60, 47], [62, 54], [64, 49]], HAIR, () => 0.25);
  g.poly([[32, 51], [36, 57], [42, 58], [53, 58], [59, 57], [63, 51], [62, 60], [56, 67], [51, 72], [44, 72], [39, 67], [33, 60]], HAIR, (u, v) => 0.55 - u * 0.3 - v * 0.2, 1.3);

  // Nose.
  g.poly([[46, 38], [49, 38], [51, 50], [44, 50]], SKIN, (u) => 0.78 - u * 0.25);
  g.line(50, 41, 51, 49, SKIN[1]!).line(44, 51, 51, 51, SKIN[1]!);
  g.set(45, 51, SKIN[0]!);
  g.set(50, 51, SKIN[0]!);

  // Eyes: deep sockets under heavy brows; a scar and a pale eye on his left.
  for (const [x, eye] of [[36, 0x3c6b8f], [52, 0xcfe6ea]] as const) {
    g.poly([[x - 1, 40], [x + 8, 40], [x + 8, 46], [x, 47]], SKIN, () => 0.16);
    if (blink) g.line(x + 1, 44, x + 6, 44, SKIN[0]!);
    else {
      g.line(x + 1, 43, x + 6, 43, INK);
      g.line(x + 1, 44, x + 6, 44, 0xd9d6cf).line(x + 2, 45, x + 5, 45, 0xa9a49f);
      g.line(x + 3, 44, x + 4, 44, eye).line(x + 3, 45, x + 4, 45, INK);
    }
    g.line(x + 1, 48, x + 6, 48, SKIN[1]!);
  }
  const inner = mood === 'grief' ? 37 : mood === 'alert' ? 38 : 41;
  const outer = mood === 'grief' ? 40 : mood === 'alert' ? 36 : 38;
  for (let t = 0; t < 2; t++) {
    g.line(34, outer + t, 44, inner + t, HAIR[t ? 1 : 3]!);
    g.line(61, outer + t, 51, inner + t, HAIR[t ? 0 : 2]!);
  }
  g.line(58, 35, 56, 39, 0xe9b9a2).line(56, 47, 54, 54, 0xe9b9a2);
  if (mood !== 'alert') g.line(47, 36, 47, 38, SKIN[1]!);

  // Moustache and mouth.
  g.poly([[38, 57], [44, 52], [47, 53], [51, 52], [57, 57], [54, 58], [41, 58]], HAIR, (u, v) => 0.8 - u * 0.3 - v * 0.2);
  g.line(43, 60, 52, 60, INK);
  if (mouth > 0) g.poly([[43, 59.5], [52.5, 59.5], [51, 60.5 + mouth * 1.6], [44, 60.5 + mouth * 1.6]], [0x2a0a0e, 0x4b1318], () => 0.3);
  if (mouth === 2) g.line(45, 60, 50, 60, 0xd5cfc4);
  if (mood === 'grief') {
    g.set(42, 61, INK);
    g.set(53, 61, INK);
  }

  // Peaked cap.
  g.poly([[21, 19], [30, 8], [47, 3], [65, 8], [74, 19], [67, 27], [28, 27]], NAVY, (u, v) => 0.62 - u * 0.3 - v * 0.25);
  g.line(22, 19, 47, 14, NAVY[1]!).line(48, 14, 73, 19, NAVY[0]!);
  g.poly([[28, 23], [67, 23], [66, 31], [29, 31]], RED, (u) => 0.5 - u * 0.3);
  g.line(28, 23, 67, 23, GOLD[3]!).line(29, 31, 66, 31, GOLD[2]!);
  g.poly([[27, 31], [68, 31], [64, 34], [55, 36], [40, 36], [31, 34]], [0x05050b, 0x10121f, 0x2a3048, 0x59658a], (u, v) => 0.4 - u * 0.45 - v * 0.35);
  // Winged station badge.
  g.ellipse(47.5, 19, 4, 5, GOLD);
  g.line(47, 17, 48, 17, 0xffffff).line(47, 20, 48, 21, RED[3]!);
  for (let i = 0; i < 3; i++) {
    g.line(42, 17 + i * 2, 35 + i * 2, 15 + i * 2, GOLD[3 - (i >> 1)]!);
    g.line(53, 17 + i * 2, 60 - i * 2, 15 + i * 2, GOLD[2 - (i >> 1)]!);
  }
  return g.outline(INK);
}

/** Portrait frame while a line is being spoken. `t` in seconds. */
export function talkingFace(t: number, speaking: boolean, mood: Mood): Face {
  const beat = Math.floor(t * 9);
  const mouth = speaking ? (([0, 1, 2, 1, 0, 2, 1, 0, 1, 2, 0] as const)[beat % 11]!) : 0;
  return { mood, mouth, blink: t % 3.4 > 3.25 };
}

