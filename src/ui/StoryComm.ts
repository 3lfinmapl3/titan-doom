/**
 * Shows the story's dialogue on the holographic panel. For calls a large one drops in
 * from the top and stays between lines; during play a smaller one rises at the
 * bottom, where it hides nothing that is coming at the ship. Tap it to hurry a
 * line along.
 */
import Phaser from 'phaser';
import { radio, speak } from '../audio/sounds';
import { CAST, silent } from '../story/cast';
import type { CommLayout, Dialogue, Line } from '../story/Dialogue';
import { CALL_SIZE, CallPanel } from './CallPanel';

const REDRAW = 1 / 15;
/** Seconds each panel takes to slide in. */
const SLIDE: Readonly<Record<CommLayout, number>> = { call: 0.45, field: 0.22 };

export class StoryComm {
  private readonly panels: Record<CommLayout, CallPanel>;
  private shownLine: Line | null = null;
  private openness = 0;
  private layoutNow: CommLayout = 'call';
  private clock = 0;
  private redraw = 0;
  private typed = 0;
  private visible = true;
  private held = false;
  private glitch = false;
  private height = 0;

  constructor(scene: Phaser.Scene, private readonly dialogue: Dialogue, private readonly pilotName: () => string, depth: number, private readonly faceToFace = false) {
    const make = (layout: CommLayout): CallPanel => {
      const panel = new CallPanel(scene, layout);
      const { width, height } = CALL_SIZE[layout];
      const touch = scene.add.zone(0, 0, width, height).setInteractive();
      touch.on('pointerdown', () => dialogue.tap());
      panel.root.add(touch).setDepth(depth).setVisible(false);
      return panel;
    };
    this.panels = { call: make('call'), field: make('field') };
  }

  layout(width: number, height: number): void {
    this.height = height;
    this.panels.call.root.setX(width / 2);
    this.panels.field.root.setX(width / 2);
  }

  setVisible(on: boolean): void {
    this.visible = on;
  }

  /** Keeps the panel up between lines, showing the last one. */
  setHeld(on: boolean): void {
    this.held = on;
  }

  /** The signal breaks up, with a crackle. */
  setGlitch(on: boolean): void {
    if (on && !this.glitch) this.redraw = 0;
    this.glitch = on;
  }

  /** Middle of a panel that is `k` (0..1) of the way in. */
  private y(layout: CommLayout, k: number): number {
    const { height: h } = CALL_SIZE[layout];
    const out = (1 - Phaser.Math.Easing.Cubic.Out(k)) * (h + 60);
    return layout === 'call' ? 30 + h / 2 - out : this.height - 24 - h / 2 + out;
  }

  update(dt: number): void {
    this.clock += dt;
    const line = this.dialogue.current;
    if (line && line !== this.shownLine) {
      // A new speaker or a fresh call lights the panel up again.
      if (line.layout !== this.layoutNow) this.openness = 0;
      this.layoutNow = line.layout;
      this.typed = 0;
      this.redraw = 0;
      // Nobody crackles who stands in the same room.
      if ((!this.faceToFace || line.layout === 'call') && !silent(line.speaker.mood)) radio();
    }
    if (line) this.shownLine = line;
    const last = this.shownLine;
    const up = this.visible && (line !== null || (this.held && last?.layout === 'call'));
    this.openness = Phaser.Math.Clamp(this.openness + (up ? dt : -dt) / SLIDE[this.layoutNow], 0, 1);

    for (const key of ['call', 'field'] as const) {
      const { root } = this.panels[key];
      const on = key === this.layoutNow && this.openness > 0;
      root.setVisible(on);
      if (on) root.setY(this.y(key, this.openness));
    }
    if (!last || !up) return;
    if (this.glitch) radio();
    const shown = line ? this.dialogue.shown : last.text.length;
    if (line && shown > this.typed) {
      if (!silent(line.speaker.mood)) for (let i = this.typed; i < shown; i++) speak(CAST[line.speaker.who].voice, line.text, i);
      this.typed = shown;
    }
    this.redraw -= dt;
    if (this.redraw > 0) return;
    this.redraw = REDRAW;
    this.panels[last.layout].draw({
      speaker: last.speaker, name: last.speaker.who === 'pilot' ? this.pilotName() : CAST[last.speaker.who].name,
      text: last.text, shown, age: line ? this.dialogue.age : 9, clock: this.clock, glitch: this.glitch,
    });
  }
}
