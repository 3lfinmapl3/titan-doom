/**
 * Parts drawn as light on a hologram panel: buttons made of glowing text and
 * list tiles. Metal has no place on a projection, so nothing here is opaque.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { holoOff, uiClick, uiDeny } from '../audio/sounds';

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
  /** Sells something the player can afford: burns gold and breathes. */
  buy?: boolean;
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
    if (opts.buy) {
      this.label.setColor('#ffe9a8').setShadow(0, 0, '#ffae00', 18, false, true);
      const breath = scene.tweens.add({ targets: this, scale: { from: 1, to: 1.025 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.once(Phaser.GameObjects.Events.DESTROY, () => breath.remove());
    }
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
    const b = (this.opts.buy ? 1.9 : this.opts.primary ? 1.3 : 1) * boost;
    const g = this.frame;
    const light = this.opts.buy ? 0xffc21a : HOLO.light;
    g.clear();
    g.fillStyle(light, Math.min(1, pressed ? 0.24 : 0.055 * b)).fillRect(-w / 2, -h / 2, w, h);
    for (const [line, alpha] of [[14, 0.05], [8, 0.09], [4, 0.16], [1.5, 0.7]] as const) {
      g.lineStyle(line, light, Math.min(1, alpha * b * (pressed ? 1.4 : 1))).strokeRect(-w / 2, -h / 2, w, h);
    }
  }
}

/** Brightness and sideways jump of each step while a projection loses power. */
const DYING: readonly (readonly [alpha: number, shift: number])[] = [[0.35, 6], [0.95, -4], [0.2, -12], [0.8, 9], [0.45, -5], [1, 0], [0.15, 14], [0.7, 0]];

function deafen(o: Phaser.GameObjects.GameObject): void {
  if (o.input) o.disableInteractive();
  if (o instanceof Phaser.GameObjects.Container) o.list.forEach(deafen);
}

/**
 * Closes a hologram: it flickers and tears, collapses into a bright line, and
 * the line shrinks away. Buttons stop working at once. `done` runs when it is gone.
 */
export function holoCollapse(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, done: () => void): void {
  deafen(panel);
  holoOff();
  scene.tweens.killTweensOf(panel);
  const x = panel.x;
  const kx = panel.scaleX;
  const ky = panel.scaleY;
  const line = scene.add.rectangle(x, panel.y, panel.getBounds().width * 0.9, 5, 0xd8f8ff, 1)
    .setDepth(panel.depth + 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
  let at = 0;
  for (const [alpha, shift] of DYING) {
    scene.time.delayedCall(at, () => {
      if (panel.active) panel.setAlpha(alpha).setX(x + shift * kx).setScale(kx * (1 + Math.abs(shift) * 0.0012), ky * (1 - Math.abs(shift) * 0.002));
    });
    at += 26 + Math.random() * 26;
  }
  scene.tweens.add({ targets: panel, scaleY: ky * 0.012, duration: 170, delay: at, ease: 'Cubic.easeIn', onStart: () => panel.setX(x).setScale(kx, ky).setAlpha(0.9) });
  scene.tweens.add({ targets: line, alpha: 1, duration: 90, delay: at + 90 });
  scene.tweens.add({ targets: panel, scaleX: 0, alpha: 0, duration: 150, delay: at + 175, ease: 'Cubic.easeIn' });
  scene.tweens.add({
    targets: line, scaleX: 0, duration: 190, delay: at + 185, ease: 'Cubic.easeIn',
    onComplete: () => {
      line.destroy();
      if (!panel.active) return;
      panel.setPosition(x, panel.y).setScale(kx, ky).setAlpha(0);
      done();
    },
  });
}

/** Opens a hologram: a line of light that unfolds and settles with a flicker. */
export function holoOpen(scene: Phaser.Scene, panel: Phaser.GameObjects.Container): void {
  const ky = panel.scaleY;
  panel.setAlpha(0.4).setScale(panel.scaleX, ky * 0.02);
  scene.tweens.add({ targets: panel, scaleY: ky, duration: 200, ease: 'Cubic.easeOut' });
  scene.tweens.add({ targets: panel, alpha: { from: 0.4, to: 1 }, duration: 60, delay: 120, repeat: 2, repeatDelay: 30 });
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
