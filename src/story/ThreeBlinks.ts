/**
 * Mission 2 of ACT I: "Three Blinks", the part that is flown. Barrow checks the
 * repaired Falcon in the scrapyard: a course of rings, three tricks on old
 * drones, then a real battle against machines Barrow built from raiders' wrecks,
 * and a light that shouldn't be there. About twelve minutes. What comes before
 * and after it, in the hangar, is HangarVisit.ts.
 *
 * The battle can be lost. The next try begins with it (`Again`).
 *
 * The lines are from docs/story/SCRIPT.md: change both.
 */
import type { AlienDef } from '../config/aliens';
import type { Device } from '../sim/hazards/HazardField';
import type { Alien, ControlIntent } from '../sim/types';
import type { World } from '../sim/World';
import { Bill } from './Bill';
import type { Mood } from './cast';
import { Course } from './Course';
import { practiceDrone } from './practice';
import { until, wait, type Script, type Wait } from './script';
import { CORNER, Signal } from './Signal';
import { BLINKS_SECONDS } from './blinks';
import { WaveMission, type Again } from './WaveMission';

const RINGS = 14;
/** Rings in a row without a knock that earn a compliment. */
const CLEAN_RUN = 4;
/** Seconds between two lines on the bill. */
const BILL_GAP = 1.2;
/** Where a trick is set up, and how far away it may fall before it is set up again. */
const STAGE = { at: 950, lost: 1900 } as const;
/** Waves of the simulation before Barrow gets serious, and after. The last one is a big one. */
const WARM_UP = 2;
const SERIOUS = 3;
/** How much tougher the serious ones are than the player has shown to handle: it is a short fight, and it can be lost. */
const REAL = 0.1;
/** How many machines come in each wave. */
const SIZES = [6, 8, 10, 12, 14, 15] as const;
/** Whoever has done this well after four waves, and lost no more than this share of the hull in them, gets a sixth. */
const ACE = { toughness: 0.6, hurt: 0.2 } as const;
/** The most the Falcon patches up by itself in there. */
const REPAIR_TO = 0.75;
/** The volley the Falcon dodges by herself: its distance and speed, and the slow motion, in real seconds. */
const VOLLEY = { from: 540, speed: 720, shots: 5, spread: 0.09, slow: 0.2, look: 0.7, dodge: 2.3, kick: 460 } as const;
/** Barrow's example flies into the wire from this far off, at this speed, once the player is near enough to see it. */
const EXAMPLE = { from: 330, speed: 210, seen: 640, patience: 12 } as const;
/** Seconds the light waits to be followed, each time. */
const LIGHT_PATIENCE = 20;
/** How far it is to the base once the player is sent there, and where the flight ends (world units). */
const WAY_HOME = 10000;
const ARRIVED = 1500;
/** Nobody has to solve a trick to go on. */
const PATIENCE = 45;
const ORBIT = 105;
const PAUSE = 1.5;
/** Quiet after every trick. */
const REST = { short: 2, wire: 1.7 } as const;

export class ThreeBlinks extends WaveMission {
  override readonly bill: Bill;
  private course: Course | null = null;
  /** Rings since the last knock. */
  private clean = 0;
  private bumps = 0;
  private billed = -BILL_GAP;
  /** What is being practised on. */
  private prop: Device | null = null;
  private readonly tied: { drone: Alien; angle: number }[] = [];
  /** The drone that shows what the wire does. */
  private example: { drone: Alien; way: number; dx: number; dy: number } | null = null;
  /** The ship moves by itself. */
  private dodge: ControlIntent | null = null;

  constructor(world: World, name: string | null, again: Again | null = null) {
    super(world, name, again, { start: 14_000, hold: 14_000, pace: 0 });
    this.bill = again?.bill ?? new Bill();
    const p = world.player;
    p.angle = p.aim = -Math.PI / 2;
    p.vy = -p.def.speed;
    this.field.territory = 'yard';
    this.field.harm = 0.4;
    this.field.setCount(24);
    // Outside the picture the flight out ends on, so nothing pops into it.
    this.field.scatter(12, 1020, 1800);
    this.score = 'yard';
    this.pulling = false;
    this.repairing = true;
    this.controls.stick = true;
  }

  override steer(input: ControlIntent): ControlIntent {
    if (this.dodge) return this.dodge;
    return super.steer(input);
  }

  override step(dt: number): void {
    super.step(dt);
    if (this.field.bumps > this.bumps) {
      this.bumps = this.field.bumps;
      this.clean = 0;
      // What she hits while she steers herself is not the player's doing.
      if (!this.dodge) this.write(() => this.bill.knock());
    }
    if (this.course) {
      this.course.step(dt);
      this.gates = this.course.gates;
      this.mark = this.course.next;
    }
    this.signal?.step(dt);
    this.hold(dt);
    if (this.example) this.fly(this.example, dt);
  }

  // ---------------------------------------------------------------- the mission

  protected *script(): Script {
    if (!this.again) {
      yield* this.rings();
      yield* this.practice();
    }
    yield* this.simulation();
    yield* this.light();
  }

  private *rings(): Script {
    yield wait(1.6);
    const course = new Course(this.world, RINGS, () => {
      this.clean++;
      this.onMoment('gate');
    });
    this.course = course;
    yield this.barrow('calm', 'Rule one. Every scratch goes on the bill.');
    yield this.pilot('How long is the bill?');
    yield this.barrow('calm', "You don't want to know.");
    let told = false;
    let praised = false;
    while (!course.done) {
      yield wait(0.2);
      if (!told && this.bill.knocks > 0) {
        told = true;
        yield this.barrow('disappointed', '+2000...');
      } else if (!praised && this.clean >= CLEAN_RUN) {
        praised = true;
        yield this.barrow('alert', "Okay... okay! Now you're just showing off.");
      }
    }
    this.course = null;
    this.lead();
    if (this.bill.knocks === 0) yield this.barrow('calm', 'Not a scratch. I am supposed to be impressed, but I could really use the extra bucks, you know.');
    yield wait(1);
    this.gates = [];
  }

  /** One trick at a time, each pointed out and never explained. */
  private *practice(): Script {
    const { field, controls } = this;
    // Time to patch herself up: the machines come next.
    this.repairTo = 1;
    controls.fire = true;
    this.charging = true;
    field.setCount(13);
    yield this.barrow('calm', "I put some old drones out there. They don't shoot. They barely fly. Be nice to them.");
    yield this.pilot("And if I'm not?");
    yield this.barrow('calm', 'I was hoping you would say that!');
    yield wait(1);

    this.prop = field.add('fuel', this.arrive());
    this.hint = 'tap';
    this.kills = 0;
    for (let i = 0; i < 3; i++) {
      const at = this.prop;
      const drone = this.world.spawnAlien(practiceDrone(i, 40), at.x, at.y, { waveId: null, warping: false });
      this.tied.push({ drone, angle: (i / 3) * Math.PI * 2 });
    }
    yield this.barrow('calm', 'You could shoot them one by one... or you could shoot the glowing orange thing that goes BOOM.');
    yield until(() => this.kills >= 3, PATIENCE);
    this.release();
    this.lead();
    yield wait(REST.short);

    const turret = (this.prop = field.add('turret', this.arrive()));
    yield this.barrow('calm', 'That turret is older than me. Say hello and it might like you.');
    yield until(() => turret.side === 'hero', PATIENCE);
    this.release();
    this.kills = 0;
    // They wander in from beyond it.
    for (let i = 0; i < 3; i++) {
      const a = this.world.player.angle + (i - 1) * 0.5;
      this.world.spawnAlien(practiceDrone(i, 130), turret.x + Math.cos(a) * 620, turret.y + Math.sin(a) * 620, { waveId: null, warping: false });
    }
    yield until(() => this.kills >= 3, PATIENCE / 2);
    this.lead();
    yield wait(REST.short);

    const wire = (this.prop = field.add('wire', this.arrive()));
    yield this.barrow('calm', "Don't fly into the sparkly part. That part is for them.");
    yield* this.showWire(wire);
    this.kills = 0;
    this.spawn([practiceDrone(0, 330), practiceDrone(2, 310)]);
    yield until(() => this.kills >= 2, PATIENCE);
    this.release();
    this.lead();
    yield wait(REST.wire);
  }

  /** One flies into it by itself, as an example. */
  private *showWire(wire: Device): Script {
    const { world } = this;
    const other = wire.partner!;
    const away = (): number => Math.hypot((wire.x + other.x) / 2 - world.player.x, (wire.y + other.y) / 2 - world.player.y);
    yield until(() => away() < EXAMPLE.seen, EXAMPLE.patience);
    const a = Math.atan2(other.y - wire.y, other.x - wire.x) + Math.PI / 2;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    const drone = world.spawnAlien(practiceDrone(1, 0), wire.x + dx * EXAMPLE.from, wire.y + dy * EXAMPLE.from, { waveId: null, warping: false });
    this.example = { drone, way: EXAMPLE.from, dx, dy };
    yield until(() => !drone.alive, EXAMPLE.patience);
    this.example = null;
    yield wait(1);
  }

  /** Barrow's machines. Everything from the practice works on them, too. */
  private *simulation(): Script {
    const { controls, field } = this;
    this.shot = 'fight';
    this.abrupt = false;
    field.harm = 1;
    field.setCount(11);
    controls.fire = this.charging = true;
    this.alarm('Enemy mob inbound.', 'alone');
    yield wait(1.3);
    if (this.trail) this.arrive();
    this.pulling = true;
    const first = this.barrows(0);
    // On the first try some of them are there already.
    const greeters = this.again ? [] : first.slice(0, 3);
    if (greeters.length > 0) yield* this.greeting(greeters);
    this.radio = null;
    for (let i = 0; i < 4; i++) field.add('fuel', field.ahead(560 + i * 90, 0.6));
    this.fighting = true;
    const before = this.world.stats.damageTaken;
    this.repairTo = REPAIR_TO;
    for (let n = 0; n < WARM_UP; n++) yield* this.assault(n, n === 0 ? first : this.barrows(n), { there: n === 0 ? greeters.length : 0 });
    yield wait(1);
    yield this.pilot('I thought you said have fun... I am bored, Marrow.', 'field', 'mockery');
    yield this.barrow('mockery', "Sure, 'KID', let me give you a REAL BATTLE!");
    const boast = (): void => void this.barrow('mockery', 'I assembled these on my own by the way. You like?');
    const { stats, player } = this.world;
    const ace = (): boolean => this.monitor.toughness >= ACE.toughness && (stats.damageTaken - before) / player.maxHull < ACE.hurt;
    let waves = WARM_UP + SERIOUS;
    for (let n = WARM_UP; n < waves; n++) {
      if (n === waves - 1 && waves === WARM_UP + SERIOUS && ace()) waves++;
      yield* this.assault(n, this.barrows(n), n === WARM_UP ? { remark: boast } : {});
    }
    yield* this.won();
  }

  /** One of them opens fire, hard, and the Falcon gets out of the way by herself. */
  private *greeting(greeters: AlienDef[]): Script {
    const { world, controls } = this;
    const p = world.player;
    // Nobody is shot down before they have made their entrance.
    controls.fire = false;
    this.field.harm = 0;
    this.spawn(greeters, 0);
    yield this.pilot('Uhhh, Barrow? These do not look friendly to me.', 'field', 'shocked');
    const near = world.aliens.filter((a) => a.alive && a.def.damage > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const at = near ? Math.atan2(near.y - p.y, near.x - p.x) : p.angle;
    controls.stick = false;
    this.slowTo = VOLLEY.slow;
    this.onMoment('dodge');
    for (let i = 0; i < VOLLEY.shots; i++) {
      const a = at + Math.PI + (i - (VOLLEY.shots - 1) / 2) * VOLLEY.spread;
      world.spawnProjectile({
        team: 'alien', ownerId: null, kind: 'spore', x: p.x + Math.cos(at) * (VOLLEY.from + (i % 2) * 40), y: p.y + Math.sin(at) * (VOLLEY.from + (i % 2) * 40),
        vx: Math.cos(a) * VOLLEY.speed, vy: Math.sin(a) * VOLLEY.speed, life: 1.6, radius: 13, damage: 0,
        pierceLeft: 0, homing: 0, targetId: null, splash: 0, chain: 0, chainRange: 0, knockback: 0, spin: 0, stagger: 0,
      });
    }
    this.dodge = { moveX: 0, moveY: 0, fire: false };
    yield wait(VOLLEY.look);
    const side = at + (Math.sin(p.angle - at) >= 0 ? Math.PI / 2 : -Math.PI / 2);
    this.dodge = { moveX: Math.cos(side), moveY: Math.sin(side), fire: false };
    p.vx += Math.cos(side) * VOLLEY.kick;
    p.vy += Math.sin(side) * VOLLEY.kick;
    yield wait(VOLLEY.dodge);
    this.dodge = null;
    this.slowTo = null;
    this.field.harm = 1;
    controls.stick = controls.fire = true;
    yield this.barrow('mockery', 'And they are not. Have fun!');
  }

  /** Wave `n`: from the third on, Barrow is serious. */
  private barrows(n: number): AlienDef[] {
    return this.machines(n, SIZES[n]!, n >= WARM_UP ? REAL : 0);
  }

  /** Barrow calls them off. */
  protected *lost(): Script {
    this.sendHome(WAY_HOME);
    yield this.barrow('calm', "Well, rush back to base. That bill ain't gonna pay itself.");
    yield wait(0.4);
  }

  /** The music breaks off, and there it is. */
  private *light(): Script {
    this.abrupt = false;
    this.score = 'yard';
    this.field.setCount(20);
    yield wait(PAUSE);
    yield this.pilot('Well? Call me a beginner again, Barrow, I dare ya.');
    yield this.barrow('calm', 'Fly back to base, ya show off...');
    this.abrupt = true;
    this.score = null;
    yield wait(1);
    // Once, and it is gone: Barrow has missed it.
    const signal = (this.signal = new Signal(this.world));
    signal.blink(CORNER.topRight);
    yield wait(BLINKS_SECONDS + 1.6);
    yield this.pilot('...Barrow. Did you see that?', 'field', 'alert');
    yield this.barrow('calm', 'See what?');
    yield wait(1.1);
    yield this.pilot("Three blinks. It's three blinks, Barrow!", 'field', 'alert');
    yield this.barrow('scoffing', `...${this.pilotName}, it is an open space, it could be anything.`);
    for (const corner of [CORNER.topRight, CORNER.bottomRight]) {
      signal.blink(corner, true);
      yield until(() => signal.reached, LIGHT_PATIENCE);
      yield wait(0.5);
    }
    // Once more, but nobody gets there.
    signal.blink(CORNER.topRight);
    yield wait(BLINKS_SECONDS + 0.4);
    this.signal = null;
    yield this.voss('stern', `${this.pilotName}, come in...`);
    yield wait(1.1);
    yield this.pilot('Yes, Commander Voss.', 'field', 'alert');
    yield this.voss('stern', 'I need to brief you at the base.');
    yield this.barrow('laughing', 'Well, guess you are needed elsewhere, Captain I-am-your-senior.');
    yield this.voss('stern', 'You too, Barrow.');
    yield wait(PAUSE);
    this.abrupt = false;
    this.score = 'yard';
    this.sendHome(WAY_HOME);
    yield until(() => this.home.distance < ARRIVED);
    this.shot = 'arrival';
    yield wait(0.8);
    this.end();
  }

  // ---------------------------------------------------------------- helpers

  private barrow(mood: Mood, text: string): Wait {
    return this.say('barrow', mood, text);
  }

  /** One accident is one line, however many things it hit. */
  private write(entry: () => void): void {
    if (this.clock - this.billed < BILL_GAP) return;
    this.billed = this.clock;
    entry();
    this.onMoment('billed');
  }

  private release(): void {
    this.prop = null;
    this.mark = this.lure = this.hint = null;
    this.example = null;
    this.tied.length = 0;
  }

  /** Straight into the wire, over and over until it catches. */
  private fly(e: NonNullable<ThreeBlinks['example']>, dt: number): void {
    const { prop } = this;
    if (!prop?.partner || !e.drone.alive) return;
    e.way -= EXAMPLE.speed * dt;
    if (e.way < -60) e.way = EXAMPLE.from;
    const [x, y] = [(prop.x + prop.partner.x) / 2, (prop.y + prop.partner.y) / 2];
    Object.assign(e.drone, { x: x + e.dx * e.way, y: y + e.dy * e.way, vx: 0, vy: 0, angle: Math.atan2(-e.dy, -e.dx) });
  }

  /** Keeps the trick within reach, and the drones circling the pod while there is one. */
  private hold(dt: number): void {
    const { prop, field, world } = this;
    if (!prop) return;
    if (field.devices.includes(prop)) {
      const p = world.player;
      if (Math.hypot(prop.x - p.x, prop.y - p.y) > STAGE.lost) {
        const to = field.ahead(STAGE.at, 0.2);
        const [dx, dy] = [to.x - prop.x, to.y - prop.y];
        for (const d of prop.partner ? [prop, prop.partner] : [prop]) {
          d.x += dx;
          d.y += dy;
        }
      }
      this.mark = prop.partner ? { x: (prop.x + prop.partner.x) / 2, y: (prop.y + prop.partner.y) / 2 } : prop;
      this.lure = prop.kind === 'fuel' ? prop : null;
      for (const t of this.tied) {
        t.angle += dt * 0.7;
        Object.assign(t.drone, { x: prop.x + Math.cos(t.angle) * ORBIT, y: prop.y + Math.sin(t.angle) * ORBIT, vx: 0, vy: 0 });
      }
    } else this.mark = this.lure = this.hint = null;
  }

}
