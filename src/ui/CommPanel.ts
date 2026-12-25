/**
 * The comms panel (the painted radio console): messages type out letter by letter like a ship's comms
 * display, framed by the painted comms console. Slides out of view after
 * IDLE_HIDE seconds with nothing new.
 */
import Phaser from 'phaser';
import { COLORS, FONT } from '../config/display';
import { speak } from '../audio/sounds';
import type { Voice } from '../story/cast';
import { TEX } from '../render/textures';

const CHARS_PER_SECOND = 38;
const IDLE_HIDE = 5;
/** Console art size on screen, and the opening in its frame (fractions of the art, measured in comm_panel.png). */
const WIDTH = 780;
const HEIGHT = Math.round((WIDTH * 432) / 1400);
const WIN = { x0: 76 / 1400, x1: 1130 / 1400, y0: 156 / 432, y1: 355 / 432 };
/** The glass is larger than the opening and runs on behind the metal, so no gap can show. */
const TUCK = 8;
const WIN_W = (WIN.x1 - WIN.x0) * WIDTH;
const WIN_H = (WIN.y1 - WIN.y0) * HEIGHT;
const WIN_CX = ((WIN.x0 + WIN.x1) / 2 - 0.5) * WIDTH;
const WIN_CY = ((WIN.y0 + WIN.y1) / 2 - 0.5) * HEIGHT;

export class CommPanel {
  private readonly root: Phaser.GameObjects.Container;
  private readonly label: Phaser.GameObjects.Text;
  private readonly frame: Phaser.GameObjects.Graphics;
  private queue: { text: string; alert: boolean }[] = [];
  private current = '';
  private shown = 0;
  private idle = 0;
  private visible = false;
  /** Message that stays up until released. */
  private held: string | null = null;
  private clock = 0;
  private x = 0;
  private y = 0;

  /** `voice`: the sound of its text typing out; silent without one (battles are loud enough). */
  constructor(private readonly scene: Phaser.Scene, depth: number, private readonly voice: Voice | null = null) {
    this.frame = scene.add.graphics();
    const art = scene.add.image(0, 0, TEX.commPanel).setDisplaySize(WIDTH, HEIGHT);
    this.label = scene.add.text(WIN_CX - WIN_W / 2 + 56, WIN_CY, '', {
      fontFamily: FONT, fontSize: '21px', color: COLORS.comm, wordWrap: { width: WIN_W - 80 }, lineSpacing: 4,
    }).setOrigin(0, 0.5);
    const tag = scene.add.text(WIN_CX - WIN_W / 2 + 24, WIN_CY, '◉', { fontFamily: FONT, fontSize: '22px', color: COLORS.comm }).setOrigin(0, 0.5);
    this.root = scene.add.container(0, -HEIGHT, [this.frame, art, tag, this.label]).setDepth(depth);
    this.drawFrame(false);
  }

  layout(width: number): void {
    this.x = width / 2;
    this.y = HEIGHT / 2 - 18;
    this.root.setPosition(this.x, this.visible ? this.y : -HEIGHT);
  }

  say(text: string, alert: boolean): void {
    this.queue.push({ text, alert });
    // Drop stale messages if they pile up.
    if (this.queue.length > 3) this.queue.shift();
  }

  /** Slides out of view now instead of after a while. */
  dismiss(): void {
    this.queue = [];
    this.current = '';
    this.shown = 0;
    if (this.visible) this.hide();
  }

  /** Keeps `text` on screen, with running dots, until called with null. Everything else waits. */
  hold(text: string | null): void {
    if (text === this.held) return;
    this.held = text;
    if (text === null) {
      this.current = '';
      this.shown = 0;
      this.label.setText('');
      if (this.visible) this.hide();
      return;
    }
    this.current = text;
    this.shown = 0;
    this.label.setColor(COLORS.warn);
    this.drawFrame(true);
    this.show();
  }

  update(dt: number): void {
    this.clock += dt;
    if (this.shown < this.current.length) {
      const from = Math.floor(this.shown);
      this.shown = Math.min(this.current.length, this.shown + CHARS_PER_SECOND * dt);
      if (this.voice) for (let i = from; i < Math.floor(this.shown); i++) speak(this.voice, this.current, i);
      this.label.setText(this.current.slice(0, Math.floor(this.shown)) + (Math.floor(this.shown * 2) % 2 ? '_' : ''));
      this.idle = 0;
      return;
    }

    if (this.held !== null) {
      this.label.setText(this.held + '.'.repeat(1 + (Math.floor(this.clock * 2.5) % 3)));
      return;
    }

    const next = this.queue.shift();
    if (next) {
      this.current = next.text;
      this.shown = 0;
      this.label.setColor(next.alert ? COLORS.warn : COLORS.comm);
      this.drawFrame(next.alert);
      this.show();
      return;
    }

    this.idle += dt;
    if (this.visible && this.idle > IDLE_HIDE) this.hide();
  }

  private show(): void {
    if (this.visible) return;
    this.visible = true;
    this.scene.tweens.killTweensOf(this.root);
    this.scene.tweens.add({ targets: this.root, y: this.y, duration: 260, ease: 'Back.easeOut' });
  }

  private hide(): void {
    this.visible = false;
    this.scene.tweens.killTweensOf(this.root);
    this.scene.tweens.add({ targets: this.root, y: -HEIGHT, duration: 320, ease: 'Cubic.easeIn' });
  }

  /** Dark glass behind the console's screen, tinted amber for alerts. */
  private drawFrame(alert: boolean): void {
    const c = alert ? 0xffcf3c : 0x7dffb0;
    const g = this.frame;
    g.clear();
    const w = WIN_W + TUCK * 2;
    const h = WIN_H + TUCK * 2;
    g.fillStyle(0x020a08, 0.94).fillRect(WIN_CX - w / 2, WIN_CY - h / 2, w, h);
    g.lineStyle(1, c, 0.08);
    for (let y = WIN_CY - h / 2 + 3; y < WIN_CY + h / 2; y += 4) g.lineBetween(WIN_CX - w / 2, y, WIN_CX + w / 2, y);
  }
}
