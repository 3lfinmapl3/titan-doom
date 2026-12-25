/**
 * Left-hand virtual joystick.
 *
 * - Idle: clearly visible at its home spot in the bottom-left corner.
 * - Touched: jumps to the thumb, fades almost fully transparent so it never
 *   hides the action, and tracks the drag.
 * - Released: drifts back home and becomes visible again.
 *
 * Any touch in the left zone of the screen grabs it, so the player never has
 * to hit a small target. See docs/modules/INPUT.md.
 */
import Phaser from 'phaser';
import type { ControlIntent } from '../sim/types';
import type { IntentSource } from './InputHub';

const BASE_RADIUS = 120;
const KNOB_RADIUS = 52;
const DEAD_ZONE = 0.12;
const IDLE_ALPHA = 0.9;
const ACTIVE_ALPHA = 0.2;
/** Share of the screen width (from the left) that grabs the joystick. */
const ZONE_WIDTH = 0.45;

export class VirtualJoystick implements IntentSource {
  private readonly base: Phaser.GameObjects.Graphics;
  private readonly knob: Phaser.GameObjects.Graphics;
  private pointerId: number | null = null;
  private home = new Phaser.Math.Vector2();
  private center = new Phaser.Math.Vector2();
  private vec = new Phaser.Math.Vector2();

  constructor(private readonly scene: Phaser.Scene, depth: number) {
    this.base = scene.add.graphics().setDepth(depth);
    this.knob = scene.add.graphics().setDepth(depth + 1);
    this.draw();
    this.setAlpha(IDLE_ALPHA);

    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
    scene.events.once('shutdown', () => this.destroy());
  }

  /** Re-anchor after the screen size changes. */
  layout(width: number, height: number): void {
    this.home.set(Math.max(230, width * 0.11), height - 230);
    if (this.pointerId === null && this.enabled) this.moveTo(this.home.x, this.home.y);
    this.zoneWidth = width * ZONE_WIDTH;
  }

  private zoneWidth = 800;
  private enabled = true;

  read(): Partial<ControlIntent> | null {
    if (this.pointerId === null) return null;
    const len = this.vec.length();
    if (len < DEAD_ZONE) return { moveX: 0, moveY: 0 };
    // Re-map so movement starts smoothly just outside the dead zone.
    const scaled = (len - DEAD_ZONE) / (1 - DEAD_ZONE);
    return { moveX: (this.vec.x / len) * scaled, moveY: (this.vec.y / len) * scaled };
  }

  /** True while a thumb is on the stick; other controls ignore that pointer. */
  owns(pointer: Phaser.Input.Pointer): boolean {
    return pointer.id === this.pointerId;
  }

  /** Story missions hand the stick over late: `false` hides it, `true` slides it in from the edge. */
  setEnabled(on: boolean): void {
    if (on === this.enabled) return;
    this.enabled = on;
    this.pointerId = null;
    this.vec.set(0, 0);
    this.scene.tweens.killTweensOf([this.base, this.knob]);
    if (!on) {
      this.scene.tweens.add({ targets: [this.base, this.knob], alpha: 0, duration: 250 });
      return;
    }
    this.moveTo(this.home.x, this.home.y);
    this.scene.tweens.add({ targets: [this.base, this.knob], x: { from: this.home.x - 460, to: this.home.x }, alpha: { from: 0, to: IDLE_ALPHA }, duration: 700, ease: 'Cubic.easeOut' });
  }

  /** Where the stick rests, for pointers and hints. */
  get rest(): { x: number; y: number } {
    return { x: this.home.x, y: this.home.y };
  }

  private onDown(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (!this.enabled || this.pointerId !== null || pointer.x > this.zoneWidth || over.length > 0) return;
    this.pointerId = pointer.id;
    this.scene.tweens.killTweensOf([this.base, this.knob]);
    this.moveTo(pointer.x, pointer.y);
    this.vec.set(0, 0);
    this.setAlpha(ACTIVE_ALPHA);
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.pointerId) return;
    this.vec.set(pointer.x - this.center.x, pointer.y - this.center.y).scale(1 / BASE_RADIUS);
    if (this.vec.length() > 1) this.vec.normalize();
    this.knob.setPosition(this.center.x + this.vec.x * BASE_RADIUS, this.center.y + this.vec.y * BASE_RADIUS);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.pointerId) return;
    this.pointerId = null;
    this.vec.set(0, 0);
    this.center.copy(this.home);
    this.scene.tweens.add({
      targets: [this.base, this.knob],
      x: this.home.x,
      y: this.home.y,
      alpha: IDLE_ALPHA,
      duration: 220,
      ease: 'Cubic.easeOut',
    });
  }

  private moveTo(x: number, y: number): void {
    this.center.set(x, y);
    this.base.setPosition(x, y);
    this.knob.setPosition(x, y);
  }

  private setAlpha(a: number): void {
    this.base.setAlpha(a);
    this.knob.setAlpha(a);
  }

  private draw(): void {
    const g = this.base;
    g.fillStyle(0x0a1830, 0.55).fillCircle(0, 0, BASE_RADIUS);
    g.lineStyle(4, 0x7fd8ff, 0.8).strokeCircle(0, 0, BASE_RADIUS);
    g.lineStyle(2, 0x7fd8ff, 0.35).strokeCircle(0, 0, BASE_RADIUS * 0.62);
    // Direction ticks.
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.lineStyle(4, 0x7fd8ff, 0.7);
      g.lineBetween(Math.cos(a) * (BASE_RADIUS - 22), Math.sin(a) * (BASE_RADIUS - 22), Math.cos(a) * (BASE_RADIUS - 8), Math.sin(a) * (BASE_RADIUS - 8));
    }
    const k = this.knob;
    k.fillStyle(0x1d4a73, 0.95).fillCircle(0, 0, KNOB_RADIUS);
    k.lineStyle(4, 0xbfeaff, 1).strokeCircle(0, 0, KNOB_RADIUS);
    k.fillStyle(0xbfeaff, 0.5).fillCircle(0, 0, KNOB_RADIUS * 0.35);
  }

  private destroy(): void {
    this.scene.input.off('pointerdown', this.onDown, this);
    this.scene.input.off('pointermove', this.onMove, this);
    this.scene.input.off('pointerup', this.onUp, this);
    this.scene.input.off('pointerupoutside', this.onUp, this);
  }
}
