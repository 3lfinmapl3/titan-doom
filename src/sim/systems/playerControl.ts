/**
 * Turns the joystick intent into player ship movement and keeps the guns
 * locked onto the nearest alien in range (auto-aim). Firing itself happens in
 * WeaponSystem; this only records that FIRE is held.
 */
import { approach, turnToward } from '../../core/math';
import { PROTECT_FIRE_GRACE, PROTECT_SECONDS } from '../../config/squad';
import { findAlien, isTargetable, nearestAlien } from '../queries';
import type { Ship } from '../types';
import type { StepContext, System, World } from '../World';

const AIM_TURN_RATE = 14; // radians per second
const BODY_TURN_RATE = 9;

/** Keeps `s.targetId` on a valid alien within range, re-acquiring when needed. Shared with companions. */
export function acquireTarget(world: World, s: Ship, range: number, fromX = s.x, fromY = s.y): void {
  let target = findAlien(world.aliens, s.targetId);
  if (!target || !isTargetable(target) || Math.hypot(target.x - s.x, target.y - s.y) > range * 1.15) {
    target = nearestAlien(world.aliens, fromX, fromY, range);
  }
  s.targetId = target?.id ?? null;
}

/** Turns guns toward the target (or travel direction) and the hull toward guns/travel. */
export function steerAim(world: World, s: Ship, dt: number): void {
  const target = findAlien(world.aliens, s.targetId);
  const moving = Math.hypot(s.vx, s.vy) > 30;
  const moveHeading = Math.atan2(s.vy, s.vx);
  const aimGoal = target ? Math.atan2(target.y - s.y, target.x - s.x) : moving ? moveHeading : s.aim;
  s.aim = turnToward(s.aim, aimGoal, AIM_TURN_RATE * dt);
  const bodyGoal = s.firing && target ? s.aim : moving ? moveHeading : s.angle;
  s.angle = turnToward(s.angle, bodyGoal, BODY_TURN_RATE * dt);
}

export class PlayerControlSystem implements System {
  update(world: World, { dt, intent }: StepContext): void {
    const s = world.player;
    if (s.flash > 0) s.flash -= dt;
    if (s.status !== 'active') {
      s.firing = false;
      return;
    }

    // Joystick length already 0..1; full deflection = top speed.
    s.vx = approach(s.vx, intent.moveX * s.def.speed, s.def.handling, dt);
    s.vy = approach(s.vy, intent.moveY * s.def.speed, s.def.handling, dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.firing = intent.fire;
    if (s.shield > 0) {
      s.shield -= dt;
      // Opening fire gives the protection up; the grace keeps a held trigger from wasting it.
      if (s.shield > PROTECT_SECONDS - PROTECT_FIRE_GRACE) s.firing = false;
      else if (s.firing) s.shield = 0;
    }

    acquireTarget(world, s, s.def.weapon.range);
    steerAim(world, s, dt);
  }
}
