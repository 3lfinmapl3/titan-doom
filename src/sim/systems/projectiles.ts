/**
 * Moves projectiles, steers homing shots and ages everything out.
 */
import { turnToward } from '../../core/math';
import { findAlien, nearestAlien } from '../queries';
import type { StepContext, System, World } from '../World';

export class ProjectileSystem implements System {
  update(world: World, { dt }: StepContext): void {
    for (const p of world.projectiles) {
      if (p.life <= 0) continue;
      p.life -= dt;

      if (p.homing > 0 && p.team === 'hero') {
        let t = findAlien(world.aliens, p.targetId);
        if (!t) {
          t = nearestAlien(world.aliens, p.x, p.y, 420, p.hitIds);
          p.targetId = t?.id ?? null;
        }
        if (t) {
          const speed = Math.hypot(p.vx, p.vy);
          const heading = turnToward(Math.atan2(p.vy, p.vx), Math.atan2(t.y - p.y, t.x - p.x), p.homing * dt);
          p.vx = Math.cos(heading) * speed;
          p.vy = Math.sin(heading) * speed;
        }
      }

      if (p.kind === 'flame') {
        // Flames slow down and billow out as they burn.
        const drag = Math.exp(-2.2 * dt);
        p.vx *= drag;
        p.vy *= drag;
        p.radius += 34 * dt;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
}
