/**
 * Wingmen. Each one picks the alien that matters most to the squad, fights it
 * from its weapon's distance while circling, slips the shots it sees coming,
 * uses its specials on crowds, and goes home to be repaired before it is shot
 * down. How well it does all that depends on the ship's Mk (config/pilots.ts).
 */
import { COMMS_RANGE } from '../../config/arena';
import { PILOT_THRUSTERS } from '../../config/flight';
import { pilotSkill, TACTICS } from '../../config/pilots';
import { aliensWithin } from '../queries';
import { danger } from '../pilot/danger';
import { chooseSpecial, chooseTarget, firingPoint } from '../pilot/tactics';
import type { Ship } from '../types';
import type { StepContext, System, World } from '../World';
import { fly } from './flight';
import { steerAim } from './playerControl';
import { formationPoint } from './squad';

/** Companions defend the area around the player, not the whole map. */
const LEASH = 900;

export class CompanionAISystem implements System {
  private think = 0;

  update(world: World, { dt }: StepContext): void {
    const p = world.player;
    this.think -= dt;
    const thinking = this.think <= 0;
    if (thinking) this.think = TACTICS.thinkEvery;
    for (const s of world.ships) {
      if (s === p || s.status !== 'active') continue;
      if (s.flash > 0) s.flash -= dt;
      this.pilot(world, s, dt);
      if (thinking) this.decide(world, s);
    }
  }

  private pilot(world: World, s: Ship, dt: number): void {
    const p = world.player;
    const w = s.def.weapon;
    const skill = pilotSkill(s.def.tier);
    const careful = s.hull < s.maxHull * TACTICS.careful;
    const target = chooseTarget(world, s, Math.min(LEASH, w.range * 1.3 + 150));
    s.targetId = target?.id ?? null;

    const goal = target ? firingPoint(s, target, skill, careful) : formationPoint(world, s.slot);
    // Never drift out of comms range, nor far from the player.
    const lead = Math.hypot(goal.x - p.x, goal.y - p.y);
    if (lead > LEASH) {
      goal.x = p.x + ((goal.x - p.x) * LEASH) / lead;
      goal.y = p.y + ((goal.y - p.y) * LEASH) / lead;
    }
    const r = Math.hypot(goal.x, goal.y);
    if (r > COMMS_RANGE - 150) {
      goal.x *= (COMMS_RANGE - 150) / r;
      goal.y *= (COMMS_RANGE - 150) / r;
    }

    const dx = goal.x - s.x;
    const dy = goal.y - s.y;
    const dist = Math.hypot(dx, dy);
    const throttle = dist > 40 ? Math.min(1, dist / 220) / dist : 0;
    const push = danger(world, s, skill);
    let wantX = dx * throttle + push.x;
    let wantY = dy * throttle + push.y;
    const want = Math.hypot(wantX, wantY);
    if (want > 1) {
      wantX /= want;
      wantY /= want;
    }
    fly(s, wantX, wantY, dt, Math.max(PILOT_THRUSTERS, s.def.tier ?? 0));

    const inRange = target !== null && Math.hypot(target.x - s.x, target.y - s.y) <= w.range;
    s.firing = inRange;
    // Release a charged heavy shot on a big target or a cluster.
    if (inRange && s.charge >= 1 && target) {
      const cluster = aliensWithin(world.aliens, target.x, target.y, 260).length;
      if (target.def.big || cluster >= 3) s.firing = false;
    }
    steerAim(world, s, dt);
  }

  private decide(world: World, s: Ship): void {
    const p = world.player;
    if (world.level.phase !== 'combat') return;
    const needed = p.status === 'active' && p.hull < p.maxHull * TACTICS.loyal;
    if (s.hull < s.maxHull * TACTICS.leave && !needed && !world.noSignal) {
      world.breakOff(s);
      return;
    }
    const skill = pilotSkill(s.def.tier);
    const slot = chooseSpecial(world, s, skill);
    if (slot !== null) world.castSpecial(s, slot, skill.recharge);
  }
}
