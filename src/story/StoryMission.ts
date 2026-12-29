/**
 * What every story mission is made of: the script and the lines it speaks, the
 * controls it has handed over, the care it takes of the player's ship, and the
 * enemies it sends. A mission extends this and writes `script()`.
 *
 * Engine-free. The scene steps the world, calls `step` for every simulation
 * step and `update` once per frame in real time (so slow motion doesn't slow
 * the dialogue), and reads the public fields to know what to show.
 */
import type { AlienDef } from '../config/aliens';
import type { HazardField } from '../sim/hazards/HazardField';
import type { ControlIntent } from '../sim/types';
import type { World } from '../sim/World';
import type { Bill } from './Bill';
import type { CastId, Mood } from './cast';
import type { Gate } from './Course';
import { Dialogue, type CommLayout } from './Dialogue';
import { Homeward, type Journey } from './Homeward';
import { PilotMonitor } from './PilotMonitor';
import { ScriptRunner, until, type Script, type Wait } from './script';
import type { Signal } from './Signal';

/** What the player is being shown how to do. */
export type Hint = 'steer' | 'fire' | 'charge';
/** What the scene should play underneath. */
export type Score = 'calm' | 'hunted' | 'home' | 'yard' | 'alone';
/** How the camera should frame the ship. */
export type Shot = 'flight' | 'fight' | 'arrival';
/** Something worth a sound. */
export type StoryMoment = 'gate' | 'billed' | 'dodge' | 'won' | 'lost';

/** What the ship's computer puts on the comms panel. `waiting` keeps it there, with running dots. */
export interface RadioNote {
  text: string;
  waiting: boolean;
  alert: boolean;
}

/** Nobody is shot down while the mission says so: the hull never drops below this share. */
export const HULL_FLOOR = 0.15;
/** The ship patches itself up: seconds without a hit, share of hull per second, and the most it can do. */
const REPAIR = { after: 4, rate: 0.022, upTo: 0.5 } as const;
const SPAWN_AT = 1150;
/**
 * Hunters may not circle out of gun range for ever, or fall behind a ship that
 * runs. Each is drawn in: seconds after it appears, how near it gets, and how
 * the pull (units/s) grows.
 */
const PULL = { after: 3, reach: 480, growth: 60, max: 340 } as const;

export abstract class StoryMission {
  readonly dialogue = new Dialogue();
  readonly field: HazardField;
  readonly home: Homeward;
  readonly monitor: PilotMonitor;
  /** Controls the player has been given. */
  readonly controls = { stick: false, fire: false };
  hint: Hint | null = null;
  /** The comms panel's message; null = the panel is away. */
  radio: RadioNote | null = null;
  /** A call before there is anything to fly: the big call panel is in use. */
  calling = false;
  /** The signal breaks up: the panel jumps and tears. */
  glitch = false;
  /** The name screen should be open. */
  naming = false;
  /** The GPS shows the way to the base. */
  gps = false;
  /** null = nothing but the sound of space. */
  score: Score | null = null;
  /** The music doesn't fade into silence, it breaks off. */
  abrupt = false;
  shot: Shot = 'flight';
  /** Time scale the scene should hold, or null for normal. */
  slowTo: number | null = null;
  /** Seconds into the landing (film/LandingFilm.ts), or null before it. */
  landing: number | null = null;

  /** Things only some missions have. */
  gates: readonly Gate[] = [];
  signal: Signal | null = null;
  readonly bill: Bill | null = null;
  /** The place an arrow points out. */
  mark: { x: number; y: number } | null = null;
  /** Something that pulses until it is shot. */
  lure: { x: number; y: number } | null = null;
  /** Lost: the scene closes the doors and offers another try. */
  failed = false;
  /** Set by the scene, which plays the sounds. */
  onMoment: (m: StoryMoment) => void = () => undefined;

  protected kills = 0;
  protected salvo = false;
  /** Holding FIRE charges the salvo. */
  protected charging = false;
  /** The ship can be shot down. */
  protected mortal = false;
  protected repairing = false;
  /** The most the ship can patch up by itself, share of full hull. */
  protected repairTo = REPAIR.upTo as number;
  /** Enemies that hang back are drawn in. */
  protected pulling = true;
  protected flown = 0;
  protected clock = 0;
  private untouched = 0;
  private runner: ScriptRunner;
  private readonly offs: (() => void)[];

  /** `name` is null for a pilot who hasn't been asked yet. */
  constructor(protected readonly world: World, protected name: string | null, journey?: Journey) {
    this.field = world.hazards;
    this.home = new Homeward(world, journey);
    this.monitor = new PilotMonitor(world, this.field);
    // Nothing of it runs before the first update.
    this.runner = new ScriptRunner(this.script());
    this.offs = [
      world.bus.on('alienKilled', () => this.kills++),
      world.bus.on('heavyFired', () => (this.salvo = true)),
      world.bus.on('shipHit', () => (this.untouched = 0)),
      world.bus.on('shipDestroyed', () => this.monitor.onDown()),
    ];
  }

  protected abstract script(): Script;

  /** Drops the script where it is and goes on with another. */
  protected divert(to: Script): void {
    this.dialogue.cut();
    this.runner = new ScriptRunner(to);
  }

  destroy(): void {
    this.offs.forEach((off) => off());
  }

  /** The player has typed a name. */
  setName(name: string): void {
    this.name = name;
    this.naming = false;
  }

  get pilotName(): string {
    return this.name ?? 'CADET';
  }

  /** What the ship does with the player's input: only the controls handed over. */
  steer(input: ControlIntent): ControlIntent {
    const { stick, fire } = this.controls;
    return { moveX: stick ? input.moveX : 0, moveY: stick ? input.moveY : 0, fire: fire && input.fire };
  }

  /** After every simulation step. */
  step(dt: number): void {
    const { world } = this;
    const p = world.player;
    this.clock += dt;
    this.home.update(dt);
    this.monitor.step(dt);
    if (this.controls.stick && Math.hypot(p.thrustX, p.thrustY) > 0.2) this.flown += Math.hypot(p.vx, p.vy) * dt;
    this.untouched += dt;
    if (p.status === 'active') {
      const share = p.hull / p.maxHull;
      if (this.repairing && this.untouched > REPAIR.after && share < this.repairTo) p.hull = Math.min(this.repairTo, share + REPAIR.rate * dt) * p.maxHull;
    }
    world.hullFloor = this.mortal ? 0 : HULL_FLOOR;
    // Nothing to collect in the story.
    world.drops.length = 0;
    if (this.pulling) this.drawIn(dt);
    // Until the burst is handed over, holding FIRE only fires the cannons.
    if (!this.charging) p.charge = 0;
  }

  /** Once per frame, in real seconds. */
  update(dt: number): void {
    this.dialogue.update(dt);
    this.runner.update(dt);
    if (this.landing !== null) this.landing += dt;
  }

  // ---------------------------------------------------------------- lines

  protected say(who: CastId, mood: Mood, text: string, layout: CommLayout = 'field'): Wait {
    return until(this.dialogue.say({ speaker: { who, mood }, text, layout }));
  }

  protected voss(mood: Mood, text: string, layout: CommLayout = 'field'): Wait {
    return this.say('voss', mood, text, layout);
  }

  protected pilot(text: string, layout: CommLayout = 'field', mood: Mood = 'calm'): Wait {
    return this.say('pilot', mood, text, layout);
  }

  /** The ship's computer sees them first, and the music turns with it. */
  protected alarm(text: string, score: Score): void {
    this.radio = { text, waiting: false, alert: true };
    this.score = score;
  }

  // ---------------------------------------------------------------- the world

  /** Aliens that come in from off screen; `from`: radians off the way the ship is flying, by default from behind. */
  protected spawn(defs: readonly AlienDef[], from = Math.PI): void {
    const p = this.world.player;
    const speed = Math.hypot(p.vx, p.vy);
    const side = (speed > 40 ? Math.atan2(p.vy, p.vx) : p.angle) + from;
    defs.forEach((def, i) => {
      const a = side + (i - (defs.length - 1) / 2) * Math.min(0.35, 1.9 / defs.length);
      const d = SPAWN_AT + (i % 3) * 90;
      this.world.spawnAlien(def, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, { waveId: null, warping: false, angle: a + Math.PI });
    });
  }

  /** The mission is over; the world announces it as a completed level. */
  protected end(): void {
    this.world.level.phase = 'victory';
    this.world.level.timer = 0.1;
  }

  private drawIn(dt: number): void {
    const { player: p, aliens } = this.world;
    if (p.status !== 'active') return;
    for (const a of aliens) {
      const pull = Math.min(PULL.max, (a.age - PULL.after) * PULL.growth);
      const d = Math.hypot(p.x - a.x, p.y - a.y);
      if (pull <= 0 || !a.alive || d <= PULL.reach) continue;
      a.x += ((p.x - a.x) / d) * pull * dt;
      a.y += ((p.y - a.y) / d) * pull * dt;
    }
  }
}
