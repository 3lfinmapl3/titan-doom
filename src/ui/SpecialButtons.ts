/**
 * The player's specials, on an arc around the FIRE button within reach of the
 * same thumb. Each shows its icon; while cooling down, the seconds left and a
 * ring that fills up. When the hull runs low, the ready ones call for attention. Keys 1-4 do the same on a keyboard.
 */
import Phaser from 'phaser';
import { specialReady, uiDeny } from '../audio/sounds';
import { COLORS, FONT } from '../config/display';
import { LOADOUT_SIZE, specialById, type SpecialDef } from '../config/specials';
import type { World } from '../sim/World';
import { drawSpecialIcon } from './specialIcons';

const R = 46;
/** Distance from the middle of FIRE, and where on the arc each slot sits (radians). */
const ARC = 182;
const ANGLES = [Math.PI * 1.25, Math.PI * 1.5, Math.PI * 1.75, 0];

/** Below this share of the hull, whatever could help is made hard to miss. */
export const HURRY = 0.45;

/** Rings running outwards from a button. */
export function urge(g: Phaser.GameObjects.Graphics, r: number, t: number): void {
  for (const shift of [0, 0.5]) {
    const k = (t * 1.3 + shift) % 1;
    g.lineStyle(5, 0xffc21a, 0.85 * (1 - k)).strokeCircle(0, 0, r + 4 + k * 24);
  }
}

interface Slot {
  root: Phaser.GameObjects.Container;
  g: Phaser.GameObjects.Graphics;
  seconds: Phaser.GameObjects.Text;
  def: SpecialDef;
  ready: boolean;
}

export class SpecialButtons {
  private slots: Slot[] = [];
  private shown = '';
  private x = 0;
  private y = 0;
  private readonly name: Phaser.GameObjects.Text;

  constructor(private readonly scene: Phaser.Scene, private readonly world: World, private readonly depth: number) {
    this.name = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '20px', color: COLORS.uiText }).setOrigin(0.5).setDepth(depth + 1).setAlpha(0);
    for (let i = 0; i < LOADOUT_SIZE; i++) scene.input.keyboard?.on(`keydown-${['ONE', 'TWO', 'THREE', 'FOUR'][i]}`, () => this.press(i));
  }

  /** `x, y` is the middle of the FIRE button. */
  layout(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.name.setPosition(x, y - 246);
    this.slots.forEach((s, i) => s.root.setPosition(x + Math.cos(ANGLES[i]!) * ARC, y + Math.sin(ANGLES[i]!) * ARC));
  }

  update(t: number): void {
    const p = this.world.player;
    // Another ship means other specials.
    const key = `${p.id}|${p.specials.map((s) => s.id).join()}`;
    if (key !== this.shown) {
      this.shown = key;
      this.rebuild();
    }
    const usable = p.status === 'active' && this.world.level.phase === 'combat';
    const hurry = usable && p.hull < p.maxHull * HURRY;
    this.slots.forEach((slot, i) => {
      const left = p.specials[i]?.left ?? 0;
      if (left <= 0 && !slot.ready) {
        specialReady();
        this.scene.tweens.add({ targets: slot.root, scale: { from: 1.22, to: 1 }, duration: 320, ease: 'Back.easeOut' });
      }
      slot.ready = left <= 0;
      this.draw(slot, left, usable, t);
      if (hurry && slot.ready) urge(slot.g, R, t);
    });
  }

  private rebuild(): void {
    this.slots.forEach((s) => s.root.destroy());
    this.slots = this.world.player.specials.slice(0, LOADOUT_SIZE).flatMap((sp, i) => {
      const def = specialById(sp.id);
      if (!def) return [];
      const g = this.scene.add.graphics();
      const seconds = this.scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '28px', color: '#ffffff' }).setOrigin(0.5);
      const root = this.scene.add.container(0, 0, [g, seconds]).setDepth(this.depth + 1);
      root.setInteractive(new Phaser.Geom.Circle(0, 0, R * 1.2), Phaser.Geom.Circle.Contains);
      root.on('pointerdown', () => this.press(i));
      return [{ root, g, seconds, def, ready: sp.left <= 0 }];
    });
    this.layout(this.x, this.y);
  }

  private press(i: number): void {
    const slot = this.slots[i];
    if (!slot) return;
    if (!this.world.useSpecial(i)) {
      uiDeny();
      return;
    }
    this.name.setText(slot.def.name.toUpperCase()).setAlpha(1);
    this.scene.tweens.killTweensOf(this.name);
    this.scene.tweens.add({ targets: this.name, alpha: 0, delay: 1100, duration: 400 });
  }

  private draw(slot: Slot, left: number, usable: boolean, t: number): void {
    const { g, def, seconds } = slot;
    const color = this.world.player.def.color;
    const ready = left <= 0;
    g.clear();
    g.fillStyle(0x08121e, 0.78).fillCircle(0, 0, R);
    g.lineStyle(3, ready ? color : 0x2a4a6a, ready ? 0.75 + 0.2 * Math.sin(t * 3) : 1).strokeCircle(0, 0, R);
    drawSpecialIcon(g, def.icon, 0, 0, R * 0.56, ready ? color : 0x7f9bbd, ready ? 1 : 0.22);
    if (!ready) {
      g.lineStyle(6, color, 0.75);
      g.beginPath();
      g.arc(0, 0, R + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - left / def.cooldown));
      g.strokePath();
    }
    seconds.setText(ready ? '' : `${Math.ceil(left)}`);
    slot.root.setAlpha(usable ? 1 : 0.45);
  }
}
