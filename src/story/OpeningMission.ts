/**
 * Mission 1 of "ACT I: The Escape", the playable half of the opening.
 *
 * The Falcon has just escaped the mothership, half wrecked. The radio finds the
 * commander, a mine takes the autopilot, and the player learns to steer, to
 * fire and to use the burst on the way home, then fights off everything that
 * follows. The script below is the whole mission, in order. It runs 7 to 8
 * minutes and ends as the screen goes dark on the landing pad.
 *
 * Engine-free. The scene steps the world, calls `step` for every simulation
 * step and `update` once per frame in real time (so slow motion doesn't slow
 * the dialogue), and reads the public fields to know what to show.
 */
import type { AlienDef } from '../config/aliens';
import { clamp } from '../core/math';
import type { HazardField } from '../sim/hazards/HazardField';
import type { ControlIntent } from '../sim/types';
import type { World } from '../sim/World';
import { BURST_SLOWMO, BurstLesson } from './BurstLesson';
import type { Mood } from './cast';
import { Dialogue, type CommLayout } from './Dialogue';
import { Homeward } from './Homeward';
import { PilotMonitor } from './PilotMonitor';
import { LANDING_SECONDS } from './film/LandingFilm';
import { ScriptRunner, until, wait, type Script, type Wait } from './script';
import { breather, leftovers, squadron, TRAINER } from './squadrons';

/** What the player is being shown how to do. */
export type Hint = 'steer' | 'fire' | 'charge';
/** What the scene should play underneath. */
export type Score = 'calm' | 'hunted' | 'home';
/** How the camera should frame the ship. */
export type Shot = 'flight' | 'fight' | 'arrival';

/** What the ship's computer puts on the comms panel. `waiting` keeps it there, with running dots. */
export interface RadioNote {
  text: string;
  waiting: boolean;
  alert: boolean;
}

/** Shares of full hull: after the escape, and after the mine. */
const HULL_AT_START = 0.5;
const HULL_AFTER_MINE = 0.2;
/** Nobody is shot down while still learning: until the last fight the hull never drops below this share. */
const HULL_FLOOR = 0.15;
/** The ship patches itself up: seconds without a hit, share of hull per second, and the most it can do. */
const REPAIR = { after: 4, rate: 0.022, upTo: 0.5 } as const;
const SPAWN_BEHIND = 1150;
/**
 * Hunters may not circle out of gun range for ever, or fall behind a ship that
 * runs. Each is drawn in: seconds after it appears, how near it gets, and how
 * the pull (units/s) grows.
 */
const PULL = { after: 3, reach: 480, growth: 60, max: 340 } as const;
/**
 * The final squadron comes once the mission has run this long (seconds), so a
 * quick player gets a longer last fight. It always lasts between `least` and `most`.
 */
const HUNT = { until: 425, least: 140, most: 215 } as const;
/** One thing to use against each squadron. */
const HUNT_DEVICES = ['fuel', 'fuel', 'turret', 'fuel', 'well'] as const;
/** Beats between lines, seconds: a breath, an answer that doesn't come, and the way on without a word. */
const PAUSE = 1.5;
const LONG_PAUSE = 4.5;
const SILENT_FLIGHT = 26;
/** How long it stays quiet after the last fight. */
const STANDSTILL = 6;
/** The autopilot turns her towards the base before the station takes over. */
const LINE_UP_SECONDS = 2.6;

export class OpeningMission {
  readonly dialogue = new Dialogue();
  readonly field: HazardField;
  readonly home: Homeward;
  readonly monitor: PilotMonitor;
  /** Controls the player has been given. */
  readonly controls = { stick: false, fire: false };
  hint: Hint | null = null;
  /** The comms panel's message; null = the panel is away. */
  radio: RadioNote | null = null;
  /** The opening call: nothing to fly yet, and the big call panel is in use. */
  calling = true;
  /** The name screen should be open. */
  naming = false;
  /** The GPS shows the way to the base. */
  gps = false;
  /** null = nothing but the sound of space. */
  score: Score | null = 'calm';
  shot: Shot = 'flight';
  /** Time scale the scene should hold, or null for normal. */
  slowTo: number | null = null;

  /** Seconds into the landing (film/LandingFilm.ts), or null before it. */
  landing: number | null = null;

  private readonly runner: ScriptRunner;
  private readonly burst: BurstLesson;
  private readonly offs: (() => void)[];
  private kills = 0;
  private salvo = false;
  /** Holding FIRE charges the salvo. */
  private charging = false;
  /** The ship can be shot down. */
  private mortal = false;
  private repairing = false;
  private untouched = 0;
  private flown = 0;
  private clock = 0;
  /** Who flies while the player can't: the autopilot, nobody, or the autopilot on its way into the base. */
  private autopilot: 'cruise' | 'off' | 'dock' = 'cruise';

  /** `name` is null for a pilot who hasn't been asked yet. */
  constructor(private readonly world: World, private name: string | null) {
    this.field = world.hazards;
    // Shoves only, until the player has learned to fly.
    this.field.harm = 0;
    this.field.territory = 'titan';
    this.home = new Homeward(world);
    this.monitor = new PilotMonitor(world, this.field);
    this.burst = new BurstLesson(world);
    this.runner = new ScriptRunner(this.script());
    const p = world.player;
    p.angle = p.aim = -Math.PI / 2;
    p.vy = -p.def.speed * 0.6;
    p.hull = p.maxHull * HULL_AT_START;
    // Wreckage on both sides from the first second, clear of the autopilot's path.
    for (let i = 0; i < 9; i++) this.field.addRock({ x: (i % 2 ? 1 : -1) * world.rng.range(330, 950), y: 300 - i * 330 });
    this.field.setCount(5);
    this.offs = [
      world.bus.on('alienKilled', () => this.kills++),
      world.bus.on('heavyFired', () => (this.salvo = true)),
      world.bus.on('shipHit', () => (this.untouched = 0)),
      world.bus.on('shipDestroyed', () => this.monitor.onDown()),
    ];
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

  /** What the ship does with the player's input: autopilot at first, then only the controls handed over. */
  steer(input: ControlIntent): ControlIntent {
    const fire = this.controls.fire && input.fire;
    if (this.controls.stick) return { moveX: input.moveX, moveY: input.moveY, fire };
    if (this.autopilot === 'off') return { moveX: 0, moveY: 0, fire };
    if (this.autopilot === 'dock') {
      return { moveX: Math.cos(this.home.bearing) * 0.6, moveY: Math.sin(this.home.bearing) * 0.6, fire };
    }
    return { moveX: Math.sin(this.clock * 0.8) * 0.16, moveY: -0.6, fire };
  }

  /** After every simulation step. */
  step(dt: number): void {
    const { world } = this;
    const p = world.player;
    this.clock += dt;
    this.home.update(dt);
    this.burst.step(dt);
    this.monitor.step(dt);
    if (this.controls.stick && Math.hypot(p.thrustX, p.thrustY) > 0.2) this.flown += Math.hypot(p.vx, p.vy) * dt;
    this.untouched += dt;
    if (p.status === 'active') {
      const share = p.hull / p.maxHull;
      if (this.repairing && this.untouched > REPAIR.after && share < REPAIR.upTo) p.hull = Math.min(REPAIR.upTo, share + REPAIR.rate * dt) * p.maxHull;
      if (!this.mortal) p.hull = Math.max(p.hull, p.maxHull * HULL_FLOOR);
    }
    // Nothing to collect in this mission.
    world.drops.length = 0;
    this.drawIn(dt);
    // The burst is its own lesson, later: until then holding FIRE only fires the cannons.
    if (!this.charging) p.charge = 0;
  }

  /** Once per frame, in real seconds. */
  update(dt: number): void {
    this.dialogue.update(dt);
    this.runner.update(dt);
    if (this.landing !== null) this.landing += dt;
  }

  // ---------------------------------------------------------------- the mission

  private *script(): Script {
    yield* this.reconnect();
    yield* this.mine();
    yield* this.steerLesson();
    yield* this.badNews();
    yield* this.firstMob();
    yield* this.understood();
    yield* this.hunt();
    yield* this.approach();
  }

  private *reconnect(): Script {
    yield wait(2.4);
    this.radio = { text: 'Reconnecting', waiting: true, alert: true };
    yield wait(3.6);
    this.radio = { text: 'Connected', waiting: false, alert: false };
    yield wait(1.9);
    this.radio = null;
    yield wait(0.5);
    yield this.voss('calm', '...I think I got a line.', 'call');
    yield this.voss('alert', 'Team... is anyone there on the line? Anyone...?', 'call');
    yield wait(PAUSE);
    yield this.voss('alert', 'Check in, team? Anyone on the line..... please...', 'call');
    yield this.pilot('Falcon reporting on the line, Commander!', 'call', 'alert');
    yield this.voss('alert', 'Falcon...? Good gracious....', 'call');
    yield wait(PAUSE);
    yield this.voss('stern', 'Please confirm your identity, Falcon....', 'call');
    if (this.name === null) {
      this.naming = true;
      yield until(() => !this.naming);
      yield wait(0.5);
    }
    yield this.pilot(`Commander Voss... it's me, ${this.pilotName}...`, 'call');
    yield this.voss('alert', `${this.pilotName}, are you okay?`, 'call');
    this.calling = false;
  }

  /** The answer never comes: the autopilot flies straight into it. */
  private *mine(): Script {
    const { field, world } = this;
    const p = world.player;
    field.addMine(true);
    yield until(() => field.tripped > 0);
    this.autopilot = 'off';
    const damage = p.hull - p.maxHull * HULL_AFTER_MINE;
    p.hull -= damage;
    world.bus.emit('shipHit', { id: p.id, x: p.x, y: p.y, damage });
    yield wait(1.8);
    this.radio = { text: 'Critical Health. Disabling auto-pilot.', waiting: false, alert: true };
    yield wait(3.4);
    this.radio = null;
    yield wait(0.4);
    yield this.pilot('I am okay, Commander... Falcon has taken quite the damage.', 'field', 'alert');
  }

  private *steerLesson(): Script {
    const { field, controls } = this;
    controls.stick = true;
    this.gps = true;
    this.hint = 'steer';
    this.flown = 0;
    yield until(() => this.flown > 700);
    this.hint = null;
    this.repairing = true;
    this.monitor.begin();
    // Room to get used to her, then the first things to steer around.
    yield wait(6);
    field.setCount(18);
    field.mineEvery = 7;
    yield wait(32);
    field.mineEvery = null;
    field.setCount(10);
    this.monitor.judge();
    yield wait(3);
  }

  private *badNews(): Script {
    yield this.voss('stern', 'Were you able to procure the artifact, Cadet?');
    yield wait(PAUSE);
    yield this.pilot('Unfortunately, no...', 'field', 'grief');
    yield wait(PAUSE);
    yield this.pilot('Anything from the others in the team, Commander?');
    yield wait(PAUSE * 1.5);
    yield this.voss('grief', 'I think it is better if you made it to base safely first, Cadet.');
    yield this.pilot('Commander....', 'field', 'grief');
    this.warn('Enemy mob inbound...');
    yield wait(2.6);
  }

  /** Cannons, then the burst, then both. */
  private *firstMob(): Script {
    const { controls, field, burst } = this;
    this.shot = 'fight';
    // Less of it while learning to shoot, but space is never empty.
    field.setCount(5);
    this.monitor.begin(9, TRAINER.hull * 9);
    this.kills = 0;
    this.spawn([TRAINER, TRAINER]);
    controls.fire = true;
    this.hint = 'fire';
    yield until(() => this.kills >= 1);
    this.hint = null;
    yield until(() => this.kills >= 2);
    yield wait(1.5);
    this.spawn([TRAINER, TRAINER, TRAINER]);
    yield until(() => this.kills >= 5);
    yield wait(1.5);

    field.setCount(0);
    burst.gather((distance, spread) => field.ahead(distance, spread));
    yield until(() => burst.close, 9);
    burst.hold();
    this.slowTo = BURST_SLOWMO;
    this.world.player.heavyCooldown = 0;
    this.charging = true;
    this.salvo = false;
    this.hint = 'charge';
    yield until(() => this.salvo);
    this.hint = null;
    this.slowTo = null;
    yield* burst.breakUp();
    field.setCount(6);
    yield wait(2.5);

    // Now with everything she has.
    this.kills = 0;
    this.spawn([TRAINER, TRAINER, TRAINER, TRAINER]);
    yield until(() => this.kills >= 4);
    this.monitor.judge();
    yield wait(1.6);
    this.radio = null;
    this.shot = 'flight';
    this.score = 'calm';
    yield wait(1.6);
  }

  /** What the commander can't say. Then a stretch without a word, out of the Titan's reach. */
  private *understood(): Script {
    const { field } = this;
    yield this.voss('stern', 'Careful, Cadet. There might be more where those came from.');
    yield this.pilot('Commander... about the team. Please....', 'field', 'alert');
    yield this.voss('grief', `${this.pilotName}....`);
    yield wait(LONG_PAUSE);
    yield this.pilot('Understood.', 'field', 'grief');
    yield wait(PAUSE);
    // Its wreckage gives way to rocks and comets, and hits begin to cost hull.
    field.harm = 1;
    field.territory = 'belt';
    field.setCount(18);
    field.cometEvery = 5;
    field.add('fuel');
    this.monitor.begin();
    yield wait(SILENT_FLIGHT);
    field.cometEvery = null;
    this.monitor.judge();
    this.warn('Multiple enemy mobs inbound.');
    yield wait(2.6);
  }

  /** Squadron after squadron, each made for how the last one went. */
  private *hunt(): Script {
    const { world, field, monitor } = this;
    this.shot = 'fight';
    this.mortal = true;
    field.setCount(7);
    const last = this.clock + clamp(HUNT.until - this.clock, HUNT.least, HUNT.most);
    for (let n = 0, final = false; !final; n++) {
      final = this.clock > last;
      // Nearly home: the station's own clutter begins to turn up.
      if (final) field.territory = 'yard';
      field.add(HUNT_DEVICES[n % HUNT_DEVICES.length]!);
      const enemies = squadron(n, monitor.toughness, final, world.rng);
      monitor.begin(enemies.length, enemies.reduce((sum, d) => sum + d.hull, 0));
      this.spawn(enemies);
      const rest = final ? 0 : leftovers(monitor.toughness);
      yield until(() => world.aliens.filter((a) => a.alive).length <= rest);
      monitor.judge();
      if (!final) yield wait(breather(monitor.toughness));
    }
    yield until(() => world.player.status === 'active');
    this.mortal = false;
    this.controls.fire = false;
  }

  /** Silence. Then the commander's welcome, and the base takes her in: the act ends as she settles on her pad. */
  private *approach(): Script {
    this.score = null;
    this.radio = null;
    this.shot = 'arrival';
    this.field.setCount(0);
    this.field.harm = 0;
    yield wait(STANDSTILL);
    this.home.arrive();
    yield this.voss('calm', `Welcome back home... ${this.pilotName}.`);
    this.score = 'home';
    this.controls.stick = false;
    this.autopilot = 'dock';
    yield wait(LINE_UP_SECONDS);
    this.gps = false;
    this.landing = 0;
    yield wait(LANDING_SECONDS);
    this.world.level.phase = 'victory';
    this.world.level.timer = 0.1;
  }

  // ---------------------------------------------------------------- lines and enemies

  /** The ship's computer sees them first, and the music turns with it. */
  private warn(text: string): void {
    this.radio = { text, waiting: false, alert: true };
    this.score = 'hunted';
  }

  private voss(mood: Mood, text: string, layout: CommLayout = 'field'): Wait {
    return until(this.dialogue.say({ speaker: { who: 'voss', mood }, text, layout }));
  }

  private pilot(text: string, layout: CommLayout = 'field', mood: Mood = 'calm'): Wait {
    return until(this.dialogue.say({ speaker: { who: 'pilot', mood }, text, layout }));
  }

  /** Aliens that come up from behind the ship, off screen. */
  private spawn(defs: readonly AlienDef[]): void {
    const p = this.world.player;
    const speed = Math.hypot(p.vx, p.vy);
    const back = (speed > 40 ? Math.atan2(p.vy, p.vx) : p.angle) + Math.PI;
    defs.forEach((def, i) => {
      const a = back + (i - (defs.length - 1) / 2) * Math.min(0.35, 1.9 / defs.length);
      const d = SPAWN_BEHIND + (i % 3) * 90;
      this.world.spawnAlien(def, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, { waveId: null, warping: false, angle: a + Math.PI });
    });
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
