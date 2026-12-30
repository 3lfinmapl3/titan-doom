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
import type { Alien, Ship } from '../types';
import type { StepContext, System, World } from '../World';
import { fly } from './flight';
import { steerAim } from './playerControl';
import { playersOwn } from './drops';
import { formationPoint } from './squad';

/** Companions defend the area around the player, not the whole map. */
const LEASH = 900;
/** What an order changes: how far from the player it looks for enemies, how near its place is, and how close it goes in. */
const ORDERS = { with: { sight: 480, place: 170 }, on: { sight: 1500, near: 0.45, weave: 0.42, pace: 1.7 } } as const;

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
      s.decoy = Math.max(0, s.decoy - dt);
      s.boost = Math.max(0, s.boost - dt);
      this.pilot(world, s, dt);
      if (thinking) this.decide(world, s);
    }
  }

  private pilot(world: World, s: Ship, dt: number): void {
    if (s.stall > 0) {
      s.stall -= dt;
      s.firing = false;
      s.charge = 0;
      fly(s, 0, 0, dt);
      return;
    }
    const p = world.player;
    const w = s.def.weapon;
    const skill = pilotSkill(s.def.tier);
    const careful = s.hull < s.maxHull * TACTICS.careful;
    const target = chooseTarget(world, s, s.order ? ORDERS[s.order].sight : Math.min(LEASH, w.range * 1.3 + 150));
    s.targetId = target?.id ?? null;

    const goal = this.pickup(world, s) ?? this.place(world, s) ?? (target ? this.charge(world, s, target) ?? firingPoint(s, target, skill, careful) : formationPoint(world, s.slot));
    // Never drift out of comms range, nor far from the player.
    const lead = Math.hypot(goal.x - p.x, goal.y - p.y);
    if (lead > LEASH) {
      goal.x = p.x + ((goal.x - p.x) * LEASH) / lead;
      goal.y = p.y + ((goal.y - p.y) * LEASH) / lead;
    }
    const r = Math.hypot(goal.x, goal.y);
    if (!world.scripted && r > COMMS_RANGE - 150) {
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

  /** Told to stay: its place is at the player's side, wherever the enemy is. */
  private place(world: World, s: Ship): { x: number; y: number } | null {
    if (s.order !== 'with') return null;
    const p = world.player;
    const a = p.angle + Math.PI * 0.62;
    return { x: p.x + Math.cos(a) * ORDERS.with.place, y: p.y + Math.sin(a) * ORDERS.with.place };
  }

  /** Told to go in: straight at the enemy, weaving from side to side in front of its nose. Whoever circles one enemy for ever isn't there for the next. */
  private charge(world: World, s: Ship, a: Alien): { x: number; y: number } | null {
    if (s.order !== 'on') return null;
    const { near, weave, pace } = ORDERS.on;
    const at = Math.atan2(s.y - a.y, s.x - a.x) + Math.sin(world.time * pace + s.id) * weave;
    const want = Math.max(a.def.radius + s.def.radius + 40, s.def.weapon.range * near);
    return { x: a.x + Math.cos(at) * want, y: a.y + Math.sin(at) * want };
  }

  /** Something lying about that this one could use and the player isn't after. */
  private pickup(world: World, s: Ship): { x: number; y: number } | null {
    const hurt = s.hull < s.maxHull * TACTICS.thirsty;
    const p = world.player;
    // Beyond its leash it could only hover in front of it.
    const near = (o: { x: number; y: number }): boolean => Math.hypot(o.x - p.x, o.y - p.y) < LEASH - 30;
    const d = world.drops.find((o) => o.kind !== 'tech' && near(o) && (o.kind === 'repair' ? hurt : s.boost <= 0)
      && Math.hypot(o.x - s.x, o.y - s.y) < (o.kind === 'repair' ? TACTICS.reach : TACTICS.reach / 2) && !playersOwn(world, o));
    return d ? { x: d.x, y: d.y } : null;
  }

  private decide(world: World, s: Ship): void {
    const p = world.player;
    if (world.level.phase !== 'combat') return;
    const needed = p.status === 'active' && p.hull < p.maxHull * TACTICS.loyal;
    if (s.hull < s.maxHull * TACTICS.leave && !needed && !world.noSignal && !world.scripted) {
      world.breakOff(s);
      return;
    }
    const skill = pilotSkill(s.def.tier);
    const slot = chooseSpecial(world, s, skill);
    if (slot !== null) world.castSpecial(s, slot, skill.recharge);
  }
}
