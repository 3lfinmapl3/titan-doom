/** Which story mission to fly: the next one stands out, the ones already flown can be flown again. */
import Phaser from 'phaser';
import { COLORS } from '../config/display';
import { ACTS, actTitle } from '../story/acts';
import { MISSIONS, storyWaits } from '../story/missions';
import { MetalButton } from './MetalButton';
import { panel, text } from './screen';

const W = 820;
const ROW = 118;

export function pickMission(scene: Phaser.Scene, completed: number, depth: number, onPick: (index: number) => void): void {
  const { width, height } = scene.scale;
  const open = MISSIONS.slice(0, completed + 1);
  const h = 230 + open.length * ROW + (storyWaits(completed) ? 0 : 60);
  const [x, y] = [width / 2, height / 2];
  const top = y - h / 2;
  const root = scene.add.container(0, 0).setDepth(depth);
  const close = (): void => root.destroy();
  const shade = scene.add.rectangle(x, y, width * 2, height * 2, 0x02040a, 0.72).setInteractive();
  const card = panel(scene, x - W / 2, top, W, h, 0xff9a3c);
  const hold = scene.add.zone(x, y, W, h).setInteractive();
  shade.on('pointerup', close);
  root.add([shade, card, hold, text(scene, x, top + 56, actTitle(ACTS[0]!), 34, COLORS.comm).setOrigin(0.5)]);
  // Newest first: that is what the player came for.
  [...open].reverse().forEach((m, i) => {
    const index = open.length - 1 - i;
    const fresh = index === completed;
    root.add(new MetalButton(scene, x, top + 150 + i * ROW, `${index + 1}   ${m.name}`, () => {
      close();
      onPick(index);
    }, { width: W - 110, height: 98, fontSize: fresh ? 38 : 30, accent: fresh ? 0xffc21a : 0x44556a }));
  });
  if (!storyWaits(completed)) root.add(text(scene, x, top + 145 + open.length * ROW, 'The story goes on soon.', 24, COLORS.uiDim).setOrigin(0.5));
  root.add(new MetalButton(scene, x, top + h - 44, 'BACK', close, { width: 220, height: 60, fontSize: 20, accent: 0x44556a }));
}
