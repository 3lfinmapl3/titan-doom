/**
 * Shows the story's dialogue in the pixel comms panel: large at the bottom for
 * calls, smaller at the top during play. Tap it to hurry a line along.
 */
import Phaser from 'phaser';
import { radio, typeTick } from '../audio/sounds';
import type { Dialogue, Line } from '../story/Dialogue';
import type { StoryLook } from '../platform/profile';
import type { CommLayout } from '../story/pixel/commPanel';
import { PaintedComm, PixelComm, commSize, type CommSkin } from './commSkins';

const REDRAW = 1 / 15;
const OPEN_SECONDS = 0.16;

export class StoryComm {
  private readonly panels: Record<CommLayout, CommSkin>;
  private shownLine: Line | null = null;
  private openness = 0;
  private layoutNow: CommLayout = 'call';
  private clock = 0;
  private redraw = 0;
  private typed = 0;
  private visible = true;

  constructor(scene: Phaser.Scene, private readonly dialogue: Dialogue, private readonly pilotName: () => string, depth: number, look: StoryLook) {
    const make = (layout: CommLayout): CommSkin => {
      const skin = look === 'painted' ? new PaintedComm(scene, layout) : new PixelComm(scene, layout);
      const { width, height } = commSize(layout);
      const touch = scene.add.zone(0, 0, width, height).setInteractive();
      touch.on('pointerdown', () => dialogue.tap());
      skin.root.add(touch).setDepth(depth).setVisible(false);
      return skin;
    };
    this.panels = { call: make('call'), field: make('field') };
  }

  layout(width: number, height: number): void {
    this.panels.call.root.setPosition(width / 2, height - 56 - commSize('call').height / 2);
    this.panels.field.root.setPosition(width / 2, 28 + commSize('field').height / 2);
  }

  setVisible(on: boolean): void {
    this.visible = on;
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
      radio();
    }
    if (line) this.shownLine = line;
    this.openness = Phaser.Math.Clamp(this.openness + (line && this.visible ? dt : -dt) / OPEN_SECONDS, 0, 1);

    for (const key of ['call', 'field'] as const) {
      const { root } = this.panels[key];
      const on = key === this.layoutNow && this.openness > 0;
      root.setVisible(on);
      if (on) root.setScale(1, this.openness);
    }
    if (!line) return;
    const shown = this.dialogue.shown;
    if (shown > this.typed) {
      if (Math.floor(shown / 2) !== Math.floor(this.typed / 2) && shown < line.text.length) typeTick(line.speaker.who === 'hoffman');
      this.typed = shown;
    }
    this.redraw -= dt;
    if (this.redraw > 0) return;
    this.redraw = REDRAW;
    this.panels[line.layout].draw({
      layout: line.layout, speaker: line.speaker, name: line.speaker.who === 'hoffman' ? 'CMDR. HOFFMAN' : this.pilotName(),
      text: line.text, shown, age: this.dialogue.age, clock: this.clock,
    });
  }
}
