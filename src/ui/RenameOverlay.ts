/**
 * On-screen keyboard for naming a ship or the pilot. Built in-game (no browser prompt):
 * works the same in every WebView and only ever produces allowed characters.
 */
import Phaser from 'phaser';
import { COLORS, FONT } from '../config/display';
import { NAME_MAX } from '../config/economy';
import { MetalButton } from './MetalButton';
import { panel } from './screen';

const ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM'];

export class RenameOverlay {
  private readonly root: Phaser.GameObjects.Container;
  private value: string;
  private readonly field: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, current: string, onDone: (name: string | null) => void, labels: { title?: string; cancel?: string; /** How dark the screen behind gets, 0..1. */ dim?: number } = {}) {
    const { width, height } = scene.scale;
    this.value = current;
    const w = 1180;
    const h = 700;
    const dim = scene.add.rectangle(0, 0, width * 2, height * 2, 0x000000, labels.dim ?? 0.7).setInteractive();
    const bg = panel(scene, -w / 2, -h / 2, w, h);
    const head = scene.add.text(0, -h / 2 + 50, labels.title ?? 'RENAME SHIP', { fontFamily: FONT, fontSize: '36px', color: COLORS.uiText }).setOrigin(0.5);
    this.field = scene.add.text(0, -h / 2 + 130, '', { fontFamily: FONT, fontSize: '54px', color: '#7dffb0' }).setOrigin(0.5);
    const items: Phaser.GameObjects.GameObject[] = [dim, bg, head, this.field];

    const key = 92;
    ROWS.forEach((row, r) => {
      const y = -h / 2 + 240 + r * (key + 10);
      const x0 = -((row.length - 1) * (key + 10)) / 2;
      [...row].forEach((ch, i) => {
        items.push(new MetalButton(scene, x0 + i * (key + 10), y, ch, () => this.type(ch), { width: key, height: key - 8, fontSize: 32 }));
      });
    });
    const by = h / 2 - 70;
    items.push(
      new MetalButton(scene, -400, by, 'SPACE', () => this.type(' '), { width: 240, height: 76, fontSize: 24 }),
      new MetalButton(scene, -130, by, 'DELETE', () => this.erase(), { width: 240, height: 76, fontSize: 24, accent: 0xff9a3c }),
      new MetalButton(scene, 140, by, labels.cancel ?? 'CANCEL', () => close(null), { width: 240, height: 76, fontSize: 24, accent: 0x44556a }),
      new MetalButton(scene, 410, by, 'SAVE', () => close(this.value), { width: 240, height: 76, fontSize: 24, accent: 0x3dffc5 }),
    );
    this.root = scene.add.container(width / 2, height / 2, items).setDepth(500);
    const close = (name: string | null) => {
      this.root.destroy();
      onDone(name);
    };
    this.render();
  }

  private type(ch: string): void {
    if (this.value.length >= NAME_MAX) return;
    if (ch === ' ' && (this.value.length === 0 || this.value.endsWith(' '))) return;
    this.value += ch;
    this.render();
  }

  private erase(): void {
    this.value = this.value.slice(0, -1);
    this.render();
  }

  private render(): void {
    this.field.setText(`${this.value}_`);
  }
}
