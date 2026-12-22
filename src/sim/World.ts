/**
 * World: the battle simulation.
 *
 * Owns all battle state and runs the systems in a fixed order every step.
 * It knows nothing about Phaser, rendering or audio. Those listen to `bus`
 * and read the public state. The HUD changes things only through the command
 * methods at the bottom (callIn, sendBack, advance, resolveDecision...).
 *
 * See docs/modules/SIMULATION.md for the step order and the reasoning behind it.
 */
import { ALIENS, type AlienDef } from '../config/aliens';
import { SERPENT_SEGMENTS, SERPENT_SPACING } from '../config/bosses';
import type { DifficultyMode } from '../config/difficulty';
import { TRAINING_WAVES, wavesInLevel } from '../config/levels';
import { POWERUPS, type PowerUpKind } from '../config/powerups';
import { SHIPS, shipPower, type ShipDef, type ShipId } from '../config/ships';
import { COMMAND_START, FREE_REVIVES, REVIVE_HULL, REVIVE_TECH_COST } from '../config/squad';
import { EventBus } from '../core/EventBus';
import { Rng } from '../core/rng';
import { ThreatDirector } from './director/ThreatDirector';
import type { SkillRecord } from './director/SkillRecord';
import type { SimEvents } from './events';
import { createAlien, createProjectile, createShip, type ProjectileSpec } from './factory';
import { AlienAISystem } from './systems/alienAI';
import { CleanupSystem } from './systems/cleanup';
import { CollisionSystem } from './systems/collision';
import { CommsRangeSystem } from './systems/commsRange';
import { CompanionAISystem } from './systems/companionAI';
import { DirectorSystem } from './systems/directorSystem';
import { DropSystem } from './systems/drops';
import { LevelSystem } from './systems/levelSystem';
import { MotionSystem } from './systems/motion';
import { PlayerControlSystem } from './systems/playerControl';
import { ProjectileSystem } from './systems/projectiles';
import { SquadSystem, flyIn } from './systems/squad';
import { StatusSystem } from './systems/status';
import { WeaponSystem } from './systems/weapons';
import type {
  Alien, BattleOutcome, BattleStats, ControlIntent, Drop, EntityId, FirePool, LevelState, Portal, Projectile,
  ReviveState, Ship, SignalState, SquadState, ViewRect, WaveState,
} from './types';

/** Per-step input handed to every system. */
export interface StepContext {
  dt: number;
  intent: ControlIntent;
  view: ViewRect;
}

export interface System {
  update(world: World, ctx: StepContext): void;
}

/** A ship joining the battle: a base ship type, or a fleet ship's stats with its profile uid. */
export type LineupEntry = ShipId | { def: ShipDef; fleetUid: number };

export interface WorldOptions {
  /** Ship the player flies. */
  leadShip: LineupEntry;
  /** Companions that can be called in (lead excluded). */
  squad: readonly LineupEntry[];
  level: number;
  mode: DifficultyMode;
  emergencyCalls: boolean;
  skill: SkillRecord;
  /** Alien Tech the player owns (for paid revives). */
  tech: number;
  now: number;
  seed?: number;
  bus?: EventBus<SimEvents>;
  /** Berserk rounds special switched on. */
  berserk?: boolean;
  /** Power-ups packed for this battle, used from the HUD. */
  supply?: readonly PowerUpKind[];
  /** Endless mode: levels run back to back; the HUD skips the results between them. */
  endless?: boolean;
  /** Tutorial training range (see config/levels.ts TRAINING_WAVES). */
  training?: boolean;
}

const entry = (e: LineupEntry): { def: ShipDef; fleetUid: number | null } =>
  typeof e === 'string' ? { def: SHIPS[e], fleetUid: null } : e;

export class World {
  readonly bus: EventBus<SimEvents>;
  readonly rng: Rng;
  readonly director: ThreatDirector;

  /** Whole squad for this battle: the player's ship first. */
  readonly ships: Ship[] = [];
  readonly aliens: Alien[] = [];
  readonly projectiles: Projectile[] = [];
  readonly portals: Portal[] = [];
  readonly pools: FirePool[] = [];
  readonly drops: Drop[] = [];

  player: Ship;
  outcome: BattleOutcome = 'running';
  time = 0;
  emergencyCalls: boolean;
  /** Alien Tech available to spend (starts with the profile balance). */
  tech: number;
  /** Player power-ups: kind -> seconds left. */
  readonly buffs = new Map<PowerUpKind, number>();
  /** Packed power-ups not used yet. */
  readonly supply: PowerUpKind[];
  readonly berserk: boolean;
  readonly endless: boolean;
  readonly training: boolean;
  /** Training: the next wave waits while this is true (the Commander releases it). */
  trainingHold = true;
  /** Training: the Commander is guiding (false once the player skips the tutorial). */
  tutorGuided = true;
  /** Player primary volleys fired (Berserk rounds use every 5th). */
  volleys = 0;

  readonly wave: WaveState = { number: 0, total: 0, killed: 0, advanced: false, gapTimer: 1.5 };
  readonly level: LevelState;
  readonly squad: SquadState = {
    meter: COMMAND_START, callRequests: [], sendBackRequests: [], sendBackAll: false,
    emergenciesThisLevel: 0, emergencyArmed: true, emergencyEscalated: false, sendBackLocked: false,
  };
  readonly revive: ReviveState = { freeLeft: FREE_REVIVES, pending: 0, decision: null };
  readonly signal: SignalState = { secondsLeft: null };
  readonly stats: BattleStats = {
    kills: 0, shotsFired: 0, shotsHit: 0, damageTaken: 0, bestMultiKill: 0, revivesUsed: 0, shipsLost: 0,
    expEarned: 0, techEarned: 0, startTime: 0,
  };
  /** Player multi-kill tracker for kill cam. */
  readonly multi = { count: 0, timer: 0 };

  private nextId: EntityId = 1;
  private readonly systems: System[];

  constructor(opts: WorldOptions) {
    this.bus = opts.bus ?? new EventBus<SimEvents>();
    this.rng = new Rng(opts.seed);
    this.emergencyCalls = opts.emergencyCalls;
    this.tech = opts.tech;
    this.director = new ThreatDirector(opts.skill, opts.mode, opts.now);

    this.supply = [...(opts.supply ?? [])];
    this.berserk = opts.berserk ?? false;
    this.endless = opts.endless ?? false;
    this.training = opts.training ?? false;

    const lead = entry(opts.leadShip);
    this.player = createShip(this.newId(), lead.def, 0, 0, 0, lead.fleetUid);
    this.player.status = 'active';
    this.player.alive = true;
    this.ships.push(this.player);
    opts.squad
      .filter((e) => e !== opts.leadShip)
      .map(entry)
      .forEach((e, i) => this.ships.push(createShip(this.newId(), e.def, 0, 0, i, e.fleetUid)));

    const shipLevels = opts.skill.shipLevels[lead.def.id] ?? 0;
    this.director.markNewShip(shipLevels < 3);

    this.level = {
      number: opts.level, waves: wavesInLevel(opts.level), boss: null, phase: 'combat', timer: 0, breakReason: null,
    };
    const boss = this.training ? null : this.director.pickBoss(opts.level);
    if (boss) this.level.boss = boss;
    if (this.training) {
      this.level.waves = TRAINING_WAVES.length;
      this.revive.freeLeft = 99;
    }

    // Order matters: squad orders -> intent -> AI -> weapons -> projectiles -> hits
    // -> status effects -> physics -> pickups -> pacing -> rules -> director -> cleanup.
    this.systems = [
      new SquadSystem(),
      new PlayerControlSystem(),
      new CompanionAISystem(),
      new AlienAISystem(),
      new WeaponSystem(),
      new ProjectileSystem(),
      new CollisionSystem(),
      new StatusSystem(),
      new MotionSystem(),
      new DropSystem(),
      new LevelSystem(),
      new CommsRangeSystem(),
      new DirectorSystem(),
      new CleanupSystem(),
    ];
  }

  newId(): EntityId {
    return this.nextId++;
  }

  /** Advance the simulation by `dt` seconds. Call with a fixed dt. */
  step(ctx: StepContext): void {
    if (this.outcome !== 'running' || this.revive.decision) return;
    if (this.level.phase === 'complete' || this.level.phase === 'failed') return;
    this.time += ctx.dt;
    for (const system of this.systems) system.update(this, ctx);
  }

  // ---------------------------------------------------------------- spawning helpers

  spawnAlien(def: AlienDef, x: number, y: number, opts: { waveId: number | null; warping: boolean; angle?: number }): Alien {
    const alien = createAlien(this.newId(), def, x, y, opts);
    this.aliens.push(alien);
    if (def.behaviour === 'serpent') this.spawnSerpentBody(alien, opts.warping);
    return alien;
  }

  /** A serpent boss comes with its body: segments in a line behind the head, then the tail. */
  private spawnSerpentBody(head: Alien, warping: boolean): void {
    const segments = SERPENT_SEGMENTS + 2 * (head.def.boss?.tier ?? 0);
    const back = head.angle + Math.PI;
    let leader = head;
    for (let i = 0; i <= segments; i++) {
      const def = i === segments ? ALIENS.leviathanTail : ALIENS.leviathanBody;
      const gap = (leader.def.radius + def.radius) * SERPENT_SPACING;
      const part = createAlien(this.newId(), def, leader.x + Math.cos(back) * gap, leader.y + Math.sin(back) * gap, {
        waveId: null, warping, angle: head.angle,
      });
      part.link = leader.id;
      part.owner = head.id;
      this.aliens.push(part);
      leader = part;
    }
  }

  spawnProjectile(p: ProjectileSpec): Projectile {
    const proj = createProjectile(this.newId(), p);
    this.projectiles.push(proj);
    return proj;
  }

  aliveInWave(waveId: number): number {
    let n = 0;
    for (const a of this.aliens) if (a.alive && a.waveId === waveId) n++;
    return n;
  }

  activeShips(): Ship[] {
    return this.ships.filter((s) => s.status === 'active');
  }

  /** Companions that can be called right now. */
  callable(): Ship[] {
    return this.ships.filter((s) => s !== this.player && s.status === 'docked');
  }

  hasBuff(kind: PowerUpKind): boolean {
    return (this.buffs.get(kind) ?? 0) > 0;
  }

  // ---------------------------------------------------------------- player commands (from the HUD)

  callIn(id: EntityId): void {
    this.squad.callRequests.push(id);
  }

  sendBack(id: EntityId): void {
    this.squad.sendBackRequests.push(id);
  }

  sendBackAllCompanions(): void {
    this.squad.sendBackAll = true;
  }

  /** ADVANCE: leave a break, or start the next level after the results. */
  advance(): void {
    if (this.level.phase === 'break') {
      this.level.phase = 'combat';
      this.level.breakReason = null;
      this.wave.gapTimer = 0.5;
    } else if (this.level.phase === 'complete') {
      this.startNextLevel();
    }
  }

  /** Answer to the "ship down" decision when no free revives are left. */
  resolveDecision(choice: 'pay' | 'takeover' | 'abort'): void {
    const d = this.revive.decision;
    if (!d) return;
    this.revive.decision = null;
    if (choice === 'pay' && d.canPay) {
      this.tech -= REVIVE_TECH_COST;
      this.stats.techEarned -= REVIVE_TECH_COST;
      this.queueRevive(true);
    } else if (choice === 'takeover' && d.takeoverId !== null) {
      const ship = this.ships.find((s) => s.id === d.takeoverId);
      if (ship) this.takeOver(ship);
      else this.fail();
    } else {
      this.fail();
    }
  }

  // ---------------------------------------------------------------- squad / life events (used by systems)

  /** Player's ship reached zero hull. */
  onPlayerDown(): void {
    this.director.current.deaths++;
    if (this.revive.freeLeft > 0) {
      this.revive.freeLeft--;
      this.queueRevive(false);
      return;
    }
    const takeover = this.strongestAvailable();
    const canPay = this.tech >= REVIVE_TECH_COST;
    if (!canPay && !takeover) {
      this.fail();
      return;
    }
    this.revive.decision = { canPay, takeoverId: takeover?.id ?? null };
  }

  /** Strongest companion that can take over: active first, then docked. */
  strongestAvailable(): Ship | null {
    const pick = (list: Ship[]) => list.sort((a, b) => shipPower(b.def.id) * (b.hull / b.maxHull) - shipPower(a.def.id) * (a.hull / a.maxHull))[0] ?? null;
    return pick(this.ships.filter((s) => s !== this.player && s.status === 'active')) ?? pick(this.callable());
  }

  takeOver(ship: Ship): void {
    const old = this.player;
    this.player = ship;
    ship.emergency = false;
    if (ship.status === 'docked') flyIn(this, ship, false);
    old.slot = ship.slot;
    this.bus.emit('takeover', { id: ship.id, ship: ship.def.id });
    this.bus.emit('comm', { text: `${ship.def.name.toUpperCase()} TAKING THE LEAD`, priority: 'alert' });
    this.director.markNewShip((this.director.record.shipLevels[ship.def.id] ?? 0) < 3);
  }

  fail(): void {
    this.outcome = 'lost';
    this.level.phase = 'failed';
    this.director.onFailure(Date.now());
  }

  private queueRevive(paid: boolean): void {
    this.revive.pending = 2;
    this.stats.revivesUsed++;
    this.director.current.revives++;
    this.bus.emit('comm', { text: paid ? 'REVIVE AUTHORISED: 1 ALIEN TECH' : `REVIVING. ${this.revive.freeLeft} FREE REVIVES LEFT`, priority: 'info' });
    this.bus.emit('revived', { id: this.player.id, paid });
  }

  /** Called by SquadSystem when a pending revive completes. */
  completeRevive(): void {
    const p = this.player;
    p.hull = p.maxHull * REVIVE_HULL;
    flyIn(this, p, false);
  }

  private startNextLevel(): void {
    const l = this.level;
    l.number++;
    l.waves = wavesInLevel(l.number);
    l.boss = this.director.pickBoss(l.number);
    l.phase = 'combat';
    l.breakReason = null;
    this.wave.number = 0;
    this.wave.total = 0;
    this.wave.killed = 0;
    this.wave.advanced = false;
    this.wave.gapTimer = 1.5;
    this.revive.freeLeft = FREE_REVIVES;
    this.squad.emergenciesThisLevel = 0;
    this.squad.emergencyArmed = true;
    this.buffs.clear();
    // Results are per level.
    Object.assign(this.stats, { kills: 0, shotsFired: 0, shotsHit: 0, damageTaken: 0, bestMultiKill: 0, revivesUsed: 0, shipsLost: 0, expEarned: 0, techEarned: 0, startTime: this.time });
  }

  /** Grants a power-up to the player (from a drop or the Store). */
  /** Uses a packed power-up (HUD button). */
  useSupply(index: number): boolean {
    const kind = this.supply[index];
    if (!kind || this.player.status !== 'active') return false;
    this.supply.splice(index, 1);
    this.grantPowerUp(kind);
    this.bus.emit('supplyUsed', { kind });
    return true;
  }

  grantPowerUp(kind: PowerUpKind): void {
    if (kind === 'repair') {
      const p = this.player;
      p.hull = Math.min(p.maxHull, p.hull + p.maxHull * 0.35);
      return;
    }
    // Keep at most two timed effects: the newest replaces the one closest to expiring.
    if (!this.buffs.has(kind) && this.buffs.size >= 2) {
      let oldest: PowerUpKind | null = null;
      let least = Infinity;
      for (const [k, t] of this.buffs) if (t < least) [least, oldest] = [t, k];
      if (oldest) this.buffs.delete(oldest);
    }
    this.buffs.set(kind, POWERUPS[kind].seconds);
  }
}
