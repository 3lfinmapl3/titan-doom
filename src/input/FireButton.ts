/**
 * Right-hand FIRE button. Hold to keep firing; keep holding to charge the
 * heavy shot (ring fills), release when full to fire it. Multi-touch safe:
 * tracks its own pointer so the joystick thumb never interferes.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import type { ControlIntent } from '../sim/types';
import type { IntentSource } from './InputHub';

const RADIUS = 110;

/** What the button shows about the player's heavy shot. */
export interface ChargeState {
  charge: number;
  cooldown: number;
  /** Seconds the guns are switched off by a special. */
  offline: number;
  name: string;
}

export class FireButton implements IntentSource {
  private readonly root: Phaser.GameObjects.Container;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly heavyLabel: Phaser.GameObjects.Text;
  private pointerId: number | null = null;
  private enabled = true;
  private homeX = 0;

  constructor(private readonly scene: Phaser.Scene, depth: number, private readonly charge: () => ChargeState) {
    this.ring = scene.add.graphics();
    const label = scene.add.text(0, -6, 'FIRE', { fontFamily: FONT, fontSize: '34px', color: '#ffe9d0' }).setOrigin(0.5);
    this.heavyLabel = scene.add.text(0, 30, '', { fontFamily: FONT, fontSize: '14px', color: '#ffcf9a' }).setOrigin(0.5);
    this.root = scene.add.container(0, 0, [this.ring, label, this.heavyLabel]).setDepth(depth);

    // Generous hit area: 30% larger than the drawn button.
    this.root.setInteractive(new Phaser.Geom.Circle(0, 0, RADIUS * 1.3), Phaser.Geom.Circle.Contains);
    this.root.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.enabled) this.pointerId = p.id;
    });
    scene.input.on('pointerup', this.release, this);
    scene.input.on('pointerupoutside', this.release, this);
    scene.events.once('shutdown', () => {
      scene.input.off('pointerup', this.release, this);
      scene.input.off('pointerupoutside', this.release, this);
    });
  }

  /** Story missions hand the trigger over late: `false` hides it, `true` slides it in from the edge. */
  setEnabled(on: boolean): void {
    if (on === this.enabled) return;
    this.enabled = on;
    this.pointerId = null;
    this.scene.tweens.killTweensOf(this.root);
    if (!on) {
      this.scene.tweens.add({ targets: this.root, alpha: 0, duration: 250 });
      return;
    }
    const x = this.homeX;
    this.scene.tweens.add({ targets: this.root, x: { from: x + 460, to: x }, alpha: { from: 0, to: 1 }, duration: 700, ease: 'Cubic.easeOut' });
  }

  get x(): number {
    return this.root.x;
  }

  get y(): number {
    return this.root.y;
  }

  layout(width: number, height: number): void {
    this.homeX = width - Math.max(230, width * 0.11);
    this.root.setPosition(this.homeX, height - 230);
  }

  read(): Partial<ControlIntent> | null {
    return this.pointerId !== null ? { fire: true } : null;
  }

  /** Redraw: pressed state and the heavy-shot charge ring. */
  update(t: number): void {
    const pressed = this.pointerId !== null;
    const c = this.charge();
    const g = this.ring;
    g.clear();
    g.fillStyle(pressed ? 0x8a2a12 : 0x3a1408, pressed ? 0.9 : 0.7).fillCircle(0, 0, RADIUS);
    g.lineStyle(6, pressed ? 0xffc27a : 0xff7a3c, 1).strokeCircle(0, 0, RADIUS);
    if (c.offline > 0) {
      this.heavyLabel.setText(`GUNS OFFLINE ${Math.ceil(c.offline)}s`).setColor('#ff8a96');
    } else if (c.cooldown > 0) {
      this.heavyLabel.setText(`${c.name.toUpperCase()} ${Math.ceil(c.cooldown)}s`).setColor('#a08870');
    } else if (c.charge >= 1) {
      this.heavyLabel.setText('RELEASE!').setColor('#ffffff');
      g.lineStyle(10, 0xffffff, 0.6 + 0.4 * Math.sin(t * 20)).strokeCircle(0, 0, RADIUS + 12);
    } else {
      this.heavyLabel.setText(c.name.toUpperCase()).setColor('#ffcf9a');
    }
    if (c.charge > 0 && c.charge < 1) {
      g.lineStyle(10, 0xffe066, 0.95);
      g.beginPath();
      g.arc(0, 0, RADIUS + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c.charge);
      g.strokePath();
    }
  }

  private release(p: Phaser.Input.Pointer): void {
    if (p.id === this.pointerId) this.pointerId = null;
  }
}
