/**
 * The Wreckers' tools: saws and hooks in flight, cables, magnets, welding beams,
 * the pull of a Crusher's jaws and the loot a Snatcher carries. Each one shows
 * whom it threatens and where it can be stopped.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import { POWERUPS } from '../config/powerups';
import { HOOK, JAWS } from '../config/wreckers';
import { jawsOpen } from '../sim/systems/wreckers';
import type { Alien } from '../sim/types';
import type { World } from '../sim/World';
import { SpritePool } from './SpritePool';
import { TEX } from './textures';

type Point = { x: number; y: number };

const SICKLY = 0xc8f03c;
const UP = Math.PI / 2;
const STEEL = 0x8a8078;
/** Bars of light running into a Crusher's jaws. */
const PULLS = 5;

export class WreckerRenderer {
  private readonly tools: SpritePool;

  constructor(scene: Phaser.Scene, private readonly world: World, private readonly g: Phaser.GameObjects.Graphics) {
    this.tools = new SpritePool(scene, DEPTH.projectiles);
  }

  render(t: number): void {
    this.tools.begin();
    for (const p of this.world.projectiles) {
      if (p.life <= 0) continue;
      if (p.kind === 'saw') this.tools.get(p.id, TEX.saw).img.setPosition(p.x, p.y).setRotation(t * 22).setDisplaySize(p.radius * 2.7, p.radius * 2.7);
      else if (p.kind === 'hook') {
        const owner = this.world.aliens.find((a) => a.id === p.ownerId);
        if (owner) this.cable(owner, p, 0, 1);
        this.hook(p.id, p, Math.atan2(p.vy, p.vx));
      }
    }
    for (const a of this.world.aliens) if (a.alive && a.phase === 'active' && a.def.wrecker) this.wrecker(a, t);
    this.tools.end();
  }

  private wrecker(a: Alien, t: number): void {
    const { g, world } = this;
    if (a.def.wild) this.trophies(a, t);
    if (a.ward > 0) {
      g.lineStyle(5, SICKLY, 0.45 + 0.2 * Math.sin(t * 9));
      g.strokeCircle(a.x, a.y, a.def.radius * 1.5);
    }
    if (a.def.behaviour === 'hookjaw' && a.actionState === 'windup') {
      // Where the hook is about to go.
      g.lineStyle(3, SICKLY, 0.25 + 0.3 * Math.sin(t * 24));
      g.lineBetween(a.x, a.y, a.x + Math.cos(a.angle) * HOOK.reach, a.y + Math.sin(a.angle) * HOOK.reach);
    }
    if (a.def.behaviour === 'ripper' && a.actionState === 'windup') {
      g.lineStyle(4, SICKLY, 0.8);
      g.strokeCircle(a.x, a.y, a.def.radius * (2.2 - 2 * a.actionTimer));
    }
    if (jawsOpen(a)) this.pull(a, t);
    a.cargo.forEach((kind, i) => {
      const at = { x: a.x + Math.cos(t * 2 + i * 2.1) * 26, y: a.y + Math.sin(t * 2 + i * 2.1) * 26 };
      g.fillStyle(kind === 'turret' ? 0xb8c4d0 : POWERUPS[kind].color, 0.95).fillCircle(at.x, at.y, 9);
      g.lineStyle(2, 0xffffff, 0.8).strokeCircle(at.x, at.y, 9);
    });
    if (!a.grip) return;
    if (a.grip.kind === 'cable') {
      const s = world.ships.find((o) => o.id === a.grip!.id);
      if (!s) return;
      const taut = Math.hypot(s.x - a.x, s.y - a.y) > a.grip.length;
      this.cable(a, s, taut ? Math.sin(t * 60) * 3 : 16, a.grip.hull / HOOK.hull);
      this.hook(-a.id, s, Math.atan2(s.y - a.y, s.x - a.x));
    } else if (a.grip.kind === 'magnet') {
      const r = world.hazards.rocks.find((o) => o.id === a.grip!.id);
      if (!r) return;
      const k = 1 - Math.max(0, a.grip.left);
      g.lineStyle(3 + 3 * k, SICKLY, 0.35 + 0.4 * k);
      for (const side of [-1, 1]) this.bolt({ x: a.x - Math.sin(a.angle) * side * 24, y: a.y + Math.cos(a.angle) * side * 24 }, r, t + side);
      g.strokeCircle(r.x, r.y, r.radius * (1.25 - 0.15 * k));
    } else {
      const o = world.aliens.find((f) => f.id === a.grip!.id);
      if (!o) return;
      g.lineStyle(16, SICKLY, 0.22).lineBetween(a.x, a.y, o.x, o.y);
      g.lineStyle(5, 0xf4ffc0, 0.75 + 0.2 * Math.sin(t * 40));
      this.bolt(a, o, t);
    }
  }

  /** War paint, an extra plate, and things that used to belong to somebody, on short cables. No two alike. */
  private trophies(a: Alien, t: number): void {
    const { g } = this;
    const r = a.def.radius;
    const at = (along: number, across: number): Point => ({ x: a.x + (Math.cos(a.angle) * along - Math.sin(a.angle) * across) * r, y: a.y + (Math.sin(a.angle) * along + Math.cos(a.angle) * across) * r });
    const side = a.id % 2 ? 1 : -1;
    const stripe = (along: number): void => {
      const [p, q] = [at(along, side * 0.15), at(along - 0.3, side * 0.85)];
      g.lineStyle(Math.max(3, r * 0.11), SICKLY, 0.6).lineBetween(p.x, p.y, q.x, q.y);
    };
    stripe(0.35);
    if (a.id % 3 > 0) stripe(0.05);
    const plate = at(-0.1, -side * 0.6);
    g.fillStyle([0x7a5a3a, 0x4a5a6a, 0x6a3a34][a.id % 3]!, 0.92).fillCircle(plate.x, plate.y, r * 0.3).lineStyle(2, 0x1a1612, 0.9).strokeCircle(plate.x, plate.y, r * 0.3);
    for (let i = 0; i < 1 + (a.id % 2); i++) {
      const from = at(-0.6, (i ? 0.45 : -0.45) * side);
      const swing = Math.sin(t * 2.4 + a.id + i * 2) * 0.35;
      const to = at(-1.35 - i * 0.25, (i ? 0.6 : -0.55) * side + swing);
      g.lineStyle(3, STEEL, 0.9).lineBetween(from.x, from.y, to.x, to.y);
      if ((a.id + i) % 3 === 0) g.fillStyle(0xb8a070, 1).fillRect(to.x - 9, to.y - 5, 18, 10);
      else g.fillStyle((a.id + i) % 3 === 1 ? 0xffd9a0 : 0x9fd0ff, 0.95).fillCircle(to.x, to.y, 6);
    }
  }

  /** A cable that hangs through a little, and glows the closer it is to snapping. */
  private cable(from: Point, to: Point, sag: number, strength: number): void {
    const { g } = this;
    const d = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
    const mid = { x: (from.x + to.x) / 2 - ((to.y - from.y) / d) * sag, y: (from.y + to.y) / 2 + ((to.x - from.x) / d) * sag };
    const line = (width: number, color: number, alpha: number): void => {
      g.lineStyle(width, color, alpha).beginPath().moveTo(from.x, from.y);
      for (let i = 1; i <= 8; i++) {
        const k = i / 8;
        const j = 1 - k;
        g.lineTo(j * j * from.x + 2 * j * k * mid.x + k * k * to.x, j * j * from.y + 2 * j * k * mid.y + k * k * to.y);
      }
      g.strokePath();
    };
    line(9, 0x14100c, 0.9);
    line(5, strength < 0.99 ? mix(0xff4020, 0xffb050, strength) : STEEL, 1);
  }

  private hook(id: number, at: Point, angle: number): void {
    this.tools.get(id, TEX.hook).img.setPosition(at.x, at.y).setRotation(angle + UP).setDisplaySize(44, 44);
  }

  private bolt(from: Point, to: Point, t: number): void {
    const { g } = this;
    const d = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
    const nx = -(to.y - from.y) / d;
    const ny = (to.x - from.x) / d;
    g.beginPath().moveTo(from.x, from.y);
    for (let i = 1; i < 7; i++) {
      const k = i / 7;
      const off = Math.sin(t * 31 + i * 2.4) * 6;
      g.lineTo(from.x + (to.x - from.x) * k + nx * off, from.y + (to.y - from.y) * k + ny * off);
    }
    g.lineTo(to.x, to.y).strokePath();
  }

  /** Arcs of light running into the jaws, as wide as their reach. */
  private pull(a: Alien, t: number): void {
    const { g } = this;
    for (let i = 0; i < PULLS; i++) {
      const k = 1 - ((t * 0.9 + i / PULLS) % 1);
      const r = a.def.radius + (JAWS.reach - a.def.radius) * k;
      g.lineStyle(4, SICKLY, 0.38 * (1 - k) + 0.05).beginPath();
      g.arc(a.x, a.y, r, a.angle - JAWS.halfAngle, a.angle + JAWS.halfAngle).strokePath();
    }
  }
}

function mix(a: number, b: number, k: number): number {
  const ch = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
