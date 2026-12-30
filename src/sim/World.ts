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
import { COMMS_RANGE } from '../config/arena';
import { SERPENT_SEGMENTS, SERPENT_SPACING } from '../config/bosses';
import type { DifficultyMode } from '../config/difficulty';
import { TRAINING_WAVES, wavesInLevel } from '../config/levels';
import { POWERUPS, REPAIR_AMOUNT, WING_REPAIR, type PowerUpKind } from '../config/powerups';
import { SHIPS, shipPower, type ShipDef, type ShipId } from '../config/ships';
import { specialById } from '../config/specials';
import { COMMAND_START, CRUISE_SECONDS, FREE_REVIVES, PROTECT_SECONDS, REVIVE_HULL, REVIVE_SECONDS, reviveCost } from '../config/squad';
import { EventBus } from '../core/EventBus';
import { Rng } from '../core/rng';
import type { RankVerdict } from './director/rank';
import type { LevelOutcome, LevelReport } from './director/report';
import { emptyTeam, type TeamStats } from './director/teamwork';
import { ThreatDirector } from './director/ThreatDirector';
import { HazardDirector } from './director/HazardDirector';
import type { SkillRecord } from './director/SkillRecord';
import type { SimEvents } from './events';
import { createAlien, createProjectile, createShip, type ProjectileSpec } from './factory';
import { HazardField, type Device } from './hazards/HazardField';
import { SpecialSystem } from './specials';
import { AlienAISystem } from './systems/alienAI';
import { CleanupSystem } from './systems/cleanup';
import { CollisionSystem } from './systems/collision';
import { CommsRangeSystem } from './systems/commsRange';
import { CompanionAISystem } from './systems/companionAI';
import { DirectorSystem } from './systems/directorSystem';
import { DropSystem } from './systems/drops';
import { HazardSystem } from './systems/hazards';
import { HazardSenseSystem } from './systems/hazardSense';
import { LevelSystem } from './systems/levelSystem';
import { MotionSystem } from './systems/motion';
import { PlayerControlSystem } from './systems/playerControl';
import { ProjectileSystem } from './systems/projectiles';
import { deployPlayer, flyOut, SquadSystem } from './systems/squad';
import { StatusSystem } from './systems/status';
import { WreckerSystem } from './systems/wreckers';
import { WreckageSystem, type Hulk, type Wreck } from './systems/wreckage';
import { TeamworkSystem } from './systems/teamwork';
import { WeaponSystem } from './systems/weapons';
import type {
  Alien, BattleOutcome, BattleStats, ControlIntent, Drop, EntityId, FirePool, LevelState, Portal, Projectile,
  ReviveState, Ship, SignalState, SquadState, ViewRect, WaveState, Zone,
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
  /** Power-ups packed for this battle, used from the HUD. */
  supply?: readonly PowerUpKind[];
  /** Tutorial training range (see config/levels.ts TRAINING_WAVES). */
  training?: boolean;
  /** Story mission: src/story places everything. No waves, ranking, comms range or lost ships. */
  scripted?: boolean;
  /** Fill space with drifting rocks and devices (Endless). Story missions fill it themselves. */
  hazards?: boolean;
  /** Levels open at a new place, already at full speed. */
  arrival?: boolean;
}

const emptyStats = (startTime = 0): BattleStats => ({
  kills: 0, shotsFired: 0, shotsHit: 0, damageTaken: 0, bestMultiKill: 0, revivesUsed: 0, shipsLost: 0,
  expEarned: 0, techEarned: 0, techSpent: 0, dodges: 0, hitsTaken: 0, supportKills: 0, trapKills: 0, startTime,
});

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
  /** What specials leave in the world: rings, beams, wells, mines. */
  readonly zones: Zone[] = [];
  readonly drops: Drop[] = [];
  /** Big aliens going down, and the pieces they throw. */
  readonly hulks: Hulk[] = [];
  readonly wrecks: Wreck[] = [];
  /** Rocks, comets and devices drifting around the player. */
  readonly hazards: HazardField;

  player: Ship;
  outcome: BattleOutcome = 'running';
  time = 0;
  emergencyCalls: boolean;
  /** Story missions: the player's hull never falls below this share of full. */
  hullFloor = 0;
  /** The same for a wingman, who can then never be lost. */
  wingFloor = 0;
  /** The pod or mine the player's next tap would set off (systems/detonators.ts). */
  detonator: Device | null = null;
  /** Alien Tech available to spend (starts with the profile balance). */
  tech: number;
  /** Player power-ups: kind -> seconds left. */
  readonly buffs = new Map<PowerUpKind, number>();
  /** Packed power-ups not used yet. */
  readonly supply: PowerUpKind[];
  readonly training: boolean;
  readonly scripted: boolean;
  /** Seconds nothing can hurt a hero ship: the camera is busy with a kill. */
  calm = 0;
  /** Seconds the ship still flies itself after entering a level at speed. */
  cruise = 0;
  /** Training: the next wave waits while this is true (the Commander releases it). */
  trainingHold = true;
  /** Training: the Commander is guiding (false once the player skips the tutorial). */
  tutorGuided = true;

  readonly wave: WaveState = { number: 0, total: 0, killed: 0, advanced: false, gapTimer: 1.5 };
  readonly level: LevelState;
  readonly squad: SquadState = {
    meter: COMMAND_START, callRequests: [], sendBackRequests: [], sendBackAll: false,
    emergenciesThisLevel: 0, emergencyArmed: true, emergencyEscalated: false, sendBackLocked: false,
  };
  readonly revive: ReviveState = { freeLeft: FREE_REVIVES, pending: 0, paid: 0, decision: null, deathX: 0, deathY: 0 };
  readonly signal: SignalState = { secondsLeft: null };
  readonly stats: BattleStats = emptyStats();
  /** How the player works with their wingmen this level. */
  team: TeamStats;
  /** Score and rank verdict of the level that just ended; null while one is being flown. */
  result: { report: LevelReport; verdict: RankVerdict } | null = null;
  /** Player multi-kill tracker for kill cam. */
  readonly multi = { count: 0, timer: 0 };

  private nextId: EntityId = 1;
  private readonly arrival: boolean;
  /** The ship the player chose to lead with; it leads again in every new level. */
  private readonly lead: Ship;
  private readonly systems: System[];
  private readonly teamwork = new TeamworkSystem();
  private readonly specials = new SpecialSystem();

  constructor(opts: WorldOptions) {
    this.bus = opts.bus ?? new EventBus<SimEvents>();
    this.rng = new Rng(opts.seed);
    // Its own dice, so scenery never changes what the waves do.
    this.hazards = new HazardField(this, new Rng((opts.seed ?? Date.now()) ^ 0x5eed));
    this.emergencyCalls = opts.emergencyCalls;
    this.tech = opts.tech;
    this.director = new ThreatDirector(opts.skill, opts.mode, opts.now);

    this.supply = [...(opts.supply ?? [])];
    this.scripted = opts.scripted ?? false;
    // A story mission forgives like the training range: nothing counts, and the ship always comes back.
    this.training = this.scripted || (opts.training ?? false);

    const lead = entry(opts.leadShip);
    this.player = createShip(this.newId(), lead.def, 0, 0, 0, lead.fleetUid);
    this.player.status = 'active';
    this.player.alive = true;
    this.ships.push(this.player);
    this.lead = this.player;
    this.arrival = (opts.arrival ?? false) && !this.training;
    opts.squad
      .filter((e) => e !== opts.leadShip)
      .map(entry)
      .forEach((e, i) => this.ships.push(createShip(this.newId(), e.def, 0, 0, i, e.fleetUid)));

    this.team = emptyTeam(this.ships.length - 1);

    const shipLevels = opts.skill.shipLevels[lead.def.id] ?? 0;
    this.director.markNewShip(shipLevels < 3);

    this.level = {
      number: opts.level, waves: wavesInLevel(opts.level), boss: null, phase: 'combat', timer: 0, breakReason: null, repairs: 0,
    };
    const boss = this.training ? null : this.director.pickBoss(opts.level);
    if (boss) this.level.boss = boss;
    if (this.training) {
      this.level.waves = TRAINING_WAVES.length;
      this.revive.freeLeft = 99;
    }

    if (this.arrival) this.arrive();

    // Order matters: squad orders -> intent -> AI -> weapons -> projectiles -> scenery -> hits
    // -> status effects -> physics -> pickups -> pacing -> rules -> director -> cleanup.
    this.systems = [
      new SquadSystem(),
      new PlayerControlSystem(),
      new CompanionAISystem(),
      new AlienAISystem(),
      new HazardSenseSystem(),
      new WeaponSystem(),
      this.specials,
      new ProjectileSystem(),
      new WreckerSystem(),
      new HazardSystem(),
      new CollisionSystem(),
      new WreckageSystem(),
      new StatusSystem(),
      new MotionSystem(),
      new DropSystem(),
      this.teamwork,
      new LevelSystem(),
      new CommsRangeSystem(),
      new DirectorSystem(),
      ...(opts.hazards && !this.training ? [new HazardDirector()] : []),
      new CleanupSystem(),
    ];
  }

  newId(): EntityId {
    return this.nextId++;
  }

  /** Advance the simulation by `dt` seconds. Call with a fixed dt. */
  step(ctx: StepContext): void {
    if (this.outcome !== 'running' || this.revive.decision) return;
    // A story flight goes on while its last picture fades.
    if (this.level.phase === 'failed' || (this.level.phase === 'complete' && !this.scripted)) return;
    this.time += ctx.dt;
    this.calm = Math.max(0, this.calm - ctx.dt);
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

  /** Out of comms range nobody hears an order. */
  get noSignal(): boolean {
    return this.signal.secondsLeft !== null;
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

  /** SHIP DOWN panel: spend a revive. Returns false if the player can't. */
  chooseRevive(): boolean {
    const d = this.revive.decision;
    if (!d?.canRevive) return false;
    this.revive.decision = null;
    if (d.cost > 0) {
      this.tech -= d.cost;
      this.stats.techSpent += d.cost;
      this.revive.paid++;
    } else {
      this.revive.freeLeft--;
    }
    this.queueRevive(d.cost);
    return true;
  }

  /** SHIP DOWN panel: lead with this wingman, at whatever hull it has. */
  chooseTakeOver(id: EntityId): boolean {
    const ship = this.takeOverList().find((s) => s.id === id);
    if (!this.revive.decision || !ship) return false;
    this.revive.decision = null;
    this.takeOver(ship);
    return true;
  }

  /** SHIP DOWN panel: give up the level. */
  chooseAbort(): void {
    if (!this.revive.decision) return;
    this.revive.decision = null;
    this.fail();
  }

  /** The player walks out of an unfinished level: it counts as a loss. */
  forfeit(): void {
    if (this.outcome !== 'running' || this.result || this.training) return;
    this.outcome = 'lost';
    this.level.phase = 'failed';
    this.director.onFailure(Date.now());
    this.closeLevel('forfeit');
  }

  // ---------------------------------------------------------------- squad / life events (used by systems)

  /** Player's ship reached zero hull. */
  onPlayerDown(): void {
    const r = this.revive;
    this.director.current.deaths++;
    r.deathX = this.player.x;
    r.deathY = this.player.y;
    if (this.training) {
      this.queueRevive(0); // the range just puts the recruit back in
      return;
    }
    const cost = r.freeLeft > 0 ? 0 : reviveCost(r.paid);
    const canRevive = this.tech >= cost;
    const canTakeOver = this.takeOverList().length > 0;
    if (!canRevive && !canTakeOver) this.fail();
    else r.decision = { cost, canRevive, canTakeOver };
  }

  /** Wingmen the player could lead with: higher Mk first, then the healthiest. */
  takeOverList(): Ship[] {
    return this.ships
      .filter((s) => s !== this.player && s.status !== 'wrecked' && s.status !== 'scrapped')
      .sort((a, b) => (b.def.tier ?? 0) - (a.def.tier ?? 0) || b.hull / b.maxHull - a.hull / a.maxHull);
  }

  /** Strongest companion that can take over: active first, then docked. */
  strongestAvailable(): Ship | null {
    const pick = (list: Ship[]) => list.sort((a, b) => shipPower(b.def.id) * (b.hull / b.maxHull) - shipPower(a.def.id) * (a.hull / a.maxHull))[0] ?? null;
    return pick(this.ships.filter((s) => s !== this.player && s.status === 'active')) ?? pick(this.callable());
  }

  /** A badly hit wingman heads home by itself; it can be called again. */
  breakOff(ship: Ship): void {
    if (ship.emergency) this.squad.sendBackLocked = false;
    flyOut(this, ship);
    this.bus.emit('comm', { text: `${ship.def.name.toUpperCase()} IS HIT. HEADING HOME`, priority: 'info' });
  }

  takeOver(ship: Ship): void {
    const old = this.player;
    this.revive.deathX = old.x;
    this.revive.deathY = old.y;
    this.player = ship;
    ship.emergency = false;
    // Already in the fight: take the controls where it is. Otherwise launch it to a safe spot.
    if (ship.status === 'active') ship.shield = PROTECT_SECONDS;
    else deployPlayer(this, ship);
    old.slot = ship.slot;
    this.bus.emit('takeover', { id: ship.id, ship: ship.def.id });
    this.director.markNewShip((this.director.record.shipLevels[ship.def.id] ?? 0) < 3);
  }

  fail(): void {
    this.outcome = 'lost';
    this.level.phase = 'failed';
    this.director.onFailure(Date.now());
    this.closeLevel('failed');
  }

  /** Scores the level that just ended and lets the rank ladder judge it (once per level). */
  closeLevel(outcome: LevelOutcome): void {
    if (this.result || this.training) return;
    if (outcome === 'cleared') this.teamwork.settle(this);
    const s = this.stats;
    const p = this.player;
    this.result = this.director.finishLevel({
      level: this.level.number,
      outcome,
      ranked: this.director.countsForRank(outcome === 'cleared'),
      weapon: p.def.weapon.kind,
      shotsFired: s.shotsFired,
      shotsHit: Math.min(s.shotsHit, s.shotsFired),
      hullLeft: Math.max(0, p.hull / p.maxHull),
      revives: s.revivesUsed,
      maydays: this.squad.emergenciesThisLevel,
      kills: s.kills,
      bestMultiKill: s.bestMultiKill,
      supportKills: s.supportKills,
      bossBeaten: outcome === 'cleared' && this.level.boss !== null,
      team: this.team,
    });
  }

  private queueRevive(cost: number): void {
    this.revive.pending = REVIVE_SECONDS;
    this.stats.revivesUsed++;
    this.director.current.revives++;
    this.bus.emit('revived', { id: this.player.id, paid: cost > 0 });
  }

  /** Called by SquadSystem when a pending revive completes. */
  completeRevive(): void {
    const p = this.player;
    p.hull = p.maxHull * REVIVE_HULL;
    deployPlayer(this, p);
    // Out here there is no station to launch from: carry on where the ship went down.
    if (this.scripted) {
      p.x = this.revive.deathX;
      p.y = this.revive.deathY;
    }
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
    this.revive.paid = 0;
    this.team = emptyTeam(this.ships.filter((s) => s !== this.player && s.status !== 'wrecked' && s.status !== 'scrapped').length);
    this.result = null;
    l.repairs = 0;
    this.squad.emergenciesThisLevel = 0;
    this.squad.emergencyArmed = true;
    this.squad.sendBackLocked = false;
    this.refit();
    if (this.arrival) this.arrive();
    this.buffs.clear();
    this.zones.length = this.hulks.length = this.wrecks.length = 0;
    for (const s of this.ships) for (const sp of s.specials) sp.left = 0;
    // Results are per level.
    Object.assign(this.stats, emptyStats(this.time));
  }

  /** Between levels the deck crew has time for everything: every ship is as good as new, wrecks included. */
  private refit(): void {
    const old = this.player;
    if (old !== this.lead && this.lead.status !== 'scrapped') {
      this.player = this.lead;
      this.lead.status = 'active';
      Object.assign(this.lead, { x: old.x, y: old.y, alive: true, travel: null, depart: null });
      old.status = 'docked';
      old.alive = false;
    }
    for (const s of this.ships) {
      if (s.status === 'scrapped') continue;
      s.hull = s.maxHull;
      if (s.status === 'wrecked') s.status = 'docked';
    }
  }

  /** Enters a level at full speed, somewhere new, heading roughly for the middle. */
  private arrive(): void {
    const p = this.player;
    const from = this.rng.range(0, Math.PI * 2);
    const far = COMMS_RANGE * this.rng.range(0.12, 0.42);
    const heading = from + Math.PI + this.rng.range(-1.1, 1.1);
    const [dx, dy] = [Math.cos(from) * far - p.x, Math.sin(from) * far - p.y];
    this.projectiles.length = this.pools.length = this.drops.length = 0;
    for (const s of this.ships) {
      if (s.status !== 'active') continue;
      s.x += dx;
      s.y += dy;
      s.angle = s.aim = heading;
      s.vx = Math.cos(heading) * p.def.speed;
      s.vy = Math.sin(heading) * p.def.speed;
    }
    this.cruise = CRUISE_SECONDS;
  }

  /** Fires a special from the player's loadout (HUD button). Returns false if it isn't ready. */
  useSpecial(slot: number): boolean {
    return this.castSpecial(this.player, slot);
  }

  castSpecial(s: Ship, slot: number, recharge = 1): boolean {
    const sp = s.specials[slot];
    const def = sp && specialById(sp.id);
    if (!sp || !def || sp.left > 0 || s.status !== 'active' || this.level.phase !== 'combat') return false;
    sp.left = def.cooldown * recharge;
    this.bus.emit('specialUsed', { shipId: s.id, id: def.id, x: s.x, y: s.y, color: s.def.color });
    this.specials.start(this, s, def);
    return true;
  }

  /** Uses a packed power-up (HUD button). */
  useSupply(index: number): boolean {
    const kind = this.supply[index];
    if (!kind || this.player.status !== 'active') return false;
    this.supply.splice(index, 1);
    this.grantPowerUp(kind);
    this.bus.emit('supplyUsed', { kind });
    return true;
  }

  /** Grants a power-up to the player (from a drop or the supply pack). */
  grantPowerUp(kind: PowerUpKind): void {
    if (kind === 'repair') {
      const p = this.player;
      p.hull = Math.min(p.maxHull, p.hull + p.maxHull * REPAIR_AMOUNT);
      for (const s of this.ships) if (s !== p && s.status === 'active') s.hull = Math.min(s.maxHull, s.hull + s.maxHull * WING_REPAIR);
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
