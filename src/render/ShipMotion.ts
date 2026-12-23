/**
 * What makes a ship look flown rather than placed: it banks into turns, its
 * wingtips draw vapour while it slides, and its thrusters fire the way the
 * pilot pushes. Keeps the little history that takes; the simulation knows
 * nothing about it.
 */
import type Phaser from 'phaser';
import { angleDiff, approach, clamp } from '../core/math';
import { drift } from '../sim/systems/flight';
import type { Ship } from '../sim/types';

/** Narrowest a fully banked hull gets. */
const BANK_SQUASH = 0.26;
const TRAIL_POINTS = 13;

interface Memory {
  angle: number;
  bank: number;
  burn: number;
  trail: { lx: number; ly: number; rx: number; ry: number; k: number }[];
}

export class ShipMotion {
  private readonly memory = new Map<number, Memory>();
  private lastTime = -1;
  private dt = 0;

  /** Once per frame, before the ships. */
  begin(t: number): void {
    this.dt = this.lastTime < 0 ? 0 : clamp(t - this.lastTime, 0, 0.1);
    this.lastTime = t;
  }

  /** Updates one ship. Returns its hull width factor (bank) and main engine burn, 0..1. */
  track(s: Ship, size: number): { width: number; burn: number } {
    let m = this.memory.get(s.id);
    if (!m) {
      m = { angle: s.angle, bank: 0, burn: 0, trail: [] };
      this.memory.set(s.id, m);
    }
    const dt = this.dt;
    if (dt > 0) {
      const cos = Math.cos(s.angle);
      const sin = Math.sin(s.angle);
      const turning = Math.abs(angleDiff(m.angle, s.angle)) / dt / 5;
      const sideways = Math.abs(-s.thrustX * sin + s.thrustY * cos);
      const slide = drift(s);
      m.bank = approach(m.bank, clamp(turning * 0.6 + sideways * 0.55 + slide * 0.35, 0, 1), 9, dt);
      m.burn = approach(m.burn, clamp(s.thrustX * cos + s.thrustY * sin, 0, 1), 12, dt);
      m.angle = s.angle;
      const half = size * 0.36 * (1 - BANK_SQUASH * m.bank);
      const bx = s.x - cos * size * 0.16;
      const by = s.y - sin * size * 0.16;
      m.trail.unshift({ lx: bx + sin * half, ly: by - cos * half, rx: bx - sin * half, ry: by + cos * half, k: slide });
      m.trail.length = Math.min(m.trail.length, TRAIL_POINTS);
    }
    return { width: 1 - BANK_SQUASH * m.bank, burn: m.burn };
  }

  /** Vapour off the wingtips: only while sliding, thinning out quickly. */
  drawVapour(g: Phaser.GameObjects.Graphics, s: Ship): void {
    const trail = this.memory.get(s.id)?.trail ?? [];
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1]!;
      const b = trail[i]!;
      if (b.k < 0.25 || Math.hypot(a.lx - b.lx, a.ly - b.ly) > 160) continue;
      const fade = 1 - i / TRAIL_POINTS;
      g.lineStyle(1 + 2.5 * fade, 0xdff2ff, 0.5 * fade * Math.min(1, b.k));
      g.lineBetween(a.lx, a.ly, b.lx, b.ly).lineBetween(a.rx, a.ry, b.rx, b.ry);
    }
  }

  forget(id: number): void {
    this.memory.delete(id);
  }
}
