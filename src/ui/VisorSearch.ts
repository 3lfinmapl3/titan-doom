/**
 * What the pilot's visor picks out: thin brackets around everything that can be
 * walked up to, and beside the one the player looks at its name, writing itself.
 * The one that leads on glows and breathes. A phone lying still searches by
 * itself, one thing after the other.
 */
import Phaser from 'phaser';
import { uiClick } from '../audio/sounds';
import { FONT } from '../config/display';
import type { Thing } from '../story/Room';

const CYAN = 0x7fe9ff;
const GOLD = 0xffd23c;
/** Letters of a name per second, and seconds the search stays on one thing. */
const TYPE_RATE = 26;
const STAY = 2.4;
/** The view counts as moved beyond this, -1..1. */
const STILL = 0.09;
const TOUCH = 190;

interface Mark {
  thing: Thing;
  zone: Phaser.GameObjects.Zone;
  name: Phaser.GameObjects.Text;
  /** 0..1: how much the visor is on it. */
  focus: number;
  typed: number;
}

export type ToScreen = (x: number, y: number) => { x: number; y: number; unit: number };

export class VisorSearch {
  readonly parts: Phaser.GameObjects.GameObject[];
  private readonly lines: Phaser.GameObjects.Graphics;
  private marks: Mark[] = [];
  private shown: readonly Thing[] = [];
  private clock = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly depth: number, private readonly onPick: (id: string) => void) {
    this.lines = scene.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    this.parts = [this.lines];
  }

  update(dt: number, things: readonly Thing[], seen: ReadonlySet<string>, at: ToScreen, gaze: { x: number; y: number }): void {
    if (things !== this.shown) this.rebuild(things);
    this.clock += dt;
    this.lines.clear();
    if (this.marks.length === 0) return;
    const { width, height } = this.scene.scale;
    const looked = this.looked(at, gaze, width, height);
    this.marks.forEach((m, i) => {
      const { thing } = m;
      const { x, y, unit } = at(thing.x, thing.y);
      // The way on always says what it is.
      const on = i === looked || thing.main === true;
      m.focus += ((on ? 1 : 0) - m.focus) * Math.min(1, dt * 9);
      m.typed = on ? m.typed + dt * TYPE_RATE : 0;
      m.zone.setPosition(x, y).setSize(Math.max(TOUCH, thing.size * unit * 2.4), Math.max(TOUCH, thing.size * unit * 2.4));
      const beat = thing.main ? 0.5 + 0.5 * Math.sin(this.clock * 3.2) : 0;
      const half = thing.size * unit * (1.12 - 0.12 * m.focus + 0.05 * beat);
      const color = thing.main ? GOLD : CYAN;
      const alpha = (thing.main ? 0.6 : 0.28) + 0.4 * m.focus;
      this.brackets(x, y, half, color, alpha);
      if (thing.main) for (const k of [1, 0.72, 0.45]) this.lines.fillStyle(GOLD, 0.035 + 0.03 * beat).fillCircle(x, y, half * 1.15 * k);
      if (seen.has(thing.id)) this.tick(x + half - 4, y - half - 18, color);
      const right = x + half + 18 + m.name.width < width - 40;
      m.name.setText(thing.name.slice(0, Math.floor(m.typed))).setColor(thing.main ? '#ffe08a' : '#c8f6ff').setAlpha(m.focus);
      m.name.setOrigin(right ? 0 : 1, 0.5).setPosition(right ? x + half + 18 : x - half - 18, y - half * 0.55);
    });
  }

  /** The thing nearest to where the player looks, or the next one in turn. */
  private looked(at: ToScreen, gaze: { x: number; y: number }, width: number, height: number): number {
    if (Math.hypot(gaze.x, gaze.y) < STILL) return Math.floor(this.clock / STAY) % this.marks.length;
    const [gx, gy] = [width * (0.5 + gaze.x * 0.48), height * (0.55 + gaze.y * 0.3)];
    let best = 0;
    let least = Infinity;
    this.marks.forEach(({ thing }, i) => {
      const p = at(thing.x, thing.y);
      const d = Math.hypot(p.x - gx, (p.y - gy) * 0.5);
      if (d < least) [best, least] = [i, d];
    });
    return best;
  }

  private brackets(x: number, y: number, half: number, color: number, alpha: number): void {
    const arm = Math.min(34, half * 0.4);
    this.lines.lineStyle(3, color, alpha);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const [cx, cy] = [x + sx * half, y + sy * half];
      this.lines.lineBetween(cx, cy, cx - sx * arm, cy).lineBetween(cx, cy, cx, cy - sy * arm);
    }
  }

  private tick(x: number, y: number, color: number): void {
    this.lines.lineStyle(4, color, 0.8).lineBetween(x - 12, y, x - 4, y + 8).lineBetween(x - 4, y + 8, x + 11, y - 9);
  }

  private rebuild(things: readonly Thing[]): void {
    this.shown = things;
    for (const m of this.marks) {
      m.zone.destroy();
      m.name.destroy();
    }
    this.marks = things.map((thing) => {
      const zone = this.scene.add.zone(0, 0, TOUCH, TOUCH).setDepth(this.depth).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => {
        uiClick();
        this.onPick(thing.id);
      });
      const name = this.scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '26px', color: '#c8f6ff' }).setDepth(this.depth).setShadow(0, 0, '#02101a', 8, true, true);
      return { thing, zone, name, focus: 0, typed: 0 };
    });
  }
}
