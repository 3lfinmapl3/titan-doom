/**
 * The Commander's map: a row of green beams shoots up from the floor between
 * him and the pilot, and the map stands on them as a sheet of light. Drawn like
 * the console of the debriefing, but there is no console: only light.
 * Everything is placed in shares of the picture it stands in.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { smooth } from '../core/ease';
import type { ToScreen } from './VisorSearch';

const GREEN = 0x2fd6a4;
const PALE = 0xc8ffe9;
const WARN = 0xff7a4a;
/** The sheet, and the line on the floor the beams come from. */
const SHEET = { x: 0.355, y: 0.42, width: 0.47, height: 0.4 } as const;
const FLOOR = 0.865;
const BEAMS = 17;
/** How long it takes to stand there, seconds: beams first, then the sheet, then what is on it. */
const RISE = { beam: 0.3, spread: 0.7, sheet: [0.75, 1.35], ink: [1.25, 2.3] } as const;
const SCANLINE = 6;

/** On the sheet, 0..1 across and down. */
type Spot = readonly [number, number];
const BASE: Spot = [0.13, 0.7];
const LANE: readonly Spot[] = [BASE, [0.3, 0.58], [0.47, 0.52], [0.62, 0.42], [0.78, 0.4], [0.93, 0.26]];
/** The stretch that has gone quiet, along the lane. */
const GAP = [0.5, 0.76] as const;
const RECORDER: Spot = [0.66, 0.73];
const LABELS = [
  { text: 'THE BASE', at: [0.13, 0.86], color: '#c8ffe9' }, { text: 'SUPPLY LANE', at: [0.33, 0.42], color: '#7dffd2' },
  { text: 'NO CONTACT', at: [0.67, 0.22], color: '#ff9a72' }, { text: 'FLIGHT RECORDER', at: [0.68, 0.88], color: '#d9b8ff' },
] as const;
const ROCKS = Array.from({ length: 34 }, (_, i) => ({ x: 0.52 + ((i * 0.618) % 1) * 0.3, y: 0.26 + ((i * 0.381) % 1) * 0.36, r: 1.5 + ((i * 7) % 5) * 0.8 }));

export class Hologram {
  readonly parts: Phaser.GameObjects.GameObject[];
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly labels: Phaser.GameObjects.Text[];
  private age = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    this.labels = LABELS.map(({ text, color }) => scene.add.text(0, 0, text, { fontFamily: FONT, fontSize: '26px', color }).setOrigin(0.5).setDepth(depth).setVisible(false));
    this.parts = [this.g, ...this.labels];
  }

  /** `on`: it is running. It is never folded up: the picture fades out while it stands. */
  update(dt: number, on: boolean, alpha: number, at: ToScreen): void {
    this.age = on ? this.age + dt : 0;
    this.g.clear().setAlpha(alpha);
    const ink = this.stage(RISE.ink);
    LABELS.forEach((l, i) => {
      const p = this.on(l.at, at);
      this.labels[i]!.setVisible(ink > 0).setAlpha(alpha * ink * (0.86 + 0.14 * Math.sin(this.age * 9 + i))).setPosition(p.x, p.y).setFontSize(Math.round(p.unit * 0.0135));
    });
    if (!on) return;
    this.beams(at);
    const sheet = this.stage(RISE.sheet);
    if (sheet > 0) this.sheet(at, sheet);
    if (ink > 0) this.map(at, ink);
  }

  private stage([from, to]: readonly [number, number]): number {
    return smooth((this.age - from) / (to - from));
  }

  private on([x, y]: Spot, at: ToScreen): { x: number; y: number; unit: number } {
    return at(SHEET.x + (x - 0.5) * SHEET.width, SHEET.y + (y - 0.5) * SHEET.height);
  }

  /** From the middle outwards, each with a flash as it leaves the floor. */
  private beams(at: ToScreen): void {
    const { g } = this;
    const foot = at(SHEET.x, FLOOR);
    g.fillStyle(GREEN, 0.1).fillEllipse(foot.x, foot.y, foot.unit * SHEET.width * 1.05, foot.unit * 0.05);
    for (let i = 0; i < BEAMS; i++) {
      const s = (i / (BEAMS - 1)) * 2 - 1;
      const since = this.age - Math.abs(s) * RISE.spread;
      if (since <= 0) continue;
      const k = 1 - (1 - Math.min(1, since / RISE.beam)) ** 3;
      const flash = Math.max(0, 1 - since / 0.55);
      // They fan out a little on the way up.
      const from = at(SHEET.x + s * SHEET.width * 0.41, FLOOR + 0.012 * (1 - s * s));
      const top = at(SHEET.x + s * SHEET.width * 0.5, SHEET.y + SHEET.height / 2);
      const to = { x: from.x + (top.x - from.x) * k, y: from.y + (top.y - from.y) * k };
      const alive = 0.8 + 0.2 * Math.sin(this.age * 7 + i * 1.9);
      for (const [wide, alpha] of [[0.011, 0.07], [0.005, 0.16], [0.0014, 0.65]] as const) {
        const w = from.unit * wide * (1 + flash * 1.4);
        g.fillStyle(wide < 0.002 ? PALE : GREEN, Math.min(1, alpha * alive * (1 + flash * 1.6)));
        g.fillPoints([{ x: from.x - w / 2, y: from.y }, { x: to.x - w / 2, y: to.y }, { x: to.x + w / 2, y: to.y }, { x: from.x + w / 2, y: from.y }] as Phaser.Math.Vector2[], true);
      }
      g.fillStyle(PALE, 0.5 + 0.5 * flash).fillEllipse(from.x, from.y, from.unit * 0.011, from.unit * 0.004);
    }
  }

  /** The glass of the console, without the console: it opens from its lower edge. */
  private sheet(at: ToScreen, k: number): void {
    const { g } = this;
    const [a, b] = [this.on([0, 0], at), this.on([1, 1], at)];
    const top = b.y - (b.y - a.y) * k;
    const cut = Math.min((b.x - a.x) * 0.045, (b.y - top) / 2);
    const shape = [[a.x + cut, top], [b.x - cut, top], [b.x, top + cut], [b.x, b.y - cut], [b.x - cut, b.y], [a.x + cut, b.y], [a.x, b.y - cut], [a.x, top + cut]].map(([x, y]) => ({ x, y })) as Phaser.Math.Vector2[];
    g.fillStyle(GREEN, 0.1 + 0.3 * (1 - k)).fillPoints(shape, true);
    g.lineStyle(1, GREEN, 0.16);
    for (let y = top + cut; y < b.y - cut; y += SCANLINE) g.lineBetween(a.x, y, b.x, y);
    g.lineStyle(1, GREEN, 0.13);
    for (let i = 1; i < 10; i++) g.lineBetween(a.x + ((b.x - a.x) * i) / 10, top, a.x + ((b.x - a.x) * i) / 10, b.y);
    for (let i = 1; i < 6; i++) if (b.y - ((b.y - a.y) * i) / 6 > top) g.lineBetween(a.x, b.y - ((b.y - a.y) * i) / 6, b.x, b.y - ((b.y - a.y) * i) / 6);
    for (const [wide, alpha] of [[9, 0.12], [2.5, 0.8]] as const) g.lineStyle(wide, GREEN, alpha).strokePoints(shape, true, true);
    // A brighter line runs down it, over and over.
    const run = top + ((this.age * 0.28) % 1) * (b.y - top);
    g.fillStyle(GREEN, 0.1).fillRect(a.x + 3, run, b.x - a.x - 6, 10);
  }

  private along(s: number): Spot {
    const f = Math.min(0.9999, Math.max(0, s)) * (LANE.length - 1);
    const i = Math.floor(f);
    const [p, q] = [LANE[i]!, LANE[i + 1]!];
    return [p[0] + (q[0] - p[0]) * (f - i), p[1] + (q[1] - p[1]) * (f - i)];
  }

  /** The Base, the lane as a line of running lights, the gap in it, haulers that turn back, and the recorder. */
  private map(at: ToScreen, k: number): void {
    const { g, age } = this;
    const base = this.on(BASE, at);
    const u = base.unit;
    for (const r of ROCKS) {
      const p = this.on([r.x, r.y], at);
      g.fillStyle(GREEN, 0.45 * k).fillCircle(p.x, p.y, r.r);
    }
    g.lineStyle(2, PALE, 0.9 * k).strokeCircle(base.x, base.y, u * 0.011).strokeCircle(base.x, base.y, u * 0.018);
    g.lineStyle(1.5, GREEN, 0.5 * k * (1 - ((age * 0.5) % 1))).strokeCircle(base.x, base.y, u * (0.018 + 0.03 * ((age * 0.5) % 1)));
    g.fillStyle(PALE, k).fillCircle(base.x, base.y, u * 0.005);
    const steps = 44;
    for (let i = 3; i <= steps * k; i++) {
      const s = i / steps;
      const quiet = s > GAP[0] && s < GAP[1];
      const p = this.on(this.along(s), at);
      const run = 0.5 + 0.5 * Math.sin(age * 5 - i * 0.7);
      g.fillStyle(quiet ? WARN : PALE, (quiet ? 0.2 : 0.45 + 0.5 * run) * k).fillCircle(p.x, p.y, quiet ? 2 : 2.6 + run * 1.6);
    }
    // Three of them come as far as the gap, and turn round.
    for (let i = 0; i < 3; i++) {
      const t = (age * 0.11 + i / 3) % 1;
      const out = t < 0.5;
      const s = 0.1 + (out ? t : 1 - t) * 2 * (GAP[0] - 0.12);
      const [p, q] = [this.on(this.along(s), at), this.on(this.along(s + (out ? 0.02 : -0.02)), at)];
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      const size = u * 0.009;
      g.fillStyle(PALE, k).fillTriangle(p.x + Math.cos(a) * size, p.y + Math.sin(a) * size, p.x + Math.cos(a + 2.5) * size, p.y + Math.sin(a + 2.5) * size, p.x + Math.cos(a - 2.5) * size, p.y + Math.sin(a - 2.5) * size);
    }
    const quiet = this.on(this.along((GAP[0] + GAP[1]) / 2), at);
    g.lineStyle(3, WARN, (0.55 + 0.4 * Math.sin(age * 4)) * k).strokeEllipse(quiet.x, quiet.y, u * 0.105, u * 0.062);
    const rec = this.on(RECORDER, at);
    const beat = (age * 0.8) % 1;
    g.lineStyle(2, 0xb070ff, (1 - beat) * k).strokeCircle(rec.x, rec.y, u * 0.03 * beat);
    g.fillStyle(0xe6d0ff, k).fillRect(rec.x - 5, rec.y - 5, 10, 10);
  }
}
