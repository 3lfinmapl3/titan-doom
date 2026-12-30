/**
 * Squad command: calling companions in, sending them back, the Command
 * meter, emergency auto-calls, docked repairs and revive timing.
 *
 * Rules (docs/GAME_DESIGN.md §8):
 * - Calls come from the radial menu and cost Command meter; emergency calls are free.
 * - Called ships fly in over ARRIVAL_SECONDS; sent-back ships fly out and dock.
 * - Docked ships repair slowly; wrecked ships don't.
 * - Out of comms range nobody hears a call, an order or a mayday.
 * - Emergency: at 15% hull one companion is called, at 5% all of them.
 *   Availability depends on difficulty mode and the player's setting.
 * - After an emergency call, Send back stays locked until the player is above 50% hull.
 */
import { MODES } from '../../config/difficulty';
import {
  ARRIVAL_SECONDS, COMMAND_CALL_COST, DEPART_ACCEL, DEPART_MAX_SECONDS, DEPART_OFFSCREEN_MARGIN, DEPART_TOP_SPEED,
  DEPART_TURN_RATE, DOCK_REPAIR_PER_SECOND, EMERGENCY_ALL, EMERGENCY_ONE,
  DEPLOY_MAX, DEPLOY_MIN, FORMATION_RADIUS, MAX_COMPANIONS, PROTECT_SECONDS, SEND_BACK_UNLOCK,
} from '../../config/squad';
import { COMMS_RANGE } from '../../config/arena';
import { shipPower } from '../../config/ships';
import { pilotSkill } from '../../config/pilots';
import { turnToward } from '../../core/math';
import type { Ship, ViewRect } from '../types';
import type { StepContext, System, World } from '../World';

const INBOUND_DISTANCE = 1400;
/** Further than this from every enemy is as good as safe. */
const DEPLOY_CLEARANCE = 1300;

/** Where companion `slot` should sit around the player. */
export function formationPoint(world: World, slot: number): { x: number; y: number } {
  const p = world.player;
  const a = (slot / 4) * Math.PI * 2 + Math.PI / 4;
  return { x: p.x + Math.cos(a) * FORMATION_RADIUS, y: p.y + Math.sin(a) * FORMATION_RADIUS };
}

/** Direction "toward base" from a point: toward the station, or away from the threat if at the station. */
function homeDirection(world: World, x: number, y: number): number {
  if (Math.hypot(x, y) > 300) return Math.atan2(-y, -x);
  return world.rng.range(0, Math.PI * 2);
}

/**
 * A clear spot to bring the player back: just off-screen from where their ship
 * fell, inside comms range, as far from enemies and their shots as possible.
 */
export function deployPoint(world: World): { x: number; y: number } {
  const { deathX, deathY } = world.revive;
  const threats = [
    ...world.aliens.filter((a) => a.alive),
    ...world.portals,
    ...world.projectiles.filter((p) => p.team === 'alien'),
  ];
  let best = { x: 0, y: 0 };
  let bestScore = -Infinity;
  for (let ring = 0; ring < 4; ring++) {
    const d = DEPLOY_MIN + ((DEPLOY_MAX - DEPLOY_MIN) * ring) / 3;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const x = deathX + Math.cos(a) * d;
      const y = deathY + Math.sin(a) * d;
      if (Math.hypot(x, y) > COMMS_RANGE - 300) continue;
      let clear = DEPLOY_CLEARANCE;
      for (const t of threats) clear = Math.min(clear, Math.hypot(t.x - x, t.y - y));
      // Clearance decides; among equally safe spots take the one closest to the action.
      const score = clear - ring * 40;
      if (score > bestScore) [bestScore, best] = [score, { x, y }];
    }
  }
  return best;
}

/** Puts the player's ship at a safe spot, facing the fight, under their control straight away. */
export function deployPlayer(world: World, ship: Ship): void {
  const at = deployPoint(world);
  Object.assign(ship, { x: at.x, y: at.y, vx: 0, vy: 0, status: 'active', alive: true, travel: null, depart: null, emergency: false, charge: 0, thrustX: 0, thrustY: 0, guard: 0, jam: 0, surge: null, dash: null });
  ship.angle = Math.atan2(world.revive.deathY - at.y, world.revive.deathX - at.x);
  ship.aim = ship.angle;
  ship.targetId = null;
  ship.shield = PROTECT_SECONDS;
  world.bus.emit('shipArrived', { id: ship.id });
}

/** Start a companion flying in from off-screen. */
export function flyIn(world: World, ship: Ship, emergency: boolean): void {
  const anchor = world.player;
  const dir = homeDirection(world, anchor.x, anchor.y);
  const fromX = anchor.x + Math.cos(dir) * INBOUND_DISTANCE;
  const fromY = anchor.y + Math.sin(dir) * INBOUND_DISTANCE;
  ship.x = fromX;
  ship.y = fromY;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = dir + Math.PI;
  ship.status = 'inbound';
  ship.alive = true;
  ship.emergency = emergency;
  ship.travel = { fromX, fromY, toX: anchor.x, toY: anchor.y, t: 0, seconds: ARRIVAL_SECONDS };
}

/** Order a companion home: it burns away from its current heading toward base. */
export function flyOut(world: World, ship: Ship): void {
  ship.status = 'returning';
  ship.firing = false;
  ship.travel = null;
  ship.depart = { heading: homeDirection(world, ship.x, ship.y), speed: Math.hypot(ship.vx, ship.vy), age: 0 };
}

function offScreen(x: number, y: number, v: ViewRect): boolean {
  const m = DEPART_OFFSCREEN_MARGIN;
  return x < v.x - m || x > v.x + v.width + m || y < v.y - m || y > v.y + v.height + m;
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export class SquadSystem implements System {
  update(world: World, ctx: StepContext): void {
    const { dt } = ctx;
    const sq = world.squad;
    this.travel(world, dt);
    this.depart(world, dt, ctx.view);
    this.repairDocked(world, dt);
    this.handleRevive(world, dt);
    if (world.noSignal) {
      sq.callRequests.length = sq.sendBackRequests.length = 0;
      sq.sendBackAll = false;
      return;
    }

    // Player orders.
    for (const id of sq.callRequests) {
      const ship = world.ships.find((s) => s.id === id);
      if (ship) this.call(world, ship, false);
    }
    sq.callRequests.length = 0;

    if (!sq.sendBackLocked) {
      const leaving = world.ships.filter((s) => s !== world.player && (s.status === 'active' || s.status === 'inbound') && (sq.sendBackAll || sq.sendBackRequests.includes(s.id)));
      for (const s of leaving) flyOut(world, s);
      if (leaving.length > 0) {
        const who = leaving.length === 1 ? leaving[0]!.def.name.toUpperCase() : 'WINGMEN';
        world.bus.emit('comm', { text: `${who} RETURNING TO BASE`, priority: 'info' });
      }
    }
    sq.sendBackRequests.length = 0;
    sq.sendBackAll = false;

    this.emergency(world);
  }

  /** Call a docked ship in. Returns false if not allowed. */
  private call(world: World, ship: Ship, emergency: boolean): boolean {
    const sq = world.squad;
    if (ship === world.player || ship.status !== 'docked') return false;
    const fielded = world.ships.filter((s) => s !== world.player && (s.status === 'active' || s.status === 'inbound')).length;
    if (fielded >= MAX_COMPANIONS) return false;
    if (!emergency) {
      if (sq.meter < COMMAND_CALL_COST) return false;
      sq.meter -= COMMAND_CALL_COST;
    }
    // Slot: first free formation slot.
    const used = new Set(world.ships.filter((s) => s !== world.player && s.status !== 'docked').map((s) => s.slot));
    for (let i = 0; i < 4; i++) if (!used.has(i)) {
      ship.slot = i;
      break;
    }
    flyIn(world, ship, emergency);
    world.bus.emit('shipCalled', { id: ship.id, ship: ship.def.id, emergency });
    world.bus.emit('comm', {
      text: emergency ? `MAYDAY ANSWERED: ${ship.def.name.toUpperCase()} INBOUND` : `${ship.def.name.toUpperCase()} INBOUND. ETA 3 SECONDS`,
      priority: emergency ? 'alert' : 'info',
    });
    return true;
  }

  private emergency(world: World): void {
    const sq = world.squad;
    const p = world.player;
    if (p.status !== 'active') return;
    const frac = p.hull / p.maxHull;

    // Recovering above 50% unlocks Send back and re-arms the trigger.
    if (frac > SEND_BACK_UNLOCK) {
      sq.sendBackLocked = false;
      sq.emergencyArmed = true;
      sq.emergencyEscalated = false;
    }
    if (frac > EMERGENCY_ONE) return;

    const available = world.callable().sort((a, b) => shipPower(b.def.id) * b.hull - shipPower(a.def.id) * a.hull);
    if (available.length === 0) return;

    if (sq.emergencyArmed) {
      // A new emergency: one ship at 15%, everyone at 5%.
      if (!this.emergencyAllowed(world)) return;
      const all = frac <= EMERGENCY_ALL;
      let called = 0;
      for (const s of available.slice(0, all ? available.length : 1)) if (this.call(world, s, true)) called++;
      if (called === 0) return;
      sq.emergencyArmed = false;
      sq.emergencyEscalated = all;
      sq.sendBackLocked = true;
      sq.emergenciesThisLevel++;
      world.director.current.emergencies++;
    } else if (!sq.emergencyEscalated && frac <= EMERGENCY_ALL) {
      // Same emergency got worse: send everyone (doesn't count as a second emergency).
      for (const s of available) this.call(world, s, true);
      sq.emergencyEscalated = true;
    }
  }

  private emergencyAllowed(world: World): boolean {
    const mode = MODES[world.director.currentMode];
    switch (mode.emergency) {
      case 'never':
        return false;
      case 'always':
        return true;
      case 'oncePerLevel':
        return world.emergencyCalls && world.squad.emergenciesThisLevel < 1;
      case 'director':
        return world.emergencyCalls && world.director.allowEmergency(world.squad.emergenciesThisLevel);
    }
  }

  private travel(world: World, dt: number): void {
    for (const s of world.ships) {
      if (!s.travel) continue;
      const tr = s.travel;
      tr.t = Math.min(1, tr.t + dt / tr.seconds);
      // Inbound ships home in on their moving destination.
      if (s.status === 'inbound') {
        const dest = formationPoint(world, s.slot);
        tr.toX = dest.x;
        tr.toY = dest.y;
      }
      const k = ease(tr.t);
      const nx = tr.fromX + (tr.toX - tr.fromX) * k;
      const ny = tr.fromY + (tr.toY - tr.fromY) * k;
      s.vx = (nx - s.x) / dt;
      s.vy = (ny - s.y) / dt;
      s.x = nx;
      s.y = ny;
      if (Math.hypot(s.vx, s.vy) > 20) s.angle = Math.atan2(s.vy, s.vx);
      if (tr.t < 1) continue;

      s.travel = null;
      if (s.status === 'inbound') {
        s.status = 'active';
        s.decoy = pilotSkill(s.def.tier).decoy;
        s.vx = 0;
        s.vy = 0;
        world.bus.emit('shipArrived', { id: s.id });
      }
    }
  }

  /** Returning ships turn toward base, accelerate past any ship's top speed and dock once off-screen. */
  private depart(world: World, dt: number, view: ViewRect): void {
    for (const s of world.ships) {
      const d = s.depart;
      if (!d || s.status !== 'returning') continue;
      d.age += dt;
      s.angle = turnToward(s.angle, d.heading, DEPART_TURN_RATE * dt);
      d.speed = Math.min(DEPART_TOP_SPEED, d.speed + DEPART_ACCEL * dt);
      s.vx = Math.cos(s.angle) * d.speed;
      s.vy = Math.sin(s.angle) * d.speed;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if ((d.age > 0.4 && offScreen(s.x, s.y, view)) || d.age >= DEPART_MAX_SECONDS) {
        s.depart = null;
        s.status = 'docked';
        s.alive = false;
        s.emergency = false;
        s.vx = 0;
        s.vy = 0;
        world.bus.emit('shipDocked', { id: s.id });
      }
    }
  }

  private repairDocked(world: World, dt: number): void {
    // The pause before a boss is no free repair shop.
    if (world.level.phase === 'break') return;
    for (const s of world.ships) {
      if (s.status === 'docked' && s !== world.player) s.hull = Math.min(s.maxHull, s.hull + s.maxHull * DOCK_REPAIR_PER_SECOND * dt);
    }
  }

  private handleRevive(world: World, dt: number): void {
    const r = world.revive;
    if (r.pending <= 0) return;
    r.pending -= dt;
    if (r.pending <= 0) world.completeRevive();
  }
}
