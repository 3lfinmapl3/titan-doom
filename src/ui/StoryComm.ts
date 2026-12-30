/**
 * Shows the story's dialogue on the holographic panel. For calls a large one drops in
 * from the top and stays between lines; during play a smaller one rises at the
 * bottom, where it hides nothing that is coming at the ship. Face to face, where
 * nobody is flying, a tap on the box finishes a line and a second one moves on;
 * a small mark shows when it is waiting.
 */
import Phaser from 'phaser';
import { radio, scratchSigns, speak } from '../audio/sounds';
import { CAST, nameOf, silent } from '../story/cast';
import type { CommLayout, Dialogue, Line } from '../story/Dialogue';
import { CALL_SIZE, CallPanel } from './CallPanel';
import { SCRATCH_SIZE, ScratchPanel, TURN_AFTER } from './ScratchPanel';

const REDRAW = 1 / 15;
/** Seconds each panel takes to slide in. */
const SLIDE: Readonly<Record<CommLayout, number>> = { call: 0.45, field: 0.22 };

export class StoryComm {
  private readonly panels: Record<CommLayout, CallPanel>;
  /** Barrow's translator: made when it is first needed. */
  private scratch: ScratchPanel | null = null;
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
  private readonly mark: Phaser.GameObjects.Triangle | null = null;
  /** Somebody is shocked: the picture may jump. */
  onShock: () => void = () => undefined;

  constructor(private readonly scene: Phaser.Scene, private readonly dialogue: Dialogue, private readonly pilotName: () => string, private readonly depth: number, private readonly faceToFace = false) {
    const make = (layout: CommLayout): CallPanel => {
      const panel = new CallPanel(scene, layout);
      const { width, height } = CALL_SIZE[layout];
      if (faceToFace) {
        const touch = scene.add.zone(0, 0, width, height).setInteractive();
        touch.on('pointerdown', () => dialogue.tap());
        panel.root.add(touch);
      }
      panel.root.setDepth(depth).setVisible(false);
      return panel;
    };
    this.panels = { call: make('call'), field: make('field') };
    if (faceToFace) {
      const { width, height } = CALL_SIZE.field;
      this.mark = scene.add.triangle(width / 2 - 34, height / 2 - 28, 0, 0, 22, 0, 11, 14, 0x38e8ff).setVisible(false);
      this.panels.field.root.add(this.mark);
    }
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

  private translate(line: Line, written: number): void {
    const panel = (this.scratch ??= new ScratchPanel(this.scene));
    const k = Phaser.Math.Easing.Cubic.Out(this.openness);
    const h = SCRATCH_SIZE.height;
    panel.root.setDepth(this.depth).setVisible(true).setPosition(this.panels.field.root.x, this.height - 24 - h / 2 + (1 - k) * (h + 60));
    panel.draw({ name: nameOf(line.speaker.who, this.pilotName()), text: line.text.toUpperCase(), written, turned: this.dialogue.shownBefore(TURN_AFTER), ours: line.box === 'out', clock: this.clock });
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
      if (line.speaker.mood === 'shocked') this.onShock();
      // Nobody crackles who stands in the same room.
      if (line.box) scratchSigns(line.text.length > 24);
      else if ((!this.faceToFace || line.layout === 'call') && !silent(line.speaker.mood)) radio();
    }
    if (line) this.shownLine = line;
    const last = this.shownLine;
    const up = this.visible && (line !== null || (this.held && last?.layout === 'call'));
    this.openness = Phaser.Math.Clamp(this.openness + (up ? dt : -dt) / SLIDE[this.layoutNow], 0, 1);

    for (const key of ['call', 'field'] as const) {
      const { root } = this.panels[key];
      const on = key === this.layoutNow && this.openness > 0;
      const box = last?.box !== undefined;
      root.setVisible(on && !box);
      if (on) root.setY(this.y(key, this.openness));
    }
    this.scratch?.root.setVisible(last?.box !== undefined && this.openness > 0);
    if (this.mark) {
      this.mark.setVisible(line !== null && this.dialogue.spoken).setAlpha(0.45 + 0.45 * Math.sin(this.clock * 6));
    }
    if (!last || !up) return;
    if (this.glitch) radio();
    const shown = line ? this.dialogue.shown : last.text.length;
    if (last.box) {
      if (line) this.translate(line, shown);
      return;
    }
    if (line && shown > this.typed) {
      if (!silent(line.speaker.mood)) for (let i = this.typed; i < shown; i++) speak(CAST[line.speaker.who].voice, line.text, i);
      this.typed = shown;
    }
    this.redraw -= dt;
    if (this.redraw > 0) return;
    this.redraw = REDRAW;
    this.panels[last.layout].draw({
      speaker: last.speaker, name: nameOf(last.speaker.who, this.pilotName()),
      text: last.text, shown, age: line ? this.dialogue.age : 9, clock: this.clock, glitch: this.glitch,
    });
  }
}
