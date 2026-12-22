/**
 * Building blocks shared by the menu screens: titles, panels, the currency
 * badge, scene switching with the blast doors, and the Back convention.
 */
import Phaser from 'phaser';
import { COLORS, FONT } from '../config/display';
import * as sfx from '../audio/sounds';
import type { Profile } from '../platform/profile';
import type { SaveStore } from '../platform/SaveStore';
import { Doors } from './Doors';

/** What every menu scene receives. */
export interface MenuData {
  store: SaveStore<Profile>;
  profile: Profile;
}

/** Scenes the Android back button and app pause reach. */
export interface BackHandler {
  handleBack(): 'exit' | 'handled';
}

export function text(scene: Phaser.Scene, x: number, y: number, s: string, size: number, color: string = COLORS.uiText): Phaser.GameObjects.Text {
  return scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color });
}

export function title(scene: Phaser.Scene, s: string): Phaser.GameObjects.Text {
  const t = text(scene, scene.scale.width / 2, 70, s, 64, '#e8f4ff').setOrigin(0.5);
  t.setShadow(0, 0, '#38e8ff', 18, true, true);
  return t;
}

/** Dark console panel with a glowing edge and scanlines. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, edge = 0x38e8ff): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(0x060b14, 0.88).fillRoundedRect(x, y, w, h, 16);
  g.lineStyle(2, edge, 0.7).strokeRoundedRect(x, y, w, h, 16);
  g.lineStyle(1, 0xffffff, 0.04);
  for (let yy = y + 6; yy < y + h - 4; yy += 5) g.lineBetween(x + 6, yy, x + w - 6, yy);
  return g;
}

/** EXP and Alien Tech in the top-right corner. Call `refresh()` after spending. */
export class CurrencyBadge {
  private readonly label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, private readonly profile: Profile) {
    this.label = text(scene, scene.scale.width - 40, 40, '', 28, COLORS.warn).setOrigin(1, 0).setAlign('right');
    this.refresh();
  }

  refresh(): void {
    this.label.setText(`${this.profile.exp.toLocaleString('en-US')} EXP\n◆ ${this.profile.tech} ALIEN TECH`);
  }
}

/** Short message under the title that fades out (purchase results, errors). */
export class Toast {
  private readonly label: Phaser.GameObjects.Text;

  constructor(private readonly scene: Phaser.Scene, y = 140) {
    this.label = text(scene, scene.scale.width / 2, y, '', 26, COLORS.comm).setOrigin(0.5).setDepth(100).setAlpha(0);
  }

  show(msg: string, good = true): void {
    if (good) sfx.uiConfirm();
    else sfx.uiDeny();
    this.label.setText(msg).setColor(good ? COLORS.comm : '#ff7a7a').setAlpha(1);
    this.scene.tweens.killTweensOf(this.label);
    this.scene.tweens.add({ targets: this.label, alpha: 0, delay: 1600, duration: 500 });
  }
}

/** Opens blast doors over a freshly started screen. */
export function openDoors(scene: Phaser.Scene): void {
  new Doors(scene, 1000).open(520, 80);
  sfx.doorOpen();
}

/** Slams the doors shut, then starts `key` (which opens them again). */
export function goTo(scene: Phaser.Scene, key: string, data: object): void {
  scene.input.enabled = false;
  new Doors(scene, 1000).close(360, () => {
    sfx.doorSlam();
    scene.scene.start(key, data);
  });
}

/** Restart the scene on resize so absolute layouts stay correct (menus only). */
export function restartOnResize(scene: Phaser.Scene, data: object): void {
  const onResize = () => scene.scene.restart(data);
  scene.scale.once('resize', onResize);
  scene.events.once('shutdown', () => scene.scale.off('resize', onResize));
}
