/**
 * Parts drawn as light on a hologram panel: buttons made of glowing text and
 * list tiles. Metal has no place on a projection, so nothing here is opaque.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { uiClick, uiDeny } from '../audio/sounds';

export const HOLO = {
  light: 0x4fd8ff,
  text: '#a9ecff',
  bright: '#e2faff',
  dim: '#6fb4c9',
} as const;

/** Average time between flickers; each button drifts around it on its own. */
const FLICKER_MS = 3000;
/** Brightness steps of one flicker. */
const FLICKER = [0.62, 0.95, 0.74, 1];

export interface HoloButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  /** False: dimmed, and pressing it only sounds the error. */
  enabled?: boolean;
  /** The main action on the panel burns a little brighter. */
  primary?: boolean;
  /** Sound for the press, in place of the normal click. */
  sound?: () => void;
}

export class HoloButton extends Phaser.GameObjects.Container {
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private timer: Phaser.Time.TimerEvent | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, onClick: () => void, private readonly opts: HoloButtonOptions = {}) {
    super(scene, x, y);
    const enabled = opts.enabled ?? true;
    this.setSize(opts.width ?? 420, opts.height ?? 70);
    this.frame = scene.add.graphics();
    this.label = scene.add.text(0, 0, text, {
      fontFamily: FONT, fontSize: `${opts.fontSize ?? 26}px`, color: opts.primary ? HOLO.bright : HOLO.text,
    }).setOrigin(0.5);
    this.label.setShadow(0, 0, '#38c8ff', opts.primary ? 16 : 11, false, true);
    this.label.setScale(Math.min(1, (this.width - 36) / Math.max(1, this.label.width)));
    this.add([this.frame, this.label]);
    this.draw(false);
    scene.add.existing(this);
    if (!enabled) {
      this.setAlpha(0.38).setInteractive();
      this.on('pointerup', uiDeny);
      return;
    }
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => this.draw(true));
    this.on('pointerover', () => this.draw(false, 1.35));
    this.on('pointerout', () => this.draw(false));
    this.on('pointerup', () => {
      this.draw(false);
      (opts.sound ?? uiClick)();
      onClick();
    });
    this.waitForFlicker();
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.timer?.remove());
  }

  private waitForFlicker(): void {
    this.timer = this.scene.time.delayedCall(FLICKER_MS * (0.7 + Math.random() * 0.6), () => this.flicker(0));
  }

  private flicker(step: number): void {
    if (!this.active) return;
    const level = FLICKER[step];
    if (level === undefined) {
      this.waitForFlicker();
      return;
    }
    this.frame.setAlpha(level);
    this.label.setAlpha(0.35 + level * 0.65);
    this.timer = this.scene.time.delayedCall(35 + Math.random() * 45, () => this.flicker(step + 1));
  }

  /** Outline and its halo: a few soft strokes under one thin bright one. */
  private draw(pressed: boolean, boost = 1): void {
    const w = this.width;
    const h = this.height;
    const b = (this.opts.primary ? 1.3 : 1) * boost;
    const g = this.frame;
    g.clear();
    g.fillStyle(HOLO.light, Math.min(1, pressed ? 0.24 : 0.055 * b)).fillRect(-w / 2, -h / 2, w, h);
    for (const [line, alpha] of [[14, 0.05], [8, 0.09], [4, 0.16], [1.5, 0.7]] as const) {
      g.lineStyle(line, HOLO.light, Math.min(1, alpha * b * (pressed ? 1.4 : 1))).strokeRect(-w / 2, -h / 2, w, h);
    }
  }
}

/** Draws a see-through list tile: faint fill, hairline edge and lit corners. */
export function drawHoloTile(g: Phaser.GameObjects.Graphics, w: number, h: number, chosen: boolean): void {
  const x = -w / 2;
  const y = -h / 2;
  g.fillStyle(HOLO.light, chosen ? 0.17 : 0.05).fillRect(x, y, w, h);
  g.lineStyle(1, HOLO.light, chosen ? 0.16 : 0.07);
  for (let yy = y + 4; yy < y + h; yy += 6) g.lineBetween(x, yy, x + w, yy);
  if (chosen) g.lineStyle(8, HOLO.light, 0.14).strokeRect(x, y, w, h);
  g.lineStyle(1.5, HOLO.light, chosen ? 0.9 : 0.28).strokeRect(x, y, w, h);
  g.lineStyle(3, HOLO.light, chosen ? 1 : 0.6);
  const c = 18;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const cx = (sx * w) / 2;
      const cy = (sy * h) / 2;
      g.lineBetween(cx, cy, cx - sx * c, cy);
      g.lineBetween(cx, cy, cx, cy - sy * c);
    }
  }
}
