/** The credits card: the name in flickering neon, the studio, and who did what. */
import type Phaser from 'phaser';
import { COLORS } from '../config/display';
import { TEX } from '../render/textures';
import { GlitchTitle } from './GlitchTitle';
import { text } from './screen';

const ROWS: readonly (readonly [job: string, who: string, note?: string])[] = [
  ['Gameplay', 'Elfinmaple'],
  ['SFX', 'Eleven Labs and Mixkit'],
  ['Music and Soundtrack', 'Google Gemini'],
  ['Art', 'Gemini and ChatGPT'],
  ['The Glue', 'Claude', 'Flew no missions. Held every wing on, talked the swarm into bounds, and is still finding stardust in the semicolons.'],
];
/** Half the width the card's text may use. */
const HALF = 600;

export function drawCredits(scene: Phaser.Scene, cx: number, top: number): void {
  new GlitchTitle(scene, cx, top + 40, 124, true).powerOn(700);

  // "A pilot project by" and the studio logo, centred together. The logo file has wide empty margins.
  const by = text(scene, 0, top + 245, 'A pilot project by', 28, COLORS.uiText).setOrigin(0, 0.5);
  const logo = scene.add.image(0, top + 245, TEX.studioLogo).setScale(0.3);
  const logoW = 900 * logo.scaleX;
  const left = cx - (by.width + 22 + logoW) / 2;
  by.setX(left);
  logo.setX(left + by.width + 22 + logoW / 2);

  scene.add.graphics().lineStyle(2, 0x38e8ff, 0.35).lineBetween(cx - HALF, top + 315, cx + HALF, top + 315);
  let y = top + 345;
  for (const [job, who, note] of ROWS) {
    text(scene, cx - 60, y, job, 28, COLORS.uiDim).setOrigin(1, 0);
    const name = text(scene, cx, y, who, 28, COLORS.comm).setWordWrapWidth(HALF);
    y += name.height + 22;
    if (note) text(scene, cx, y - 14, note, 20, COLORS.uiText).setWordWrapWidth(HALF).setLineSpacing(6);
  }
}
