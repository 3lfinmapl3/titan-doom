/**
 * World: the battle simulation.
 *
 * Owns all battle state and runs the systems in a fixed order every step.
 * It knows nothing about Phaser, rendering or audio. Those listen to `bus`
 * and read the public state arrays.
 *
 * See docs/modules/SIMULATION.md for the step order and the reasoning behind it.
 */
import { ALIENS, type AlienDef } from '../config/aliens';
import { SHIPS, type ShipId } from '../config/ships';
import { EventBus } from '../core/EventBus';
import { Rng } from '../core/rng';
import type { SimEvents } from './events';
import { createAlien, createProjectile, createShip } from './factory';
import { AlienAISystem } from './systems/alienAI';
import { CleanupSystem } from './systems/cleanup';
import { CollisionSystem } from './systems/collision';
import { CommsRangeSystem } from './systems/commsRange';
import { HeroWeaponSystem } from './systems/heroWeapons';
import { MotionSystem } from './systems/motion';
import { PlayerControlSystem } from './systems/playerControl';
import { ProjectileSystem } from './systems/projectiles';
import { SpawnDirector } from './systems/spawnDirector';
import type { Alien, BattleOutcome, ControlIntent, EntityId, Portal, Projectile, Ship, SignalState, ViewRect, WaveState } from './types';

/** Per-step input handed to every system. */
export interface StepContext {
  dt: number;
  intent: ControlIntent;
  view: ViewRect;
}

export interface System {
  update(world: World, ctx: StepContext): void;
}

export interface WorldOptions {
  shipId: ShipId;
  seed?: number;
  bus?: EventBus<SimEvents>;
}

export class World {
  readonly bus: EventBus<SimEvents>;
  readonly rng: Rng;

  readonly ships: Ship[] = [];
  readonly aliens: Alien[] = [];
  readonly projectiles: Projectile[] = [];
  readonly portals: Portal[] = [];

  player: Ship;
  outcome: BattleOutcome = 'running';
  time = 0;
  kills = 0;

  readonly wave: WaveState = { number: 0, total: 0, killed: 0, advanced: false, gapTimer: 1.5 };
  readonly signal: SignalState = { secondsLeft: null };

  private nextId: EntityId = 1;
  private readonly systems: System[];

  constructor(opts: WorldOptions) {
    this.bus = opts.bus ?? new EventBus<SimEvents>();
    this.rng = new Rng(opts.seed);
    this.player = createShip(this.newId(), SHIPS[opts.shipId], 0, 0);
    this.ships.push(this.player);

    // Order matters: intent -> AI -> projectiles -> hits -> physics -> spawning -> rules -> cleanup.
    this.systems = [
      new PlayerControlSystem(),
      new HeroWeaponSystem(),
      new AlienAISystem(),
      new ProjectileSystem(),
      new CollisionSystem(),
      new MotionSystem(),
      new SpawnDirector(),
      new CommsRangeSystem(),
      new CleanupSystem(),
    ];
  }

  newId(): EntityId {
    return this.nextId++;
  }

  /** Advance the simulation by `dt` seconds. Call with a fixed dt. */
  step(ctx: StepContext): void {
    if (this.outcome !== 'running') return;
    this.time += ctx.dt;
    for (const system of this.systems) system.update(this, ctx);
  }

  spawnAlien(def: AlienDef, x: number, y: number, opts: { waveId: number | null; warping: boolean; angle?: number }): Alien {
    const alien = createAlien(this.newId(), def, x, y, opts);
    this.aliens.push(alien);
    return alien;
  }

  spawnAlienById(id: keyof typeof ALIENS, x: number, y: number, opts: { waveId: number | null; warping: boolean }): Alien {
    return this.spawnAlien(ALIENS[id], x, y, opts);
  }

  spawnProjectile(p: Parameters<typeof createProjectile>[1]): Projectile {
    const proj = createProjectile(this.newId(), p);
    this.projectiles.push(proj);
    return proj;
  }

  /** Aliens still alive that belong to the given wave. */
  aliveInWave(waveId: number): number {
    let n = 0;
    for (const a of this.aliens) if (a.alive && a.waveId === waveId) n++;
    return n;
  }
}
