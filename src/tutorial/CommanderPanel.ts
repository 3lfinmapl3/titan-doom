/**
 * The Commander on screen: portrait, name plate and a speech panel whose text
 * types out. Used by the menu tutorial (with a dimmed, input-blocking screen)
 * and in battle (small, non-blocking).
 */
import Phaser from 'phaser';
import { COLORS, FONT } from '../config/display';
import { radio, speak } from '../audio/sounds';
import { CAST } from '../story/cast';
import { TEX } from '../render/textures';
import { MetalButton } from '../ui/MetalButton';
import { COMMANDER_NAME } from './steps';

const TYPE_RATE = 55;

export interface CommanderOptions {
  /** Where the panel's centre sits. */
  x: number;
  y: number;
  width: number;
  /** Portrait height in pixels. */
  portrait: number;
  depth: number;
  /** Show a NEXT button that calls this. */
  onNext?: () => void;
  /** Show a SKIP TUTORIAL button that calls this. */
  onSkip?: () => void;
}

export class CommanderPanel {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Text;
  private full = '';
  private shown = 0;
  private readonly timer: Phaser.Time.TimerEvent;

  constructor(private readonly scene: Phaser.Scene, text: string, o: CommanderOptions) {
    const h = Math.max(o.portrait * 0.62, 150);
    const panelX = o.portrait * 0.36;
    const w = o.width - o.portrait * 0.72;
    const g = scene.add.graphics();
    g.fillStyle(0x060b14, 0.95).fillRoundedRect(panelX - w / 2, -h / 2, w, h, 14);
    g.lineStyle(3, 0xd63a3a, 0.85).strokeRoundedRect(panelX - w / 2, -h / 2, w, h, 14);
    g.fillStyle(0xd63a3a, 0.9).fillRoundedRect(panelX - w / 2 + 18, -h / 2 - 16, 300, 32, 8);
    const name = scene.add.text(panelX - w / 2 + 30, -h / 2, COMMANDER_NAME, { fontFamily: FONT, fontSize: '18px', color: '#ffffff' }).setOrigin(0, 0.5);
    const portrait = scene.add.image(-o.width / 2 + o.portrait * 0.36, h / 2 - o.portrait / 2 + 10, TEX.commander).setDisplaySize(o.portrait, o.portrait);
    this.body = scene.add.text(panelX - w / 2 + 26, -h / 2 + 30, '', {
      fontFamily: FONT, fontSize: '22px', color: COLORS.uiText, lineSpacing: 6, wordWrap: { width: w - 52 },
    });
    const parts: Phaser.GameObjects.GameObject[] = [g, portrait, name, this.body];
    if (o.onNext) {
      const next = o.onNext;
      parts.push(new MetalButton(scene, panelX + w / 2 - 110, h / 2 - 10, 'NEXT', () => {
        if (this.shown < this.full.length) this.shown = this.full.length; // first tap finishes the line
        else next();
      }, { width: 190, height: 58, fontSize: 22, accent: 0xffc21a }));
    }
    if (o.onSkip) {
      const skip = o.onSkip;
      parts.push(new MetalButton(scene, panelX + w / 2 - 130, -h / 2, 'SKIP TUTORIAL', () => skip(), {
        width: 230, height: 44, fontSize: 16, accent: 0x44556a,
      }));
    }
    this.root = scene.add.container(o.x, o.y, parts).setDepth(o.depth).setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 250 });
    this.timer = scene.time.addEvent({ delay: 1000 / TYPE_RATE, loop: true, callback: () => this.tick() });
    this.say(text);
  }

  say(text: string): void {
    this.full = text;
    this.shown = 0;
    radio();
  }

  destroy(): void {
    this.timer.remove();
    this.root.destroy();
  }

  private tick(): void {
    if (this.shown >= this.full.length) {
      this.body.setText(this.full);
      return;
    }
    speak(CAST.voss.voice, this.full, this.shown);
    this.shown = Math.min(this.full.length, this.shown + 1);
    this.body.setText(this.full.slice(0, this.shown));
  }
}
