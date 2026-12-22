/**
 * Right-hand FIRE button. Hold to keep firing. Multi-touch safe: tracks its
 * own pointer so the joystick thumb never interferes.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import type { ControlIntent } from '../sim/types';
import type { IntentSource } from './InputHub';

const RADIUS = 110;

export class FireButton implements IntentSource {
  private readonly root: Phaser.GameObjects.Container;
  private readonly ring: Phaser.GameObjects.Graphics;
  private pointerId: number | null = null;

  constructor(private readonly scene: Phaser.Scene, depth: number) {
    this.ring = scene.add.graphics();
    const label = scene.add.text(0, 0, 'FIRE', { fontFamily: FONT, fontSize: '34px', color: '#ffe9d0' }).setOrigin(0.5);
    this.root = scene.add.container(0, 0, [this.ring, label]).setDepth(depth);
    this.draw(false);

    // Generous hit area: 30% larger than the drawn button.
    const hit = new Phaser.Geom.Circle(0, 0, RADIUS * 1.3);
    this.root.setInteractive(hit, Phaser.Geom.Circle.Contains);
    this.root.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointerId = p.id;
      this.draw(true);
    });
    scene.input.on('pointerup', this.release, this);
    scene.input.on('pointerupoutside', this.release, this);
    scene.events.once('shutdown', () => {
      scene.input.off('pointerup', this.release, this);
      scene.input.off('pointerupoutside', this.release, this);
    });
  }

  layout(width: number, height: number): void {
    this.root.setPosition(width - Math.max(230, width * 0.11), height - 230);
  }

  read(): Partial<ControlIntent> | null {
    return this.pointerId !== null ? { fire: true } : null;
  }

  private release(p: Phaser.Input.Pointer): void {
    if (p.id !== this.pointerId) return;
    this.pointerId = null;
    this.draw(false);
  }

  private draw(pressed: boolean): void {
    const g = this.ring;
    g.clear();
    g.fillStyle(pressed ? 0x8a2a12 : 0x3a1408, pressed ? 0.9 : 0.7).fillCircle(0, 0, RADIUS);
    g.lineStyle(6, pressed ? 0xffc27a : 0xff7a3c, 1).strokeCircle(0, 0, RADIUS);
    g.lineStyle(2, 0xffb070, 0.5).strokeCircle(0, 0, RADIUS - 16);
  }
}
