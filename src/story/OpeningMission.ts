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
import { clamp } from '../core/math';
import type { ControlIntent } from '../sim/types';
import type { World } from '../sim/World';
import { BURST_SLOWMO, BurstLesson } from './BurstLesson';
import { LANDING_SECONDS } from './film/LandingFilm';
import { until, wait, type Script } from './script';
import { breather, leftovers, squadron, TRAINER } from './squadrons';
import { StoryMission } from './StoryMission';

/** Shares of full hull: after the escape, and after the mine. */
const HULL_AT_START = 0.5;
const HULL_AFTER_MINE = 0.2;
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

export class OpeningMission extends StoryMission {
  private readonly burst: BurstLesson;
  /** Who flies while the player can't: the autopilot, nobody, or the autopilot on its way into the base. */
  private autopilot: 'cruise' | 'off' | 'dock' = 'cruise';

  /** `name` is null for a pilot who hasn't been asked yet. */
  constructor(world: World, name: string | null) {
    super(world, name);
    // Shoves only, until the player has learned to fly.
    this.field.harm = 0;
    this.field.territory = 'titan';
    this.calling = true;
    this.score = 'calm';
    this.burst = new BurstLesson(world);
    const p = world.player;
    p.angle = p.aim = -Math.PI / 2;
    p.vy = -p.def.speed * 0.6;
    p.hull = p.maxHull * HULL_AT_START;
    // Wreckage on both sides from the first second, clear of the autopilot's path.
    for (let i = 0; i < 9; i++) this.field.addRock({ x: (i % 2 ? 1 : -1) * world.rng.range(330, 950), y: 300 - i * 330 });
    this.field.setCount(5);
  }

  /** What the ship does with the player's input: autopilot at first, then only the controls handed over. */
  override steer(input: ControlIntent): ControlIntent {
    const fire = this.controls.fire && input.fire;
    if (this.controls.stick) return { moveX: input.moveX, moveY: input.moveY, fire };
    if (this.autopilot === 'off') return { moveX: 0, moveY: 0, fire };
    if (this.autopilot === 'dock') {
      return { moveX: Math.cos(this.home.bearing) * 0.6, moveY: Math.sin(this.home.bearing) * 0.6, fire };
    }
    return { moveX: Math.sin(this.clock * 0.8) * 0.16, moveY: -0.6, fire };
  }

  override step(dt: number): void {
    this.burst.step(dt);
    super.step(dt);
  }

  // ---------------------------------------------------------------- the mission

  protected *script(): Script {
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
    yield this.voss('panicky', '...I think I got a line, |0.5|I am connected to someone on the team!', 'call');
    // The signal breaks up in the middle of the word.
    const said = this.voss('alert', 'This is Commander Voss on the line, pl-', 'call');
    yield until(() => this.dialogue.spoken || said(0));
    this.dialogue.cut();
    this.glitch = true;
    yield wait(1);
    this.glitch = false;
    yield wait(PAUSE);
    yield this.voss('alert', 'Please come in, I repeat please come in.', 'call');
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
    yield this.voss('alert', `${this.pilotName}, what's your status?`, 'call');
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
    yield this.pilot('I am okay, Commander... Falcon has taken quite the damage however.', 'field', 'alert');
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
    yield this.voss('stern', 'What about the artifact?');
    yield wait(PAUSE);
    yield this.pilot('I was close.', 'field', 'grief');
    yield this.voss('disappointed', 'Close is not why we sent you on this mission, Cadet. We have put lives at risk here.');
    yield this.pilot('There was an unexplainable energy field in the area.', 'field', 'defensive');
    yield this.pilot('Last I know, we were all separated from each other and-', 'field', 'defensive');
    yield this.voss('disappointed', 'I did not ask for justification.');
    yield wait(PAUSE);
    yield this.pilot('Anything from the others in the team, Commander?');
    yield wait(2.3);
    yield this.voss('calm', 'Their comms are dead, it was only you who we were able to reach.');
    yield this.pilot('Wha- |0.5|What do you mean?', 'field', 'grief');
    this.warn('Enemy mob inbound...');
    yield this.voss('stern', 'I can see enemy mobs inbound at your location, fight safe, Cadet!');
    yield wait(0.6);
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
    yield this.pilot('Commander... what happened to the rest of the team, I need to know...', 'field', 'alert');
    yield this.voss('grief', `${this.pilotName}... I really do not have an answer to that.`);
    yield wait(LONG_PAUSE);
    yield this.pilot('Oh... Understood.', 'field', 'grief');
    yield wait(2);
    yield this.pilot('Lark. Sable. Dace. Corin... All of them... gone? Disappeared? Dea-', 'field', 'grief');
    // Nobody answers.
    yield wait(3);
    yield this.pilot("I- I cannot- this can't be....", 'field', 'grief');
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
    this.end();
  }

  /** The ship's computer sees them first, and the music turns with it. */
  private warn(text: string): void {
    this.alarm(text, 'hunted');
  }
}
