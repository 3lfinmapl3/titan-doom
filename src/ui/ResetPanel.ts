/**
 * The one question before a pilot's whole history is erased. A hologram like
 * the others; keeping the progress is the bright, easy choice.
 */
import type Phaser from 'phaser';
import { COLORS } from '../config/display';
import { TEX } from '../render/textures';
import { HoloButton, holoCollapse, holoOpen } from './holo';
import { text } from './screen';

const W = 1100;
const H = 690;

export function showReset(scene: Phaser.Scene, pilot: string, onErase: () => void): void {
  const { width, height } = scene.scale;
  const dim = scene.add.rectangle(width / 2, height / 2, width * 2, height * 2, 0x02040a, 0.75).setInteractive().setDepth(690).setAlpha(0);
  const line = (y: number, s: string, size: number, color: string) =>
    text(scene, 0, y, s, size, color).setOrigin(0.5).setAlign('center').setWordWrapWidth(W * 0.7).setLineSpacing(8);
  const root = scene.add.container(width / 2, height / 2, [
    scene.add.rectangle(0, 0, W * 0.93, H * 0.9, 0x04141c, 0.92).setInteractive(),
    scene.add.image(0, 0, TEX.holoPanel).setDisplaySize(W, H).setAlpha(0.9),
    line(-185, 'START OVER?', 44, '#ff8a7a'),
    line(-50, `This erases ${pilot}: rank, levels, ships, specials, EXP, Alien Tech, service record and settings. You begin again as a new recruit.`, 24, COLORS.uiText),
    line(55, 'It cannot be undone.', 24, COLORS.warn),
  ]).setDepth(700);
  const close = (then?: () => void) => {
    scene.tweens.add({ targets: dim, alpha: 0, duration: 380, onComplete: () => dim.destroy() });
    holoCollapse(scene, root, () => {
      root.destroy();
      then?.();
    });
  };
  root.add([
    new HoloButton(scene, -210, 170, 'KEEP MY PROGRESS', () => close(), { width: 380, height: 72, fontSize: 24, primary: true }),
    new HoloButton(scene, 210, 170, 'ERASE EVERYTHING', () => close(onErase), { width: 380, height: 72, fontSize: 24 }),
  ]);
  scene.tweens.add({ targets: dim, alpha: 1, duration: 220 });
  holoOpen(scene, root);
}
