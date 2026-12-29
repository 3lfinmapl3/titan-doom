/**
 * The holographic panel characters speak on: portrait, name and the line as it
 * types itself out. Two sizes: a large one for calls and a smaller one for
 * lines during play. Ship messages go to the comms panel instead (CommPanel.ts).
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { CAST, silent, type Speaker } from '../story/cast';
import type { CommLayout } from '../story/Dialogue';
import { SuitPortrait } from './SuitPortrait';

export const CALL_SIZE: Readonly<Record<CommLayout, { width: number; height: number }>> = {
  call: { width: 1488, height: 424 }, field: { width: 900, height: 222 },
};
const EDGE = 0x38e8ff;

export interface CallView {
  speaker: Speaker;
  name: string;
  text: string;
  /** Characters typed so far. */
  shown: number;
  /** Seconds since this line opened, and the animation clock. */
  age: number;
  clock: number;
  /** The signal is breaking up. */
  glitch?: boolean;
}

/** What letters turn into while the signal breaks up. */
const NOISE = '#/%=+-_:;|<>';

export class CallPanel {
  /** Centred on its position. */
  readonly root: Phaser.GameObjects.Container;
  private readonly portrait: SuitPortrait;
  private readonly name: Phaser.GameObjects.Text;
  private readonly line: Phaser.GameObjects.Text;
  private readonly sheen: Phaser.GameObjects.Rectangle;
  private readonly side: number;
  private readonly faceX: number;
  private readonly lineX: number;
  private slanted = false;

  constructor(scene: Phaser.Scene, layout: CommLayout) {
    const { width: w, height: h } = CALL_SIZE[layout];
    const pad = layout === 'call' ? 20 : 12;
    this.side = h - pad * 2;
    const g = scene.add.graphics();
    g.fillGradientStyle(0x0b2032, 0x081726, 0x050c16, 0x050c16, 0.94).fillRect(-w / 2, -h / 2, w, h);
    g.lineStyle(2, EDGE, 0.75).strokeRect(-w / 2, -h / 2, w, h);
    g.lineStyle(6, EDGE, 1).lineBetween(-w / 2, -h / 2, -w / 2 + 70, -h / 2).lineBetween(w / 2 - 70, h / 2, w / 2, h / 2);
    const px = -w / 2 + pad + this.side / 2;
    g.fillGradientStyle(0x16405c, 0x0c2238, 0x081828, 0x081828, 1).fillRect(px - this.side / 2, -this.side / 2, this.side, this.side);
    g.lineStyle(2, EDGE, 0.35).strokeRect(px - this.side / 2, -this.side / 2, this.side, this.side);
    this.faceX = px;
    this.portrait = new SuitPortrait(scene, this.side);
    this.portrait.root.setPosition(px, 0);
    this.sheen = scene.add.rectangle(px, 0, this.side, 26, EDGE, 0.07);
    const x = px + this.side / 2 + pad * 1.6;
    this.lineX = x;
    const size = layout === 'call' ? 36 : 30;
    const top = -h / 2 + pad + (layout === 'call' ? 16 : 6);
    this.name = scene.add.text(x, top, '', { fontFamily: FONT, fontSize: `${size * 0.8}px`, color: '#ffffff' });
    this.line = scene.add.text(x, top + size * 1.5, '', { fontFamily: FONT, fontSize: `${size}px`, color: '#e6faff', lineSpacing: 8, wordWrap: { width: w / 2 - x - pad * 1.5 } });
    this.root = scene.add.container(0, 0, [g, this.portrait.root, this.sheen, this.name, this.line]);
  }

  draw(v: CallView): void {
    const { who, mood } = v.speaker;
    const thought = silent(mood);
    this.portrait.draw(who, mood, v.clock, !thought && v.shown < v.text.length, v.age);
    if (this.slanted !== thought) {
      this.slanted = thought;
      this.line.setFontStyle(thought ? 'italic' : '').setColor(thought ? '#a9d4e2' : '#e6faff');
    }
    // The picture settles as the line opens.
    this.portrait.root.setAlpha(v.age < 0.3 ? 0.35 + 0.65 * Math.abs(Math.sin(v.age * 34)) : 1);
    const jump = (by: number): number => (v.glitch ? (Math.random() * 2 - 1) * by : 0);
    this.root.setAlpha(v.glitch ? 0.35 + Math.random() * 0.65 : 1).setScale(1 + jump(0.02), 1 + jump(0.08));
    this.portrait.root.setPosition(this.faceX + jump(46), jump(8));
    this.line.setX(this.lineX + jump(30));
    this.sheen.y = ((v.clock * 70) % (this.side - 26)) - this.side / 2 + 13;
    this.name.setText(v.name).setColor(`#${CAST[who].color.toString(16).padStart(6, '0')}`);
    // Wrap the whole line first, so words don't jump rows while it is typed.
    const rows = this.line.runWordWrap(v.text).split('\n').map((r) => r.trimEnd());
    let left = v.shown;
    this.line.setText(rows.map((row) => {
      const part = row.slice(0, Math.max(0, left));
      left -= row.length + 1;
      return v.glitch ? part.replace(/\S/g, (ch) => (Math.random() < 0.45 ? NOISE[Math.floor(Math.random() * NOISE.length)]! : ch)) : part;
    }).join('\n'));
  }
}
