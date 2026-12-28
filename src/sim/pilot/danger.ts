/**
 * What a wingman should get away from: shots that are going to hit it, aliens
 * that hurt by touch or are about to lunge, and other wingmen in its way.
 * Returned as a push, length about 1 for "move" and more for "move now".
 */
import { TACTICS, type PilotSkill } from '../../config/pilots';
import type { Alien, Projectile, Ship } from '../types';
import type { World } from '../World';

export interface Push {
  x: number;
  y: number;
}

const MELEE: ReadonlySet<string> = new Set(['swarmer', 'stalker', 'tank', 'warlord', 'dasher']);

/** The same pilot always notices (or misses) the same shot, instead of rolling again every frame. */
const notices = (s: Ship, p: Projectile, share: number): boolean => ((p.id * 7919 + s.id * 104729) % 100) / 100 < share;

export function danger(world: World, s: Ship, skill: PilotSkill): Push {
  const push = { x: 0, y: 0 };
  for (const p of world.projectiles) if (p.team === 'alien' && p.life > 0 && notices(s, p, skill.notice)) sidestep(push, s, p, skill.foresight);
  for (const a of world.aliens) if (a.alive && a.phase === 'active' && a.berserk <= 0 && a.frozen <= 0) giveRoom(push, s, a);
  for (const o of world.ships) {
    if (o === s || o.status !== 'active') continue;
    away(push, s, o.x, o.y, TACTICS.spacing, 0.6);
  }
  return push;
}

/** Steps out of the line of a shot, to whichever side is shorter. */
function sidestep(push: Push, s: Ship, p: Projectile, foresight: number): void {
  const rx = s.x - p.x;
  const ry = s.y - p.y;
  const vx = p.vx - s.vx * 0.5;
  const vy = p.vy - s.vy * 0.5;
  const v2 = vx * vx + vy * vy;
  if (v2 < 1) return;
  // When it comes closest, and by how much it misses then.
  const t = (rx * vx + ry * vy) / v2;
  if (t < 0 || t > Math.min(foresight, p.life)) return;
  const mx = rx - vx * t;
  const my = ry - vy * t;
  const miss = Math.hypot(mx, my);
  const room = p.radius + s.def.radius + TACTICS.margin;
  if (miss > room) return;
  const k = (1.2 + 2 * (1 - t / foresight)) * (1 - (miss / room) * 0.5);
  if (miss > 2) {
    push.x += (mx / miss) * k;
    push.y += (my / miss) * k;
  } else {
    // Dead centre: break to the side it is already moving to.
    const l = Math.sqrt(v2);
    const side = -vy * s.vx + vx * s.vy >= 0 ? 1 : -1;
    push.x += (-vy / l) * side * k;
    push.y += (vx / l) * side * k;
  }
}

function giveRoom(push: Push, s: Ship, a: Alien): void {
  const reach = a.def.radius + s.def.radius;
  if (a.def.proximityBomb && a.armed) {
    away(push, s, a.x, a.y, a.def.proximityBomb.radius + 90, 3);
    return;
  }
  const b = a.def.behaviour;
  if (a.actionState === 'dash' || a.actionState === 'windup') {
    // Out of the lane it will come down, not straight back along it.
    const dx = s.x - a.x;
    const dy = s.y - a.y;
    const ux = Math.cos(a.angle);
    const uy = Math.sin(a.angle);
    const along = dx * ux + dy * uy;
    const across = -dx * uy + dy * ux;
    if (along > 0 && along < 620 && Math.abs(across) < reach + 45) {
      const side = across >= 0 ? 1 : -1;
      push.x += -uy * side * 1.8;
      push.y += ux * side * 1.8;
    }
  }
  if (MELEE.has(b)) away(push, s, a.x, a.y, reach + TACTICS.berth, 1.3);
}

function away(push: Push, s: Ship, x: number, y: number, room: number, strength: number): void {
  const dx = s.x - x;
  const dy = s.y - y;
  const d = Math.max(1, Math.hypot(dx, dy));
  if (d >= room) return;
  const k = strength * (1 - d / room);
  push.x += (dx / d) * k;
  push.y += (dy / d) * k;
}
