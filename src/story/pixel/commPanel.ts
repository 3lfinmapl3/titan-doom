/**
 * The story's comms panel: who is speaking, their portrait, and the line as it
 * types itself out. Drawn into a PixelGrid; the HUD shows it as a texture.
 *
 * - `call`: the big panel, dropping in from the top while nothing else is going on.
 * - `field`: a smaller one at the bottom for lines during play, clear of what's ahead.
 */
import { GLYPH_WIDTH, LINE_HEIGHT, drawText, wrapText } from './font';
import { drawHoffman, talkingFace, type Mood } from './hoffman';
import { drawPilot } from './pilot';
import { PixelGrid } from './PixelGrid';
import { SIGN_FPS, SIGN_LOOK, drawSign, type Sign } from './signal';

export type CommLayout = 'call' | 'field';
export type Speaker = { who: 'hoffman'; mood: Mood } | { who: 'pilot' } | { who: 'system'; sign: Sign };

/** Colour of the speaker's name. */
export const speakerColor = (s: Speaker): number => (s.who === 'hoffman' ? 0xffd27a : s.who === 'pilot' ? 0x7fe9ff : SIGN_LOOK[s.sign].color);

function portrait(v: CommView): PixelGrid {
  const s = v.speaker;
  if (s.who === 'system') return drawSign(s.sign, Math.floor(v.clock * SIGN_FPS));
  if (s.who === 'pilot') return drawPilot((v.clock * 0.35) % 1);
  return drawHoffman(talkingFace(v.clock, v.shown < v.text.length, s.mood));
}

export interface CommView {
  layout: CommLayout;
  speaker: Speaker;
  /** Name shown over the line. */
  name: string;
  text: string;
  /** Characters typed so far. */
  shown: number;
  /** Seconds since this line opened, and the animation clock. */
  age: number;
  clock: number;
}

interface Shape {
  width: number;
  height: number;
  /** Part of the 96x96 bust that is shown. */
  crop: { x: number; y: number; w: number; h: number };
}

export const COMM_SHAPE: Readonly<Record<CommLayout, Shape>> = {
  call: { width: 372, height: 106, crop: { x: 0, y: 0, w: 96, h: 96 } },
  field: { width: 300, height: 74, crop: { x: 16, y: 8, w: 64, h: 64 } },
};
const TEXT_GAP = 12;
export const commColumns = (layout: CommLayout): number => {
  const { width, crop } = COMM_SHAPE[layout];
  return Math.floor((width - crop.w - 5 - TEXT_GAP * 2) / GLYPH_WIDTH);
};
/** Lines of dialogue that fit under the name. */
export const commRows = (layout: CommLayout): number => Math.floor((COMM_SHAPE[layout].height - 26) / LINE_HEIGHT);

const EDGE = 0x38e8ff;

export function drawComm(v: CommView): PixelGrid {
  const { width, height, crop } = COMM_SHAPE[v.layout];
  const g = new PixelGrid(width, height);
  g.rect(0, 0, width, height, EDGE).rect(1, 1, width - 2, height - 2, 0x071220);
  g.rect(0, 0, 14, 3, EDGE).rect(width - 14, height - 3, 14, 3, EDGE);

  g.rect(5, 5, crop.w, crop.h, 0x0c2238);
  const face = portrait(v);
  for (let row = 0; row < crop.h; row++) {
    // A bad signal: rows slip sideways while a line opens.
    const slip = v.age < 0.28 && Math.sin(row * 1.7 + Math.floor(v.clock * 20) * 9) > 0.35 ? 4 : 0;
    g.blit(face, 5 + slip, 5 + row, { x: crop.x, y: crop.y + row, w: crop.w - slip, h: 1 });
  }
  // Scanlines rolling down the picture.
  for (let row = Math.floor(v.clock * 8) % 3; row < crop.h; row += 3) g.tint(5, 5 + row, crop.w, 1, EDGE, 0.12);

  const x = 5 + crop.w + TEXT_GAP;
  const top = v.layout === 'call' ? 13 : 9;
  const plot = (color: number) => (px: number, py: number) => g.set(px, py, color);
  drawText(v.name, x, top, plot(speakerColor(v.speaker)));
  let left = v.shown;
  wrapText(v.text, commColumns(v.layout)).forEach((line, i) => {
    drawText(line.slice(0, Math.max(0, left)), x, top + 15 + i * LINE_HEIGHT, plot(0xd9f6ff));
    left -= line.length + 1;
  });
  return g;
}
