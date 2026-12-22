/**
 * Companion pilots: hold formation around the player, engage aliens that
 * threaten the squad, and fire heavy shots when the moment is right.
 */
import { COMMS_RANGE } from '../../config/arena';
import { approach } from '../../core/math';
import { aliensWithin, findAlien } from '../queries';
import type { Ship } from '../types';
import type { StepContext, System, World } from '../World';
import { acquireTarget, steerAim } from './playerControl';
import { formationPoint } from './squad';

/** Short-range weapons close in; long-range ones stay near formation. */
const CLOSE_IN: ReadonlySet<string> = new Set(['flame', 'shotgun']);
/** Companions defend the area around the player, not the whole map. */
const LEASH = 900;

export class CompanionAISystem implements System {
  update(world: World, { dt }: StepContext): void {
    const p = world.player;
    for (const s of world.ships) {
      if (s === p || s.status !== 'active') continue;
      if (s.flash > 0) s.flash -= dt;
      this.pilot(world, s, dt);
    }
  }

  private pilot(world: World, s: Ship, dt: number): void {
    const p = world.player;
    const w = s.def.weapon;
    // Look for targets near the player so companions protect rather than wander.
    acquireTarget(world, s, Math.min(LEASH, w.range * 1.3), p.x, p.y);
    const target = findAlien(world.aliens, s.targetId);

    let goalX: number;
    let goalY: number;
    if (target) {
      const d = Math.hypot(target.x - s.x, target.y - s.y);
      const want = CLOSE_IN.has(w.kind) ? w.range * 0.55 : w.range * 0.75;
      const k = d > want ? 1 : -0.4;
      goalX = s.x + ((target.x - s.x) / Math.max(1, d)) * 200 * k;
      goalY = s.y + ((target.y - s.y) / Math.max(1, d)) * 200 * k;
    } else {
      const slot = formationPoint(world, s.slot);
      goalX = slot.x;
      goalY = slot.y;
    }
    // Never drift out of comms range.
    const r = Math.hypot(goalX, goalY);
    if (r > COMMS_RANGE - 150) {
      goalX *= (COMMS_RANGE - 150) / r;
      goalY *= (COMMS_RANGE - 150) / r;
    }

    const dx = goalX - s.x;
    const dy = goalY - s.y;
    const dist = Math.hypot(dx, dy);
    const speed = dist > 40 ? s.def.speed * Math.min(1, dist / 220) : 0;
    s.vx = approach(s.vx, (dx / Math.max(1, dist)) * speed, s.def.handling, dt);
    s.vy = approach(s.vy, (dy / Math.max(1, dist)) * speed, s.def.handling, dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    const inRange = target !== null && Math.hypot(target.x - s.x, target.y - s.y) <= w.range;
    s.firing = inRange;
    // Release a charged heavy shot on a big target or a cluster.
    if (inRange && s.charge >= 1 && target) {
      const cluster = aliensWithin(world.aliens, target.x, target.y, 260).length;
      if (target.def.big || cluster >= 3) s.firing = false;
    }
    steerAim(world, s, dt);
  }
}
