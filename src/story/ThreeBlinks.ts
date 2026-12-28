/**
 * Mission 2 of ACT I: "Three Blinks", the part that is flown. Barrow checks the
 * repaired Falcon in the scrapyard: a course of rings, three tricks on old
 * drones, then a light that shouldn't be there, and scavengers. About six
 * minutes. What comes before and after it, in the hangar, is HangarVisit.ts.
 *
 * The lines are from docs/story/ACT1_MISSION2.md.
 */
import { ALIENS, type AlienDef } from '../config/aliens';
import { lerp } from '../core/math';
import type { Device } from '../sim/hazards/HazardField';
import type { Alien } from '../sim/types';
import type { World } from '../sim/World';
import { Bill } from './Bill';
import type { Mood } from './cast';
import { Course } from './Course';
import { practiceDrone } from './practice';
import { until, wait, type Script, type Wait } from './script';
import { Signal } from './Signal';
import { breather, squadron } from './squadrons';
import { StoryMission } from './StoryMission';

const RINGS = 14;
/** Rings in a row without a knock that earn a compliment. */
const CLEAN_RUN = 4;
/** Seconds between two lines on the bill. */
const BILL_GAP = 1.2;
/** Where a trick is set up, and how far away it may fall before it is set up again. */
const STAGE = { at: 950, lost: 1900 } as const;
/** Squadrons keep coming until the fight has run this long (seconds); then comes the big one. */
const SCAVENGE = 105;
/** What Barrow has shown them drifts in with each. */
const TRICKS = ['turret', 'wire', 'fuel', 'turret', 'fuel'] as const;
const SIDES: readonly (readonly number[])[] = [[-Math.PI / 2, Math.PI / 2], [Math.PI], [-Math.PI / 2, Math.PI, Math.PI / 2]];
/** Nobody has to solve a trick to go on. */
const PATIENCE = 45;
const ORBIT = 105;
/** Pods around the big one: how many, and seconds until a new one drifts in. */
const PODS = { count: 5, every: 1.6, near: 420, far: 760 } as const;
const PAUSE = 1.5;
const LONG_PAUSE = 4;

/** The big one: as fast as it has to be, and no bomb, because the pods are the way to end it. */
function juggernaut(toughness: number): AlienDef {
  const { proximityBomb: _bomb, ...def } = ALIENS.juggernaut;
  return { ...def, hull: Math.round(lerp(420, 820, toughness)), speed: 230, damage: lerp(9, 20, toughness), drawScale: 4.2, radius: 44, flees: false, techChance: 0 };
}

export class ThreeBlinks extends StoryMission {
  override readonly bill = new Bill();
  /** The player came back when the commander called. Null until then. */
  obeyed: boolean | null = null;
  private course: Course | null = null;
  /** Rings since the last knock. */
  private clean = 0;
  private bumps = 0;
  private billed = -BILL_GAP;
  /** What is being practised on. */
  private prop: Device | null = null;
  private readonly tied: { drone: Alien; angle: number }[] = [];
  private docking = false;
  private podTimer: number | null = null;
  private readonly off: () => void;

  constructor(world: World, name: string | null) {
    super(world, name, { start: 14_000, hold: 14_000, pace: 0 });
    const p = world.player;
    p.angle = p.aim = -Math.PI / 2;
    p.vy = -p.def.speed;
    this.field.territory = 'yard';
    this.field.harm = 0.4;
    this.field.setCount(24);
    this.field.scatter(12, 420, 1500);
    this.score = 'yard';
    this.pulling = false;
    this.repairing = true;
    this.controls.stick = true;
    this.off = world.bus.on('shipDestroyed', (e) => {
      if (e.id === world.player.id) this.write(() => this.bill.shotDown());
    });
  }

  override destroy(): void {
    super.destroy();
    this.off();
  }

  override steer(input: Parameters<StoryMission['steer']>[0]): ReturnType<StoryMission['steer']> {
    if (!this.docking) return super.steer(input);
    return { moveX: Math.cos(this.home.bearing) * 0.7, moveY: Math.sin(this.home.bearing) * 0.7, fire: false };
  }

  override step(dt: number): void {
    super.step(dt);
    if (this.field.bumps > this.bumps) {
      this.bumps = this.field.bumps;
      this.clean = 0;
      this.write(() => this.bill.knock());
    }
    if (this.course) {
      this.course.step(dt);
      this.gates = this.course.gates;
      this.mark = this.course.next;
    }
    this.signal?.step(dt);
    this.hold(dt);
    if (this.podTimer !== null && (this.podTimer -= dt) <= 0) {
      this.podTimer = PODS.every;
      if (this.field.devices.filter((d) => d.kind === 'fuel').length < PODS.count) this.dropPod();
    }
  }

  // ---------------------------------------------------------------- the mission

  protected *script(): Script {
    yield* this.rings();
    yield* this.practice();
    yield* this.light();
    yield* this.alone();
    yield* this.quiet();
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
        yield this.barrow('grief', 'I felt that. In my heart. And in my wallet.');
      } else if (!praised && this.clean >= CLEAN_RUN) {
        praised = true;
        yield this.barrow('alert', "Okay... okay! Now you're just showing off.");
      }
    }
    this.course = null;
    this.mark = null;
    if (this.bill.knocks === 0) yield this.barrow('calm', "Not a scratch. I'm almost disappointed.");
    yield wait(1);
    this.gates = [];
  }

  /** One trick at a time, each pointed out and never explained. */
  private *practice(): Script {
    const { field, controls } = this;
    controls.fire = true;
    this.charging = true;
    field.setCount(13);
    yield this.barrow('calm', "I put some old drones out there. They don't shoot. They barely fly. Be nice to them.");
    yield this.pilot("And if I'm not?");
    yield this.barrow('calm', "That's the spirit.");

    this.prop = field.add('fuel', field.ahead(STAGE.at, 0.2));
    this.kills = 0;
    for (let i = 0; i < 3; i++) {
      const at = this.prop;
      const drone = this.world.spawnAlien(practiceDrone(i, 40), at.x, at.y, { waveId: null, warping: false });
      this.tied.push({ drone, angle: (i / 3) * Math.PI * 2 });
    }
    yield this.barrow('calm', 'You could shoot them one by one... or you could shoot the thing that goes BOOM.');
    yield until(() => this.kills >= 3, PATIENCE);
    this.release();
    yield wait(1.4);

    const turret = (this.prop = field.add('turret', field.ahead(STAGE.at, 0.2)));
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
    yield wait(1.2);

    this.prop = field.add('wire', field.ahead(STAGE.at, 0.2));
    this.kills = 0;
    this.spawn([practiceDrone(0, 330), practiceDrone(2, 310)]);
    yield this.barrow('calm', "Don't fly into the sparkly part. That part is for them.");
    yield until(() => this.kills >= 2, PATIENCE);
    this.release();
    yield wait(1.4);
  }

  /** The music stops in the middle of a word. */
  private *light(): Script {
    const { controls, dialogue, field } = this;
    this.barrow('calm', "Not bad, Cadet. Not bad at all. Come home, the soup's getting co-");
    yield until(() => dialogue.spoken || dialogue.idle);
    dialogue.cut();
    this.abrupt = true;
    this.score = null;
    controls.fire = false;
    field.setCount(20);
    this.gps = true;
    yield wait(2.6);
    const signal = (this.signal = new Signal(this.world, this.home.bearing + Math.PI + this.world.rng.range(-0.4, 0.4)));
    yield wait(4.6);
    yield this.pilot('...Barrow. Do you see that?', 'field', 'alert');
    yield this.barrow('calm', 'See what?');
    yield wait(LONG_PAUSE);
    yield this.pilot("Three blinks. It's three blinks, Barrow!", 'field', 'alert');
    yield this.barrow('grief', "...That's not possible, kid.");
    yield wait(PAUSE);
    yield this.voss('stern', 'Cadet. Turn around.');
    yield this.pilot("Commander, there's a signal, it's one of ours-", 'field', 'alert');
    signal.watch();
    yield this.voss('stern', 'There is nothing out there. Come home. That is an order.');
    yield wait(PAUSE);
    yield this.pilot("...How do you know what I'm looking at?");
    yield wait(LONG_PAUSE);
    this.obeyed = !signal.followed;
    yield this.voss('stern', '...');
    signal.out = true;
    this.alarm('Enemy mob inbound.', 'alone');
    yield wait(1.8);
  }

  /** Everything Barrow just showed works on them, too. */
  private *alone(): Script {
    const { world, field, monitor, controls } = this;
    const began = this.clock;
    this.shot = 'fight';
    this.signal = null;
    this.gps = false;
    this.pulling = true;
    controls.fire = true;
    field.harm = 1;
    field.setCount(11);
    yield this.barrow('alert', "Scavengers! They've come for the scrap. And you're parked in it!");
    yield this.pilot('Can you get out here?', 'field', 'alert');
    yield this.barrow('alert', "In what? You're WEARING my ship!");
    yield wait(PAUSE / 2);
    this.radio = null;
    // Small ones, straight through the pods.
    for (let i = 0; i < 4; i++) field.add('fuel', field.ahead(560 + i * 90, 0.6));
    this.mortal = true;
    this.barrow('calm', 'Listen. Everything I just showed you... it works on them too.');
    yield* this.wave(squadron(0, monitor.toughness, false, world.rng), [0]);
    yield wait(2.5);

    // Then faster ones, from everywhere.
    for (let n = 0; n < 2 || this.clock - began < SCAVENGE; n++) {
      for (const i of [n, n + 1]) field.add(TRICKS[i % TRICKS.length]!, field.ahead(800, 0.6));
      yield* this.wave(squadron(n + 2, monitor.toughness, false, world.rng), SIDES[n % SIDES.length]!);
      yield wait(breather(monitor.toughness));
    }

    // It comes through the wreckage, and the way out closes behind it.
    field.setCount(18);
    this.podTimer = 0;
    this.spawn([juggernaut(monitor.toughness)], 0);
    this.barrow('alert', "Oh, that's a big one. Kid... the pods. ALL the pods!");
    yield* this.wave(squadron(0, monitor.toughness, false, world.rng), [-1.2, 1.2]);
    this.podTimer = null;
    yield until(() => world.player.status === 'active' && world.hulks.length === 0);
  }

  private *quiet(): Script {
    const { controls, field } = this;
    this.mortal = false;
    controls.fire = false;
    this.abrupt = false;
    this.score = null;
    this.shot = 'arrival';
    field.harm = 0;
    field.setCount(6);
    this.gps = true;
    yield wait(5);
    yield this.barrow('grief', '...Cadet? Talk to me.');
    yield wait(PAUSE);
    yield this.pilot('...');
    yield this.pilot('Put it on the bill.');
    yield this.barrow('alert', 'Ha... haha... HAHAHA! HAHAHAHAHA!');
    controls.stick = false;
    this.docking = true;
    yield wait(2.4);
    this.end();
  }

  // ---------------------------------------------------------------- helpers

  private barrow(mood: Mood, text: string): Wait {
    return this.say('barrow', mood, text);
  }

  /** Sends them in from these sides, and is over when nobody is left. */
  private *wave(enemies: AlienDef[], sides: readonly number[]): Script {
    const { world, monitor } = this;
    monitor.begin(enemies.length, enemies.reduce((sum, d) => sum + d.hull, 0));
    sides.forEach((side, i) => this.spawn(enemies.filter((_, n) => n % sides.length === i), side));
    yield until(() => world.aliens.every((a) => !a.alive || a.def.damage === 0));
    monitor.judge();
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
    this.mark = null;
    this.tied.length = 0;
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
      for (const t of this.tied) {
        t.angle += dt * 0.7;
        Object.assign(t.drone, { x: prop.x + Math.cos(t.angle) * ORBIT, y: prop.y + Math.sin(t.angle) * ORBIT, vx: 0, vy: 0 });
      }
    } else this.mark = null;
  }

  /** Between the player and the big one, so there is always one to shoot. */
  private dropPod(): void {
    const { world, field } = this;
    const big = world.aliens.find((a) => a.alive && a.def.big);
    const at = big ?? world.player;
    const a = world.rng.range(0, Math.PI * 2);
    const d = big ? world.rng.range(130, 260) : world.rng.range(PODS.near, PODS.far);
    field.add('fuel', { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d });
  }
}
