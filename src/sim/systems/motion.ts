/**
 * Integrates alien movement and spin, and keeps aliens from stacking on top
 * of each other.
 */
import type { StepContext, System, World } from '../World';

const SPIN_DAMPING = 3;
const SEPARATION_PUSH = 0.5;

export class MotionSystem implements System {
  update(world: World, { dt }: StepContext): void {
    const aliens = world.aliens;
    for (const a of aliens) {
      if (!a.alive || a.phase !== 'active') continue;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      a.spin *= Math.exp(-SPIN_DAMPING * dt);
    }

    // Soft separation. O(n^2) is fine at the alien counts we allow (< 80).
    for (let i = 0; i < aliens.length; i++) {
      const a = aliens[i]!;
      if (!a.alive || a.phase !== 'active') continue;
      for (let j = i + 1; j < aliens.length; j++) {
        const b = aliens[j]!;
        if (!b.alive || b.phase !== 'active') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = (a.def.radius + b.def.radius) * 0.9;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const overlap = (min - d) * SEPARATION_PUSH;
        const nx = dx / d;
        const ny = dy / d;
        const total = a.def.mass + b.def.mass;
        a.x -= nx * overlap * (b.def.mass / total);
        a.y -= ny * overlap * (b.def.mass / total);
        b.x += nx * overlap * (a.def.mass / total);
        b.y += ny * overlap * (a.def.mass / total);
      }
    }
  }
}
