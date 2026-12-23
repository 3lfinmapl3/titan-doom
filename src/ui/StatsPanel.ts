/**
 * The pilot's stats on a ceiling-mounted display: medal on the left, readouts
 * on the right. It swings down from the top of the screen, powers up, and
 * types its lines out. Tapping it makes the display malfunction for a moment.
 *
 * Shown in the Menu, Fleet and Store, and during the pre-boss break.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { displayGlitch, displayOn } from '../audio/sounds';
import { TEX } from '../render/textures';
import { rankInfo, type RankRecord } from '../sim/director/rank';
import { makeMedal } from './Medal';
import { scramble, Typewriter } from './retroText';

/** Height / width of stats_panel.png, and its glass (fractions of the art). */
const ASPECT = 389 / 1200;
const GLASS = { x0: 0.021, x1: 0.979, y0: 0.305, y1: 0.945 };
const INK = '#8dffce';
const DIM = '#4f9d86';
const WARN = '#ffb347';

export interface StatLine {
  label: string;
  value: string;
  warn?: boolean;
}

export interface StatsPanelOptions {
  /** Centre x and resting top y. */
  x: number;
  y?: number;
  width: number;
  /** Milliseconds before it comes down. */
  delay?: number;
  depth?: number;
  rank: () => RankRecord;
  lines: () => StatLine[];
}

/** The rank readout every panel starts with. */
export function rankLine(r: RankRecord): StatLine {
  const label = rankInfo(r.index).label.toUpperCase();
  return r.review > 0 ? { label: 'RANK', value: `${label} · REVIEW ${r.review}`, warn: true } : { label: 'RANK', value: label };
}

export class StatsPanel {
  readonly height: number;
  private readonly root: Phaser.GameObjects.Container;
  private readonly glass: Phaser.GameObjects.Graphics;
  private readonly noise: Phaser.GameObjects.Graphics;
  private readonly labels: Phaser.GameObjects.Text[];
  private readonly values: Phaser.GameObjects.Text[];
  private readonly typer: Typewriter;
  private medal: Phaser.GameObjects.Container | null = null;
  private medalRank = NaN;
  private live = false;
  private glitch: Phaser.Time.TimerEvent | null = null;
  private readonly rect: Phaser.Geom.Rectangle;
  private readonly restY: number;

  constructor(private readonly scene: Phaser.Scene, private readonly opts: StatsPanelOptions) {
    const w = opts.width;
    const h = (this.height = w * ASPECT);
    this.restY = opts.y ?? 0;
    this.typer = new Typewriter(scene);
    const r = (this.rect = new Phaser.Geom.Rectangle(GLASS.x0 * w - w / 2, GLASS.y0 * h, (GLASS.x1 - GLASS.x0) * w, (GLASS.y1 - GLASS.y0) * h));

    // Cables up to the ceiling, for panels that hang lower down.
    const cables = scene.add.graphics();
    if (this.restY > 0) cables.lineStyle(6, 0x20262c, 1).lineBetween(-8, 10, -8, -this.restY - h).lineBetween(8, 10, 8, -this.restY - h);
    this.glass = scene.add.graphics();
    this.noise = scene.add.graphics();
    const art = scene.add.image(0, 0, TEX.statsPanel).setOrigin(0.5, 0).setDisplaySize(w, h);

    const lines = opts.lines();
    const step = r.height / (lines.length + 0.35);
    const size = Math.min(step * 0.62, w * 0.036);
    const style = (color: string) => ({ fontFamily: FONT, fontSize: `${Math.round(size)}px`, color });
    const x0 = r.x + r.height * 1.12;
    const x1 = x0 + size * 5.4;
    const y = (i: number) => r.y + step * (i + 0.68);
    this.labels = lines.map((_, i) => scene.add.text(x0, y(i), '', style(DIM)).setOrigin(0, 0.5));
    this.values = lines.map((_, i) => scene.add.text(x1, y(i), '', style(INK)).setOrigin(0, 0.5));

    this.root = scene.add.container(opts.x, -h - 40, [cables, this.glass, art, ...this.labels, ...this.values, this.noise]).setDepth(opts.depth ?? 60);
    this.drawGlass(0);
    const zone = scene.add.zone(0, h / 2, w, h).setInteractive();
    zone.on('pointerdown', () => this.malfunction());
    this.root.add(zone);

    scene.tweens.add({ targets: this.root, y: this.restY, duration: 850, delay: opts.delay ?? 700, ease: 'Back.easeOut', easeParams: [0.9], onComplete: () => this.powerOn() });
    scene.events.once('shutdown', () => this.stop());
  }

  /** Updates the numbers after something was bought or earned. */
  refresh(): void {
    if (!this.live || this.glitch) return;
    this.showMedal();
    this.write(this.opts.lines());
  }

  /** Pulls the panel back up and removes it. */
  retract(): void {
    this.stop();
    this.live = false;
    this.scene.tweens.killTweensOf(this.root);
    this.scene.tweens.add({ targets: this.root, y: -this.height - 60, duration: 420, ease: 'Back.easeIn', onComplete: () => this.root.destroy() });
  }

  private stop(): void {
    this.typer.stop();
    this.glitch?.remove();
    this.glitch = null;
  }

  private powerOn(): void {
    if (!this.root.active) return;
    displayOn();
    this.live = true;
    this.drawGlass(1);
    this.showMedal();
    this.medal?.setAlpha(0);
    this.scene.tweens.add({ targets: this.medal, alpha: 1, duration: 350 });
    const lines = this.opts.lines();
    this.values.forEach((v, i) => v.setColor(lines[i]?.warn ? WARN : INK));
    this.typer.type(lines.flatMap((l, i) => [{ label: this.labels[i]!, text: l.label }, { label: this.values[i]!, text: l.value }]));
  }

  private write(lines: StatLine[], noise = 0): void {
    this.typer.stop();
    lines.forEach((l, i) => {
      this.labels[i]?.setText(noise ? scramble(l.label, noise) : l.label);
      this.values[i]?.setText(noise ? scramble(l.value, noise) : l.value).setColor(l.warn ? WARN : INK);
    });
  }

  /** Tapped: static, garbled text and dropouts, then a reboot. */
  private malfunction(): void {
    if (!this.live || this.glitch) return;
    displayGlitch();
    const r = this.rect;
    const lines = this.opts.lines();
    let tick = 0;
    this.glitch = this.scene.time.addEvent({
      delay: 45,
      repeat: 17,
      callback: () => {
        tick++;
        const dead = tick > 13;
        const on = !dead && Math.random() > 0.22;
        this.drawGlass(on ? 0.5 + Math.random() * 0.9 : 0.05);
        this.write(lines, 0.15 + 0.5 * Math.random());
        for (const t of [...this.labels, ...this.values]) t.setAlpha(on ? 0.4 + Math.random() * 0.6 : 0);
        this.medal?.setAlpha(on ? Math.random() : 0).setX(r.x + r.height * 0.55 + (Math.random() - 0.5) * 16);
        this.noise.clear();
        for (let i = 0; on && i < 9; i++) {
          const h = 1 + Math.random() * 7;
          this.noise.fillStyle(Math.random() < 0.3 ? 0xffffff : 0x4dffb8, 0.12 + Math.random() * 0.35)
            .fillRect(r.x + Math.random() * r.width * 0.5, r.y + Math.random() * (r.height - h), r.width * (0.2 + Math.random() * 0.3), h);
        }
        if (tick < 18) return;
        this.glitch = null;
        this.noise.clear();
        this.medal?.setX(r.x + r.height * 0.55);
        for (const t of [...this.labels, ...this.values]) t.setText('').setAlpha(1);
        this.scene.time.delayedCall(260, () => this.powerOn());
      },
    });
  }

  private showMedal(): void {
    const index = this.opts.rank().index;
    if (this.medal && this.medalRank === index) return;
    this.medal?.destroy();
    this.medalRank = index;
    const r = this.rect;
    this.medal = makeMedal(this.scene, index, r.height * 0.94).setPosition(r.x + r.height * 0.55, r.centerY);
    this.root.addAt(this.medal, 3);
  }

  /** Dark glass with scanlines; `power` 0..1+ is how brightly it glows. */
  private drawGlass(power: number): void {
    const r = this.rect;
    this.glass.clear();
    this.glass.fillStyle(0x03100e, 0.93).fillRect(r.x, r.y, r.width, r.height);
    if (power <= 0) return;
    this.glass.fillStyle(0x1fae86, 0.09 * power).fillRect(r.x, r.y, r.width, r.height);
    this.glass.lineStyle(1, 0x7dffd0, 0.07 * power);
    for (let y = r.y + 3; y < r.bottom; y += 4) this.glass.lineBetween(r.x, y, r.right, y);
    this.glass.lineStyle(2, 0x7dffd0, 0.22 * power).lineBetween(r.x + r.height * 1.05, r.y + 10, r.x + r.height * 1.05, r.bottom - 10);
  }
}
