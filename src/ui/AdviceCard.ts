/**
 * The hologram that offers the one thing that would help most (meta/advice.ts):
 * a picture of it, why it helps, and a button that does it on the spot.
 * It opens by itself after a lost level, and from the bright strip on the menu.
 */
import type Phaser from 'phaser';
import { purchase, shipUpgrade, uiConfirm, uiDeny } from '../audio/sounds';
import { COLORS } from '../config/display';
import { SHIPS } from '../config/ships';
import type { Advice } from '../meta/advice';
import type { Profile } from '../platform/profile';
import { TEX } from '../render/textures';
import { HOLO, HoloButton, holoCollapse, holoOpen } from './holo';
import { MetalButton } from './MetalButton';
import { text } from './screen';
import { drawSpecialIcon } from './specialIcons';

const W = 1240;
const H = 620;
const PICTURE_X = -390;
const TEXT_X = -190;
const TEXT_W = 720;

export interface AdviceCardOptions {
  profile: Profile;
  depth: number;
  /** It was done: save, refresh what is on screen. */
  onDone: () => void;
}

export function showAdvice(scene: Phaser.Scene, a: Advice, o: AdviceCardOptions): void {
  const { width, height } = scene.scale;
  const dim = scene.add.rectangle(width / 2, height / 2, width * 2, height * 2, 0x02040a, 0.7).setInteractive().setDepth(o.depth).setAlpha(0);
  const back = scene.add.rectangle(0, 0, W * 0.93, H * 0.9, 0x04141c, 0.92).setInteractive();
  const frame = scene.add.image(0, 0, TEX.holoPanel).setDisplaySize(W, H).setAlpha(0.95);
  const root = scene.add.container(width / 2, height / 2, [back, frame]).setDepth(o.depth + 1).setScale(Math.min(1, (width - 60) / W));
  const close = () => {
    scene.tweens.add({ targets: dim.disableInteractive(), alpha: 0, duration: 380, onComplete: () => dim.destroy() });
    holoCollapse(scene, root, () => root.destroy());
  };

  const heading = text(scene, TEXT_X, -196, a.title, 34, HOLO.bright);
  heading.setScale(Math.min(1, TEXT_W / heading.width));
  root.add([
    ...picture(scene, a), heading,
    text(scene, TEXT_X, -128, a.line, 23, HOLO.text).setWordWrapWidth(TEXT_W).setLineSpacing(8),
    text(scene, TEXT_X, 40, `YOU HAVE   ${o.profile.exp.toLocaleString('en-US')} EXP   ·   ◆ ${o.profile.tech}`, 20, HOLO.dim),
  ]);
  const note = text(scene, 0, 84, '', 20, COLORS.warn).setOrigin(0.5);
  const later = new HoloButton(scene, -400, 168, 'NOT NOW', close, { width: 260, height: 74, fontSize: 24 });
  const yes = new MetalButton(scene, 150, 168, a.button, () => {
    const r = a.apply();
    if (!r.ok) {
      uiDeny();
      note.setText(r.reason);
      return;
    }
    (!a.buys ? uiConfirm : a.art.kind === 'ship' ? shipUpgrade : purchase)();
    o.onDone();
    close();
  }, { width: 740, height: 116, fontSize: 34, buy: true, sound: () => undefined });
  root.add([note, later, yes]);
  scene.tweens.add({ targets: dim, alpha: 1, duration: 220 });
  holoOpen(scene, root);
}

function picture(scene: Phaser.Scene, { art }: Advice): Phaser.GameObjects.GameObject[] {
  if (art.kind === 'special') {
    const g = scene.add.graphics();
    g.lineStyle(3, HOLO.light, 0.6).strokeCircle(PICTURE_X, -60, 120);
    drawSpecialIcon(g, art.icon, PICTURE_X, -60, 76, HOLO.light);
    return [g];
  }
  if (art.kind === 'pack') {
    return art.colors.map((c, i) => scene.add.image(PICTURE_X + (i - (art.colors.length - 1) / 2) * 100, -60, TEX.capsule).setTint(c).setDisplaySize(112, 112));
  }
  const { color } = SHIPS[art.type];
  return [
    scene.add.image(PICTURE_X, -60, TEX.glow).setTint(color).setAlpha(0.45).setDisplaySize(400, 400),
    scene.add.image(PICTURE_X, -60, TEX.ship(art.type, art.tier)).setDisplaySize(290, 290),
  ];
}
