/**
 * Simulation state shapes. Plain data only: no methods, no Phaser objects.
 * Systems in sim/systems read and write these; renderers only read them.
 */
import type { AlienDef } from '../config/aliens';
import type { DropKind, PowerUpKind } from '../config/powerups';
import type { HeavyKind, ShipDef, WeaponKind } from '../config/ships';
import type { Touch } from '../config/specials';

export type EntityId = number;

export interface Body {
  id: EntityId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Facing, radians (0 = pointing right). */
  angle: number;
  hull: number;
  maxHull: number;
  alive: boolean;
  /** Seconds left on the white hit flash (render only). */
  flash: number;
}

/**
 * Where a ship is:
 * - docked: at the station, repairing; can be called in
 * - inbound / returning: flying in or out (can't shoot or be hit)
 * - active: in the fight
 * - wrecked: destroyed this level; needs repair before it can fly again
 * - scrapped: lost out of comms range; gone for good
 */
export type ShipStatus = 'docked' | 'inbound' | 'active' | 'returning' | 'wrecked' | 'scrapped';

/** `with`: stays beside the player and covers them. `on`: charges in. */
export type WingOrder = 'with' | 'on';

export interface Ship extends Body {
  def: ShipDef;
  status: ShipStatus;
  /** Wants to fire this step (set by player input or companion AI). */
  firing: boolean;
  fireTimer: number;
  /** 0..1 heavy-shot charge, and seconds until charging is allowed again. */
  charge: number;
  heavyCooldown: number;
  /** Where the guns point; follows the target. */
  aim: number;
  targetId: EntityId | null;
  /** Fleet ship this is (profile uid), or null in tests and sandbox. */
  fleetUid: number | null;
  /** Flight path for inbound ships: from, to, progress 0..1. */
  travel: { fromX: number; fromY: number; toX: number; toY: number; t: number; seconds: number } | null;
  /** Departure burn for returning ships: heading, current speed, seconds since the order. */
  depart: { heading: number; speed: number; age: number } | null;
  /** Called in by an emergency (affects Send back lock). */
  emergency: boolean;
  /** Formation slot index for companions. */
  slot: number;
  /** Seconds of protection left after a revive or takeover (can't be hurt). */
  shield: number;
  /** Where the engines push right now: the stick, length 0..1. */
  thrustX: number;
  thrustY: number;
  /** Special powers brought along, with seconds until each is ready. */
  specials: { id: string; left: number }[];
  /** From specials: seconds untouchable, seconds the guns are offline. */
  guard: number;
  jam: number;
  /** From specials: top speed multiplier for a while, and a charge in progress. */
  surge: { mul: number; left: number } | null;
  dash: { vx: number; vy: number; left: number } | null;
  /** Wingmen: seconds this one keeps the hunters busy after coming in, and seconds of faster guns from a power-up. */
  decoy: number;
  boost: number;
  /** Story wingman: what it was told to do, and seconds its engine stays dead. */
  order: WingOrder | null;
  stall: number;
  /** Hammer's cannon: shots until the next explosive round, and the last load fired. */
  loads: { untilShell: number; last: string };
}

/** A Wrecker's tool holding on to something: a ship, a rock or a friend. */
export interface Grip {
  kind: 'cable' | 'magnet' | 'beam';
  id: EntityId;
  /** Seconds until it lets go, throws, or burns again. */
  left: number;
  /** Cables: gunfire it still takes, and how much of it is out. */
  hull: number;
  length: number;
}

export type AlienPhase = 'warping' | 'active';

export interface Alien extends Body {
  def: AlienDef;
  phase: AlienPhase;
  warpTimer: number;
  attackTimer: number;
  /** Seconds the alien can't attack after being hit hard. */
  stagger: number;
  /** Angular velocity from hits, radians/s; decays. */
  spin: number;
  /** Wave this alien was spawned for; null for split-offs and boss spawns. */
  waveId: number | null;
  /** Generic per-behaviour timer (dash windup, telegraph...). */
  actionTimer: number;
  actionState: 'idle' | 'windup' | 'dash';
  /** 0..1 cloak visibility. */
  visibility: number;
  /** Burning: seconds left and damage per second. Burning aliens can't be healed. */
  burn: number;
  burnDps: number;
  /** EMP seconds left: no healing beams, no shield. */
  emp: number;
  /** Ship this alien is attacking. */
  targetId: EntityId | null;
  /** Re-pick target countdown. */
  retarget: number;
  /** Counts toward the 4-hunter cap that always chase the player. */
  hunter: boolean;
  /** Fleeing back to friends; seconds left before it regroups and returns. */
  fleeing: number;
  /** Juggernaut proximity bomb armed (hull at or below 10%). */
  armed: boolean;
  /** Seconds since spawn (for boss timers). */
  age: number;
  /** Multi-part bosses: the part this one follows, and the boss it belongs to. */
  link: EntityId | null;
  owner: EntityId | null;
  /** Seconds left turned against its own kind (madness specials). */
  berserk: number;
  /** World time of the last hit by the player and by a wingman (joint kills). */
  hitByPlayer: number;
  hitByWing: number;
  /** Seconds left frozen in place. */
  frozen: number;
  /** Bosses: share of hull the latest special has taken so far (see sim/specials.ts). */
  toll: number;
  tollCast: number;
  /** Wreckers: what their tool has hold of, and what they have stolen. */
  grip: Grip | null;
  cargo: (PowerUpKind | 'turret')[];
  /** Seconds a Welder's beam still protects it. */
  ward: number;
}

export type Team = 'hero' | 'alien';
export type ProjectileKind = WeaponKind | 'spore' | 'laser' | 'saw' | 'hook' | 'hellfire' | 'breaker' | 'napalm' | 'bomb' | 'stormOrb' | 'slug' | 'shell' | 'seeker' | 'needle';

export interface Projectile {
  id: EntityId;
  team: Team;
  ownerId: EntityId | null;
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  damage: number;
  pierceLeft: number;
  homing: number;
  targetId: EntityId | null;
  splash: number;
  chain: number;
  chainRange: number;
  knockback: number;
  spin: number;
  stagger: number;
  burn: { dps: number; seconds: number } | null;
  emp: number;
  ignoresShield: boolean;
  /** Times this projectile may bounce to a new target after a hit. Saws: 1 until they turn back. */
  bounces: number;
  /** Breaker round: % of max hull per hit (small / big / boss). */
  percent: { small: number; big: number; boss: number } | null;
  /** Shield damage multiplier (Hammer's shield breaker). */
  shieldBreak: number;
  /** Specials: share of the target's full hull this takes (0 = ordinary damage), and the cast it belongs to. */
  power: number;
  cast: number;
  /** Colour, when it isn't the usual one for its kind. */
  tint: number | null;
  /** Shells: small bombs scattered where it bursts. */
  scatter: number;
  /** Storm orb zap timer. */
  zapTimer: number;
  /** Aliens already hit by this projectile (for piercing shots). */
  hitIds: EntityId[];
}

export type ZoneKind = 'wave' | 'ram' | 'beam' | 'well' | 'fire' | 'mine' | 'orbit';

/** Something a special leaves in the world for a while. Hurts aliens only. */
export interface Zone {
  id: EntityId;
  kind: ZoneKind;
  x: number;
  y: number;
  /** Ship it moves with, or null. */
  follow: EntityId | null;
  age: number;
  life: number;
  /** Reach: ring or field radius, beam length. */
  radius: number;
  /** Beam width. */
  width: number;
  angle: number;
  /** Turning speed, radians/s. */
  turn: number;
  power: number;
  pull: number;
  blades: number;
  touch: Touch;
  leech: number;
  color: number;
  cast: number;
  /** The ship that cast it. */
  by: EntityId;
  tick: number;
  hitIds: EntityId[];
}

export interface Portal {
  id: EntityId;
  x: number;
  y: number;
  /** Seconds since it opened. */
  age: number;
  /** Total lifetime (warp-in time plus fade). */
  duration: number;
}

/** Burning ground left by napalm. Hurts aliens only. */
export interface FirePool {
  id: EntityId;
  x: number;
  y: number;
  radius: number;
  dps: number;
  life: number;
  maxLife: number;
}

export interface Drop {
  id: EntityId;
  kind: DropKind;
  x: number;
  y: number;
  life: number;
}

export interface WaveState {
  number: number;
  /** Aliens spawned for this wave. */
  total: number;
  killed: number;
  /** True once the next wave has been queued by the 75% rule. */
  advanced: boolean;
  /** Countdown to the next wave; <0 = not counting. */
  gapTimer: number;
}

export type LevelPhase = 'combat' | 'break' | 'victory' | 'complete' | 'failed';

export interface LevelState {
  number: number;
  waves: number;
  /** Boss scheduled for this level's final wave, if any. */
  boss: { id: string; tier: number } | null;
  phase: LevelPhase;
  /** Countdown in 'victory' (slow-mo) before 'complete'. */
  timer: number;
  /** Why the break is happening ('boss' before a boss wave). */
  breakReason: 'boss' | 'start' | null;
  /** Repairs dropped so far. */
  repairs: number;
}

export interface SquadState {
  meter: number;
  /** Ship ids queued by the player this step. */
  callRequests: EntityId[];
  sendBackRequests: EntityId[];
  sendBackAll: boolean;
  /** Emergency calls used this level, and whether the trigger is re-armed. */
  emergenciesThisLevel: number;
  emergencyArmed: boolean;
  /** The current emergency already escalated to calling everyone. */
  emergencyEscalated: boolean;
  /** Send back is locked after an emergency until the player recovers. */
  sendBackLocked: boolean;
}

export interface ReviveState {
  freeLeft: number;
  /** Seconds until a pending revive flies the ship back in. */
  pending: number;
  /** Paid revives this level (each doubles the price of the next). */
  paid: number;
  /** Set while the player must choose: revive (cost 0 = a free one), take over a wingman, or abort. */
  decision: { cost: number; canRevive: boolean; canTakeOver: boolean } | null;
  /** Where the player's last ship went down. */
  deathX: number;
  deathY: number;
}

export interface SignalState {
  /** Seconds left before the ship is lost; null when in range. */
  secondsLeft: number | null;
}

export interface BattleStats {
  kills: number;
  shotsFired: number;
  shotsHit: number;
  damageTaken: number;
  bestMultiKill: number;
  revivesUsed: number;
  shipsLost: number;
  expEarned: number;
  techEarned: number;
  /** Alien Tech paid for revives. */
  techSpent: number;
  /** Shots that passed close to the player, and hits taken. */
  dodges: number;
  hitsTaken: number;
  /** Medics and Welders shot down: whoever keeps the others alive. */
  supportKills: number;
  /** Aliens killed by rocks, mines, pods and the rest of the scenery. */
  trapKills: number;
  startTime: number;
}

/** Visible part of the world, supplied by the camera each frame. */
export interface ViewRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What the player wants this frame, produced by the input layer. */
export interface ControlIntent {
  /** Joystick vector, length 0..1. */
  moveX: number;
  moveY: number;
  fire: boolean;
}

export type BattleOutcome = 'running' | 'lost';

export type { PowerUpKind };

export type { HeavyKind };
