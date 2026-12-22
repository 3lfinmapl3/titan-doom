/**
 * Turns the joystick intent into player ship movement and keeps the guns
 * locked onto the nearest alien in range (auto-aim).
 */
import { approach, turnToward } from '../../core/math';
import { findAlien, isTargetable, nearestAlien } from '../queries';
import type { StepContext, System, World } from '../World';

const AIM_TURN_RATE = 14; // radians per second
const BODY_TURN_RATE = 9;

export class PlayerControlSystem implements System {
  update(world: World, { dt, intent }: StepContext): void {
    const s = world.player;
    if (!s.alive) return;

    // Joystick length already 0..1; full deflection = top speed.
    const targetVx = intent.moveX * s.def.speed;
    const targetVy = intent.moveY * s.def.speed;
    s.vx = approach(s.vx, targetVx, s.def.handling, dt);
    s.vy = approach(s.vy, targetVy, s.def.handling, dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    // Keep the current target while it's valid and in range; otherwise pick the nearest.
    const range = s.def.weapon.range;
    let target = findAlien(world.aliens, s.targetId);
    if (!target || !isTargetable(target) || Math.hypot(target.x - s.x, target.y - s.y) > range * 1.15) {
      target = nearestAlien(world.aliens, s.x, s.y, range);
    }
    s.targetId = target?.id ?? null;

    const moving = Math.hypot(s.vx, s.vy) > 30;
    const moveHeading = Math.atan2(s.vy, s.vx);
    const aimGoal = target ? Math.atan2(target.y - s.y, target.x - s.x) : moving ? moveHeading : s.aim;
    s.aim = turnToward(s.aim, aimGoal, AIM_TURN_RATE * dt);

    // The hull faces where it's shooting while firing at something, otherwise where it's flying.
    const bodyGoal = intent.fire && target ? s.aim : moving ? moveHeading : s.angle;
    s.angle = turnToward(s.angle, bodyGoal, BODY_TURN_RATE * dt);

    if (s.flash > 0) s.flash -= dt;
  }
}
