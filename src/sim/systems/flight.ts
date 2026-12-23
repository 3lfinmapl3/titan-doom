/**
 * Moves a ship with momentum. Shared by the player and the companion pilots.
 *
 * Speed is split into the part along the stick and the part across it. The
 * first is brought to the wanted speed by the engines, the second is leftover
 * slide that the thrusters fight at their GRIP rate: that is the drift.
 */
import { AVERAGE_HANDLING, GRIP, MAX_THRUSTERS, THRUST } from '../../config/flight';
import { clamp } from '../../core/math';
import type { Ship } from '../types';

const toward = (v: number, goal: number, step: number): number => (Math.abs(goal - v) <= step ? goal : v + Math.sign(goal - v) * step);

/** Top speed right now, with any boost or slowdown from a special. */
export const topSpeed = (s: Ship): number => s.def.speed * (s.surge?.mul ?? 1);

/** `wantX/Y` is the stick, length 0..1. `level` overrides the ship's thruster level. */
export function fly(s: Ship, wantX: number, wantY: number, dt: number, level = s.def.tier ?? 0): void {
  if (s.dash) {
    s.vx = s.dash.vx;
    s.vy = s.dash.vy;
  } else {
    const l = clamp(level, 0, MAX_THRUSTERS);
    const k = (s.def.handling / AVERAGE_HANDLING) * dt;
    const grip = GRIP[l]! * k;
    const throttle = Math.min(1, Math.hypot(wantX, wantY));
    if (throttle < 0.05) {
      const v = Math.hypot(s.vx, s.vy);
      const left = Math.max(0, v - grip) / Math.max(1e-6, v);
      s.vx *= left;
      s.vy *= left;
    } else {
      const dx = wantX / Math.hypot(wantX, wantY);
      const dy = wantY / Math.hypot(wantX, wantY);
      const along = s.vx * dx + s.vy * dy;
      const across = -s.vx * dy + s.vy * dx;
      const goal = topSpeed(s) * throttle;
      const push = along >= 0 && along < goal ? THRUST[l]! * k : grip;
      const a = toward(along, goal, push);
      const c = toward(across, 0, grip);
      s.vx = a * dx - c * dy;
      s.vy = a * dy + c * dx;
    }
  }
  s.thrustX = wantX;
  s.thrustY = wantY;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
}

/** How hard the ship is sliding against its own engines, 0..1 (for effects and sound). */
export function drift(s: Ship): number {
  const v = Math.hypot(s.vx, s.vy);
  const throttle = Math.hypot(s.thrustX, s.thrustY);
  if (v < 60) return 0;
  const fast = Math.min(1, v / s.def.speed);
  if (throttle < 0.05) return fast * 0.6;
  // 0 when the engines push along the motion, 1 when they push across or against it.
  const cos = (s.vx * s.thrustX + s.vy * s.thrustY) / (v * throttle);
  return fast * Math.min(1, 1 - cos);
}
