/**
 * Arrows on the screen edge pointing at off-screen units: red for aliens,
 * ship colour for companions. Replaces a minimap.
 */
import Phaser from 'phaser';
import { COLORS } from '../config/display';
import type { World } from '../sim/World';

const INSET = 46;
const MAX_ARROWS = 24;

export class EdgePointers {
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  clear(): void {
    this.g.clear();
  }

  draw(world: World, view: Phaser.Geom.Rectangle, screenW: number, screenH: number): void {
    const g = this.g;
    g.clear();
    const cx = view.centerX;
    const cy = view.centerY;
    const sx = screenW / view.width;
    const sy = screenH / view.height;

    const targets: { x: number; y: number; color: number; size: number }[] = [];
    for (const a of world.aliens) {
      // Whoever isn't after anybody needs no pointer.
      if (!a.alive || a.def.damage <= 0 || a.visibility < 0.35 || view.contains(a.x, a.y)) continue;
      targets.push({ x: a.x, y: a.y, color: COLORS.hostile, size: a.def.radius > 30 ? 20 : 14 });
    }
    for (const s of world.ships) {
      if (!s.alive || s === world.player || view.contains(s.x, s.y)) continue;
      targets.push({ x: s.x, y: s.y, color: s.def.color, size: 18 });
    }
    targets.sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy));

    for (const t of targets.slice(0, MAX_ARROWS)) {
      // Project the direction onto the screen rectangle (inset).
      const dx = (t.x - cx) * sx;
      const dy = (t.y - cy) * sy;
      const halfW = screenW / 2 - INSET;
      const halfH = screenH / 2 - INSET;
      const k = Math.min(halfW / Math.max(1e-6, Math.abs(dx)), halfH / Math.max(1e-6, Math.abs(dy)));
      const px = screenW / 2 + dx * k;
      const py = screenH / 2 + dy * k;
      const ang = Math.atan2(dy, dx);
      const dist = Math.hypot(t.x - cx, t.y - cy);
      const alpha = Phaser.Math.Clamp(1.2 - dist / 2600, 0.35, 1);
      g.fillStyle(t.color, alpha);
      g.fillTriangle(
        px + Math.cos(ang) * t.size, py + Math.sin(ang) * t.size,
        px + Math.cos(ang + 2.5) * t.size * 0.8, py + Math.sin(ang + 2.5) * t.size * 0.8,
        px + Math.cos(ang - 2.5) * t.size * 0.8, py + Math.sin(ang - 2.5) * t.size * 0.8,
      );
    }
  }
}
