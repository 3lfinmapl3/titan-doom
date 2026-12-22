/**
 * Simulation state shapes. Plain data only: no methods, no Phaser objects.
 * Systems in sim/systems read and write these; renderers only read them.
 */
import type { AlienDef } from '../config/aliens';
import type { ShipDef, WeaponKind } from '../config/ships';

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

export interface Ship extends Body {
  def: ShipDef;
  fireTimer: number;
  /** Where the guns point; follows the auto-aim target. */
  aim: number;
  targetId: EntityId | null;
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
  /** Wave this alien was spawned for; null for split-offs. */
  waveId: number | null;
  /** Generic per-behaviour timer (dash windup, telegraph...). */
  actionTimer: number;
  actionState: 'idle' | 'windup' | 'dash';
  /** 0..1 cloak visibility. */
  visibility: number;
}

export type Team = 'hero' | 'alien';

export interface Projectile {
  id: EntityId;
  team: Team;
  kind: WeaponKind | 'spore' | 'laser';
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
  /** Aliens already hit by this projectile (for piercing shots). */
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

export interface WaveState {
  number: number;
  /** Aliens spawned for this wave. */
  total: number;
  killed: number;
  /** True once the next wave has been triggered by the 75% rule. */
  advanced: boolean;
  /** Countdown to the next wave when nothing is alive, seconds; <0 = not counting. */
  gapTimer: number;
}

export interface SignalState {
  /** Seconds left before the ship is lost; null when in range. */
  secondsLeft: number | null;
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
