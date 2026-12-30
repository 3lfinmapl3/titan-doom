/**
 * Mission 3 of ACT I: "Violet", the part that is flown. The player leads Barrow
 * down the supply lane, finds the lamp of Sable's ship on a Wrecker, fights for
 * it, and tows home what is left of her. About fifteen minutes. The station
 * before and after it is in StationVisit.ts and VioletHome.ts.
 *
 * It can be lost, and the next try begins with the last part that was reached (PART).
 *
 * The lines are from docs/story/SCRIPT.md: change both.
 */
import type { AlienDef } from '../config/aliens';
import { lerp } from '../core/math';
import { damageShip } from '../sim/combat';
import type { Device, Rock } from '../sim/hazards/HazardField';
import type { Alien, ControlIntent, Ship, WingOrder } from '../sim/types';
import type { World } from '../sim/World';
import type { Mood } from './cast';
import { SEAT_SECONDS, THOUGHT_AT, TRUTH_AT } from './film/SeatFilm';
import { until, wait, type Script, type Wait } from './script';
import { CORNER, Signal } from './Signal';
import { bigOne, mob, trophy } from './squadrons';
import { Stage } from './Stage';
import { Tow } from './Tow';
import { WaveMission, type Again } from './WaveMission';

/** The runway: how long the engines build up, how hard they push, the most it gets to, where the deck ends, and how late the Hammer is. */
const RUNWAY = { hold: 2.8, push: 950, top: 1500, edge: -3700, side: 135, late: 0.18 } as const;
/** Haulers waiting beside The Base, and the ones that greet on the way home. */
const QUEUE = { count: 7, side: 470, gap: 430, from: 500 } as const;
const PARADE = { count: 6, speed: 250, side: 330, gap: 430, from: 1700 } as const;
/** The station's ships that carry freight (textures.ts, TRAFFIC). */
const FREIGHT = [0, 4, 0, 1] as const;
/** Where the next try begins. */
export const PART = { mob: 0, machines: 1, big: 2 } as const;
/** The way out, and seconds it goes on through the wreckage: far enough to feel far from The Base. */
const ONWARD = -Math.PI / 2;
const THROUGH = 30;
/** How near the player comes to the ones who are busy, how long it waits for that, and how far off both ships stay. */
const CREEP = { near: 560, patience: 20, crew: 5, keep: 370 } as const;
const LIGHT_PATIENCE = 22;
/** Machines in each group of the first battle, about three minutes together, and in the waves after the talk. */
const FIRST = [16, 21, 26] as const;
const AFTER = [19, 21] as const;
/** There are many of them, so each takes longer to break and hits less hard. */
const STOUT = { hull: 1.8, damage: 0.55 } as const;
/** Two ships fight here, so each wave is this much tougher than the player alone could handle. */
const HARDER = 0.3;
const REPAIR_TO = 0.75;
/** The Hammer: seconds she stalls, the hull she stalls at, and what she has when she is back. */
const STALL = { seconds: 4, at: 0.12, back: 0.65 } as const;
/** Who gathers round both ships when they stop fighting: how many, between how near and how far, where they come from, and how fast at most, units/s. */
const CROWD = [{ count: 12, near: 430, far: 900, from: 1500, speed: 330 }, { count: 24, near: 620, far: 1500, from: 2100, speed: 380 }] as const;
const RETREAT = 520;
/** How fast somebody who talks moves round to the upper half of the picture, radians a step. */
const CLIMB = 0.014;
const GONE = 1700;
/** Seconds without a swing before one of them shows what the tail can do. */
const SELF_DEMO = 6;
const DEMO_SPEED = 560;
/** The big one: pods it has to swallow, how many drift around and how far from the player, and how far away it stands for the last one. */
const FEAST = { pods: 5, around: 3, every: 3.2, off: [360, 620], stand: 600, swing: 8, throwSpeed: 1050 } as const;
/** What it does to those who keep away from its jaws: scrap thrown at them, and friends of the family after every pod. */
const TEMPER = { every: 5.6, pieces: 6, spread: 0.75, speed: 430, first: 4, guests: 2, hurt: 7 } as const;
/** The Base is this far off when they turn round, longer than there is to say; and where the picture begins to fade. */
const WAY_HOME = 13_000;
const ARRIVED = 1400;
/** The front of Sable's ship, behind the Hammer. */
const NOSE_BEHIND = 230;
const FAR = 30_000;
/** Rust among rust: the Hammer glows in a colour that no machine has. */
const FRIEND = 0x2fff9e;

interface Held {
  alien: Alien;
  at: () => { x: number; y: number; angle: number };
}

export class Violet extends WaveMission {
  override readonly stage = new Stage();
  private readonly hammer: Ship;
  /** Seconds since the engines were started; null once she flies free. */
  private launched: number | null = null;
  /** Whoever isn't fighting right now stands where the script puts it. */
  private held: Held[] = [];
  private leaving: Alien[] = [];
  /** The one that wears Sable's ship. */
  private jewel: Alien | null = null;
  private weapons = false;
  private readonly told = new Set<string>();
  private demo: Alien | null = null;
  private eaten = 0;
  private big: Alien | null = null;
  /** Both ships stay where they are and look at this. */
  private standoff: { x: number; y: number } | null = null;
  private temper: number = TEMPER.first;
  /** The last pod: where it hangs, until it is on its way. */
  private lastPod: { pod: Device; flying: boolean; since: number } | null = null;
  private readonly off: () => void;

  constructor(world: World, name: string | null, again: Again | null = null) {
    super(world, name, again, { start: FAR, hold: FAR, pace: 0 });
    this.hammer = world.ships.find((s) => s !== world.player)!;
    const p = world.player;
    for (const s of [p, this.hammer]) Object.assign(s, { status: 'active', alive: true, angle: -Math.PI / 2, aim: -Math.PI / 2 });
    p.x = -RUNWAY.side;
    this.hammer.x = RUNWAY.side + 20;
    this.hammer.y = p.y + 30;
    this.hammer.order = 'with';
    // Crooked, with one engine far too big.
    this.hammer.def = { ...this.hammer.def, look: 'ship-hammer-scrap', speed: p.def.speed * 1.06, aura: FRIEND };
    this.onward = ONWARD;
    // Out of the picture on the widest screens as well.
    this.spawnAt = 1300;
    world.wingFloor = STALL.at;
    this.field.territory = 'yard';
    this.field.harm = 0.4;
    this.pulling = false;
    this.repairing = true;
    this.score = 'yard';
    this.off = world.bus.on('swallowed', () => this.eaten++);
    this.part = again?.part ?? PART.mob;
    if (again) p.vy = -p.def.speed;
    else {
      this.launched = 0;
      this.stage.deck = { edge: RUNWAY.edge };
      this.stage.haulers = Array.from({ length: QUEUE.count }, (_, i) => ({
        x: QUEUE.side + (i % 2) * 60, y: RUNWAY.edge - QUEUE.from - i * QUEUE.gap, vx: 0, vy: 0, angle: -Math.PI / 2, look: FREIGHT[i % 4]!, broken: false, phase: i * 0.4,
      }));
    }
  }

  override destroy(): void {
    super.destroy();
    this.off();
  }

  override command(order: WingOrder): void {
    if (!this.orders) return;
    this.hammer.order = order;
    this.orders = { now: order, hint: false };
    if (order === 'with') this.once('with', 'alert', 'Right beside you!');
    else this.once('on', 'laughing', "HAMMER TIME! ...I've waited so long to say that.");
  }

  override steer(input: ControlIntent): ControlIntent {
    if (this.launched !== null) return { moveX: 0, moveY: -1, fire: false };
    return super.steer(input);
  }

  override step(dt: number): void {
    super.step(dt);
    this.stage.step(dt);
    if (this.launched !== null) this.takeOff(this.launched += dt, dt);
    this.signal?.step(dt);
    for (const h of this.held) this.hold(h);
    this.standOff();
    this.retreat(dt);
    this.wingman();
    this.wearLamp();
    this.fallIn(dt);
    this.feast(dt);
    this.stageHands();
  }

  // ---------------------------------------------------------------- the mission

  protected *script(): Script {
    if (this.again) {
      this.controls.stick = true;
      this.lead();
      yield wait(1.4);
    } else {
      yield* this.lane();
      yield* this.box();
      yield* this.violet();
    }
    const { part } = this;
    if (part === PART.mob) {
      yield* this.firstBattle();
      yield* this.maker();
    }
    if (part <= PART.machines) {
      this.part = PART.machines;
      yield* this.battle();
      yield* this.cable();
    } else this.takeTail();
    this.part = PART.big;
    yield* this.bigOne();
    yield* this.seatScene();
    yield* this.wayHome();
  }

  private *lane(): Script {
    this.onMoment('runway');
    yield until(() => this.launched === null);
    // She flies on by herself until there is somewhere to go.
    this.glide = { x: 0, y: -0.7 };
    yield this.say('hauler', 'calm', 'Falcon, Hammer, this is the hauler Patient Mule. We have got water for a thousand on board.');
    yield this.say('hauler', 'calm', 'And nowhere to go with it. That lane is all yours.');
    this.field.setCount(10);
    yield this.pilot("We'll do our best, Patient Mule.");
    this.field.setCount(16);
    yield wait(0.8);
    this.glide = null;
    this.controls.stick = true;
    this.lead();
    yield wait(6);
    yield this.barrow('calm', 'So, which way, boss?');
    yield this.pilot("Don't call me that. You've been here far longer than me.", 'field', 'offended');
    yield this.barrow('calm', 'In the workshop. Up here I am the new one. You told me so yourself. Hollering.');
    this.field.setCount(32);
    yield this.pilot('Through the wreckage. Slow and quiet.');
    yield this.barrow('calm', 'Right behind you.');
    yield wait(THROUGH);
    this.field.setCount(14);
  }

  /** The Wreckers are busy with a hauler, and Barrow's box works. */
  private *box(): Script {
    const { world: { player: p }, stage, field } = this;
    this.score = null;
    field.harm = 0;
    field.setCount(10);
    const at = this.arrive();
    const hauler = { ...at, vx: 0, vy: 0, angle: 0.7, look: 0, broken: true, phase: 0 };
    stage.haulers = [hauler];
    mob(4, CREEP.crew, 0, this.world.rng).forEach((def, i) => {
      const a = (i / CREEP.crew) * Math.PI * 2;
      const r = 150 + (i % 2) * 45;
      const alien = this.quiet(def, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r);
      this.held.push({ alien, at: () => {
        const b = a + Math.sin(this.clock * 0.5 + i * 2) * 0.35;
        return { x: hauler.x + Math.cos(b) * r, y: hauler.y + Math.sin(b) * r * 0.8, angle: b + Math.PI + Math.sin(this.clock * 3 + i) * 0.12 };
      } });
    });
    this.mark = hauler;
    yield until(() => Math.hypot(hauler.x - p.x, hauler.y - p.y) < CREEP.near, CREEP.patience);
    this.mark = null;
    this.shot = 'close';
    // Nobody goes any nearer.
    this.controls.stick = false;
    this.standoff = hauler;
    yield wait(1.2);
    yield this.barrow('calm', 'Are we being quiet?');
    yield this.pilot("Barrow, this is space. They can't hear you.");
    yield this.barrow('calm', "You don't know that.");
    this.onMoment('box');
    yield wait(0.7);
    yield this.wrecker('alert', 'MINE.');
    yield this.wrecker('offended', 'NO. MINE.');
    yield this.wrecker('alert', 'YOU HAVE ARM ALREADY.');
    yield this.wrecker('offended', 'TWO ARM BETTER.');
    yield wait(0.9);
    yield this.pilot('...Are they fighting over scrap?', 'field', 'confused');
    yield this.barrow('laughing', 'It works! It actually works! Oh, you beautiful, beautiful wizard. Thank you!');
    yield this.barrow('calm', 'Remind me to bring them soup when we get back. The big bowl.');
    this.shot = 'flight';
  }

  /** Three blinks in Sable's colour, and who wears them. */
  private *violet(): Script {
    const { stage, world } = this;
    yield wait(0.6);
    const signal = (this.signal = new Signal(world, 'violet'));
    signal.blink(CORNER.topRight, true);
    yield wait(1.6);
    this.standoff = null;
    this.controls.stick = true;
    yield this.barrow('alert', 'Three blinks! I saw it! I saw it this time!');
    yield this.pilot("Violet... That's not Lark. That's Sable!", 'field', 'alert');
    yield until(() => signal.reached, LIGHT_PATIENCE);
    this.letGo();
    signal.power = 1.35;
    signal.blink(CORNER.topRight, true);
    this.score = 'calm';
    yield this.pilot(`Sable! Sable, come in! It's me, it's ${this.pilotName}!`, 'field', 'panicky');
    yield wait(2);
    yield this.pilot('Hold on, we are coming to you!', 'field', 'alert');
    yield until(() => signal.reached, LIGHT_PATIENCE);
    this.signal = null;

    const at = this.field.ahead(900, 0.1);
    const jewel = (this.jewel = this.quiet(trophy(0), at.x, at.y));
    // It keeps its distance, whichever way the player flies.
    this.held.push({ alien: jewel, at: () => this.facing(jewel, 370, 540) });
    stage.lamp = { x: at.x, y: at.y, vx: 0, vy: 0, angle: 0, spin: 0 };
    this.shot = 'close';
    yield until(() => Math.hypot(jewel.x - world.player.x, jewel.y - world.player.y) < 680, 6);
    this.abrupt = true;
    this.score = null;
    yield wait(2);
    yield this.wrecker('calm', 'PRETTY LIGHT. MINE.');
    yield wait(2);
    yield this.pilot("That is Sable's wing...", 'field', 'grief');
    yield wait(1.5);
    yield this.through('That does not belong to you.');
    yield this.wrecker('scoffing', 'IT DRIFTED. WE FOUND. FINDERS KEEPERS.');
    this.shot = 'arrival';
    const now = stage.clock;
    const p = world.player;
    stage.eyes = Array.from({ length: 15 }, (_, i) => {
      const a = i * 2.39996;
      const r = 620 + (i % 4) * 110;
      return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * 0.7, at: now + 0.3 + (i === 0 ? 0 : 1 + i * 0.09) };
    });
    yield wait(2.2);
    yield this.barrow('stern', '...What do we do, Cadet?');
    yield wait(1);
    yield this.through('WE... |0.6|RE-FIND.');
    this.abrupt = false;
    stage.eyes = [];
  }

  /** Three groups, one after the other, each from somewhere out there. */
  private *firstBattle(): Script {
    this.letGo();
    this.toArms();
    this.orders = { now: 'with', hint: true };
    this.alarm('Enemy mob inbound.', 'alone');
    for (const [n, size] of FIRST.entries()) yield* this.assault(n, this.machines(n, size, HARDER), n === 0 ? { remark: () => (this.radio = null) } : {});
  }

  /** The battle goes on, or begins here after a defeat. */
  private toArms(): void {
    this.fighting = this.weapons = this.pulling = true;
    this.controls.stick = this.controls.fire = this.charging = true;
    this.field.harm = 1;
    this.field.setCount(11);
    this.repairTo = REPAIR_TO;
    this.shot = 'fight';
    this.score = 'alone';
  }

  /** They stop, because they know who built them. */
  private *maker(): Script {
    this.arrive();
    this.fighting = this.weapons = this.controls.fire = false;
    this.pulling = false;
    this.world.projectiles.length = 0;
    // Whatever Barrow was told: now he is at the player's side.
    const order = this.hammer.order ?? 'with';
    this.hammer.order = 'with';
    this.orders = null;
    // Time to patch up.
    this.repairTo = 1;
    this.score = 'yard';
    this.shot = 'arrival';
    yield wait(1);
    this.gather(CROWD[0]);
    yield wait(5);
    yield this.wrecker('confused', 'WAIT. BIG ROUND ONE. WE KNOW.');
    yield wait(1.5);
    yield this.wrecker('shocked', 'MAKER?');
    yield wait(2);
    yield this.pilot('Barrow... why is it calling you "Maker"?', 'field', 'confused');
    yield this.barrow('defensive', 'Could be a very common name out here.');
    yield this.wrecker('laughing', 'MAKER! MAKER!');
    yield this.pilot('Barrow.', 'field', 'stern');
    yield this.barrow('disappointed', '...Okay. Those practice machines you fought? They were not my first ones.');
    yield this.pilot('Barrow...', 'field', 'stern');
    yield wait(1);
    yield this.barrow('grief', 'Then one of them got out of the yard.');
    yield this.pilot('One?', 'field', 'stern');
    yield wait(1.2);
    yield this.barrow('grief', '...Eleven.');
    yield wait(1.4);
    this.gather(CROWD[1]);
    this.shot = 'wide';
    yield wait(6.5);
    yield this.pilot('THAT is not eleven!', 'field', 'shocked');
    yield this.barrow('defensive', 'Yeah they can repair each other! Kinda proud of that part.');
    yield this.pilot('Give me one reason I should not join their team right now.', 'field', 'disappointed');
    yield this.barrow('sighing', 'Uhhhh... this goes on my bill?');
    yield wait(1);
    this.letGo();
    this.hammer.order = order;
    this.toArms();
    this.lead();
    yield wait(1.2);
  }

  /** Two more waves, and the one that wears Sable's ship comes last. */
  private *battle(): Script {
    this.toArms();
    this.orders = { now: this.hammer.order ?? 'with', hint: this.again !== null };
    for (const [i, size] of AFTER.entries()) yield* this.assault(FIRST.length + i, this.machines(FIRST.length + i, size, HARDER));
    const at = this.arrive();
    if (this.jewel?.alive !== true) this.jewel = null;
    const jewel = (this.jewel = this.world.spawnAlien(this.eased(trophy(this.monitor.toughness)), at.x, at.y, { waveId: null, warping: false, angle: Math.PI / 2 }));
    this.stage.lamp = { x: at.x, y: at.y, vx: 0, vy: 0, angle: 0, spin: 0 };
    this.spawn(this.machines(2, 4), Math.PI / 2);
    let [x, y] = [jewel.x, jewel.y];
    yield (): boolean => {
      if (jewel.alive) [x, y] = [jewel.x, jewel.y];
      return !this.world.aliens.some((a) => a.alive && a.def.damage > 0);
    };
    this.jewel = null;
    const { lamp } = this.stage;
    // It spins off into the dark, for now.
    if (lamp) Object.assign(lamp, { vx: 330, vy: -210, spin: 5 });
    this.stage.tow = this.tail(x, y);
    this.orders = null;
    this.hammer.order = 'with';
    this.weapons = false;
    yield* this.won();
    this.stage.lamp = null;
  }

  protected *lost(): Script {
    const { hammer, world: { player: p } } = this;
    this.orders = null;
    this.weapons = false;
    this.stage.eyes = [];
    // In between, with smoke all around both.
    hammer.order = 'with';
    hammer.stall = 0;
    hammer.shield = 9;
    [hammer.x, hammer.y] = [p.x + Math.cos(p.angle) * 150, p.y + Math.sin(p.angle) * 150];
    this.stage.fumes.set('cover', { x: p.x, y: p.y, power: 1.6 });
    this.turnRound();
    yield this.barrow('stern', "That's enough! Get behind me, Cadet. We're going home.");
    yield wait(1.4);
  }

  // ---------------------------------------------------------------- what is left of her

  private *cable(): Script {
    const { controls, world, field } = this;
    const tow = this.stage.tow!;
    this.score = 'calm';
    field.setCount(9);
    this.repairTo = 1;
    this.mark = tow;
    yield this.barrow('alert', "There! The recorder is still inside the tail. I'm sending you my tow cable. Hook it up!");
    tow.ready = true;
    yield until(() => tow.hooked);
    this.mark = null;
    this.turnRound();
    this.score = 'hunted';
    this.shot = 'fight';
    yield wait(2.2);
    controls.fire = this.weapons = this.pulling = true;
    this.orders = { now: 'with', hint: false };
    const left = (): boolean => world.aliens.some((a) => a.alive && a.def.damage > 0);
    this.spawn(this.machines(0, 4).slice(0, 2), Math.PI / 2);
    const since = this.clock;
    yield until(() => tow.hits > 0 || this.clock - since > SELF_DEMO);
    if (tow.hits === 0) {
      this.demo = world.aliens.find((a) => a.alive) ?? null;
      if (!this.demo) {
        this.spawn(this.machines(0, 4).slice(0, 1), Math.PI / 2);
        this.demo = world.aliens.find((a) => a.alive) ?? null;
      }
      yield until(() => tow.hits > 0, 9);
      this.demo = null;
    }
    yield this.barrow('shocked', 'Did you just hit it with the thing we came here to SAVE?');
    yield this.pilot('Flight recorders are armoured.');
    yield wait(1.5);
    yield this.barrow('alert', '...Do it again!');
    for (const [n, size, from] of [[2, 4, -0.6], [3, 6, 1.4]] as const) {
      this.spawn(this.machines(n, size), from);
      yield until(() => !left());
      yield wait(1.6);
    }
    yield until(() => !left());
    this.orders = null;
    this.hammer.order = 'with';
  }

  /** It eats anything. */
  private *bigOne(): Script {
    const { world, field, stage } = this;
    const p = world.player;
    this.gps = false;
    this.weapons = false;
    this.pulling = false;
    this.abrupt = true;
    this.score = null;
    yield wait(1.2);
    this.onMoment('huge');
    const at = field.ahead(1250, 0.1);
    const big = (this.big = world.spawnAlien(bigOne(this.monitor.toughness), at.x, at.y, { waveId: null, warping: false, angle: Math.atan2(p.y - at.y, p.x - at.x) }));
    // First the talk, then the fight.
    this.held.push({ alien: big, at: () => this.facing(big, 640, 760) });
    this.shot = 'arrival';
    yield wait(1.6);
    yield this.barrow('shocked', 'OKAY... I did NOT build that one!');
    this.abrupt = false;
    this.score = 'alone';
    yield this.barrow('alert', 'It eats anything, Cadet! So feed it something bad!');
    // This one can win.
    this.held = [];
    this.toArms();
    this.pulling = false;
    this.eaten = 0;
    this.podTimer = 0;
    this.temper = TEMPER.first;
    while (this.eaten < FEAST.pods - 1) {
      const before = this.eaten;
      yield until(() => this.eaten > before);
      if (this.eaten < FEAST.pods - 1) this.spawn(this.machines(1, 4).slice(0, TEMPER.guests), world.rng.next() < 0.5 ? 1.7 : -1.7);
      yield wait(1.2);
    }
    this.fighting = false;
    for (const a of world.aliens) if (a !== big) this.leaving.push(a);

    // The last one: the swing.
    this.mark = null;
    this.weapons = this.controls.fire = false;
    for (const d of [...field.devices]) field.remove(d);
    this.held.push({ alien: big, at: () => this.facing(big, FEAST.stand, FEAST.stand) });
    yield wait(0.8);
    const pod = field.add('fuel', this.podPlace(big));
    this.lastPod = { pod, flying: false, since: this.clock };
    this.mark = pod;
    this.slowTo = 0.45;
    yield until(() => this.lastPod!.flying, FEAST.swing);
    this.throwPod();
    this.slowTo = 0.25;
    this.mark = null;
    const eaten = this.eaten;
    yield until(() => this.eaten > eaten, 3.4);
    if (this.eaten === eaten) {
      field.remove(pod);
      world.bus.emit('swallowed', { x: big.x, y: big.y });
    }
    this.lastPod = null;
    yield wait(0.9);
    this.slowTo = null;
    this.score = null;

    // Everything it ever swallowed.
    big.def = { ...big.def, look: 'wrecker-crusher-open', damage: 0 };
    big.actionState = 'idle';
    stage.fumes.set('big', { x: big.x, y: big.y, power: 1.2 });
    this.onMoment('spit');
    const [mx, my] = [big.x + Math.cos(big.angle) * big.def.radius, big.y + Math.sin(big.angle) * big.def.radius];
    world.bus.emit('explosion', { x: mx, y: my, radius: 230, color: 0xffa040, friendly: true });
    field.harm = 0;
    for (let i = 0; i < 16; i++) {
      const a = big.angle + (world.rng.next() - 0.5) * 1.5;
      const v = 130 + world.rng.next() * 260;
      field.addRock({ x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, radius: 16 + world.rng.next() * 26, spin: (world.rng.next() - 0.5) * 3 });
    }
    yield wait(1.6);
    yield this.wrecker('disappointed', '...BIG ONE FULL.');
    this.wobbleAway(big);
    yield until(() => Math.hypot(big.x - p.x, big.y - p.y) > GONE, 9);
    this.held = [];
    big.alive = false;
    this.big = null;
    stage.fumes.delete('big');
  }

  /** Through the pilot's own visor (film/SeatFilm.ts). */
  private *seatScene(): Script {
    const { world: { player: p }, hammer } = this;
    this.score = null;
    this.mark = null;
    this.field.setCount(6);
    yield wait(2.2);
    this.controls.stick = this.controls.fire = false;
    this.seat = 0;
    yield until(() => this.seat! > THOUGHT_AT);
    this.think("The buckle... |0.8|it isn't torn.");
    yield until(() => this.seat! > TRUTH_AT);
    this.think('Somebody opened it.');
    yield until(() => this.seat! > SEAT_SECONDS);
    this.dialogue.cut();
    this.seat = null;
    for (const s of [p, hammer]) s.vx = s.vy = 0;
    hammer.x = p.x + 210;
    hammer.y = p.y + 20;
    hammer.angle = p.angle = hammer.aim = p.aim = Math.PI / 2;
    this.takeNose();
    this.shot = 'close';
    this.still = true;
    yield wait(1.6);
    yield this.barrow('calm', '...Cadet?');
    yield wait(2);
    yield this.pilot("We're not leaving her here.", 'field', 'stern');
    yield wait(1.2);
    this.still = false;
  }

  private *wayHome(): Script {
    const { home, stage, world: { player: p } } = this;
    this.shot = 'flight';
    this.score = 'home';
    this.turnRound();
    const a = home.bearing;
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    stage.haulers = Array.from({ length: PARADE.count }, (_, i) => {
      const d = PARADE.from + i * PARADE.gap;
      return { x: p.x + ux * d - uy * PARADE.side, y: p.y + uy * d + ux * PARADE.side, vx: -ux * PARADE.speed, vy: -uy * PARADE.speed, angle: a + Math.PI, look: FREIGHT[i % 4]!, broken: false, phase: i * 0.35 };
    });
    yield wait(1.6);
    this.onMoment('greet');
    yield this.say('hauler', 'laughing', "Falcon, Hammer! The Patient Mule is moving! Drinks are on us. It's water. We have a LOT of water.");
    yield this.barrow('calm', 'You gave all the orders out there, you know.');
    yield this.pilot("I didn't.", 'field', 'defensive');
    yield until(() => home.distance < ARRIVED);
    this.shot = 'arrival';
    yield wait(0.8);
    this.end();
  }

  // ---------------------------------------------------------------- who says what

  private barrow(mood: Mood, text: string): Wait {
    return this.say('barrow', mood, text);
  }

  /** Signs first, then letters. */
  private wrecker(mood: Mood, text: string): Wait {
    return until(this.dialogue.say({ speaker: { who: 'wrecker', mood }, text, layout: 'field', box: 'in' }));
  }

  /** The pilot, through the box: letters first, then signs. */
  private through(text: string): Wait {
    return until(this.dialogue.say({ speaker: { who: 'pilot', mood: 'stern' }, text, layout: 'field', box: 'out' }));
  }

  private once(id: string, mood: Mood, text: string): void {
    if (this.told.has(id)) return;
    this.told.add(id);
    void this.barrow(mood, text);
  }

  // ---------------------------------------------------------------- the world, step by step

  protected override machines(n: number, size: number, harder = 0): AlienDef[] {
    return super.machines(n, size, harder).map((d) => ({ ...d, wild: true, hull: Math.round(d.hull * STOUT.hull), damage: d.damage * STOUT.damage }));
  }

  /** One that isn't fighting. */
  private quiet(def: AlienDef, x: number, y: number): Alien {
    return this.world.spawnAlien({ ...def, damage: 0, wild: true }, x, y, { waveId: null, warping: false });
  }

  private hold({ alien: a, at }: Held): void {
    if (!a.alive) return;
    Object.assign(a, at(), { vx: 0, vy: 0, spin: 0, attackTimer: 9, grip: null });
    a.hull = a.maxHull;
    a.actionState = a === this.big && this.lastPod ? 'windup' : 'idle';
    a.actionTimer = 1;
  }

  /** Where it stands to keep between `near` and `far` of the player, looking at them. */
  private facing(a: Alien, near: number, far: number): { x: number; y: number; angle: number } {
    const p = this.world.player;
    const d = Math.max(1, Math.hypot(a.x - p.x, a.y - p.y));
    const want = Math.min(far, Math.max(near, d));
    // It gets there without a jump, and drifts up, where no panel hides it.
    const r = d + (want - d) * 0.025;
    const at = Math.atan2(a.y - p.y, a.x - p.x);
    const up = Math.sin(at) > -0.45 ? (Math.cos(at) > 0 ? -1 : 1) * CLIMB : 0;
    return { x: p.x + Math.cos(at + up) * r, y: p.y + Math.sin(at + up) * r, angle: at + Math.PI };
  }

  /** They come in slowly out of the dark, from every side, and hang about: no two at the same distance, none of them quite still. */
  private gather({ count, near, far, from, speed }: (typeof CROWD)[number]): void {
    const { player: p, rng } = this.world;
    mob(4, count, 0, rng).forEach((def, i) => {
      const a = i * 2.39996 + rng.next() * 0.7;
      const r = near + (far - near) * Math.sqrt((i + rng.next()) / count);
      const out = from + rng.next() * 500;
      const alien = this.quiet(def, p.x + Math.cos(a) * out, p.y + Math.sin(a) * out);
      const [sway, pace, phase] = [30 + rng.next() * 60, 0.25 + rng.next() * 0.4, rng.next() * 9];
      let last = this.clock;
      this.held.push({ alien, at: () => {
        const dt = this.clock - last;
        last = this.clock;
        const t = this.clock * pace + phase;
        const [dx, dy] = [p.x + Math.cos(a) * r + Math.sin(t) * sway - alien.x, p.y + Math.sin(a) * r * 0.72 + Math.cos(t * 0.8) * sway - alien.y];
        const d = Math.max(1, Math.hypot(dx, dy));
        // Slower and slower, and never left behind.
        const step = Math.min(d, Math.max(Math.min(speed, d * 0.8), d > from ? 900 : 0) * dt);
        return { x: alien.x + (dx / d) * step, y: alien.y + (dy / d) * step, angle: Math.atan2(p.y - alien.y, p.x - alien.x) + Math.sin(t * 1.7) * 0.18 };
      } });
    });
  }

  /** Both ships keep their distance and look at what is going on there. */
  private stillness(s: Ship, x: number, y: number, to: { x: number; y: number }): void {
    const want = Math.atan2(to.y - s.y, to.x - s.x);
    s.x += (x - s.x) * 0.035;
    s.y += (y - s.y) * 0.035;
    s.vx = s.vy = 0;
    s.angle += Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle)) * 0.08;
    s.aim = s.angle;
  }

  private stand: { x: number; y: number } | null = null;

  private standOff(): void {
    const { standoff: to, hammer, world: { player: p } } = this;
    if (!to) {
      this.stand = null;
      return;
    }
    const a = Math.atan2(p.y - to.y, p.x - to.x);
    this.stand ??= { x: to.x + Math.cos(a) * CREEP.keep, y: to.y + Math.sin(a) * CREEP.keep };
    const side = Math.atan2(this.stand.y - to.y, this.stand.x - to.x) + Math.PI / 2;
    this.stillness(p, this.stand.x, this.stand.y, to);
    this.stillness(hammer, this.stand.x + Math.cos(side) * 190, this.stand.y + Math.sin(side) * 190, to);
  }

  /** The Base lies behind them, and it stays there. */
  private turnRound(): void {
    this.home.settle(WAY_HOME, ONWARD + Math.PI);
    this.gps = true;
    this.controls.stick = true;
  }

  /** The next try begins with the tail on the cable already. */
  private takeTail(): void {
    const p = this.world.player;
    const tow = (this.stage.tow = this.tail(p.x - Math.cos(ONWARD) * 200, p.y - Math.sin(ONWARD) * 200));
    tow.ready = tow.hooked = true;
    this.arrive();
  }

  /** What else is left of her comes home behind the Hammer. */
  private takeNose(): void {
    const { hammer: h } = this;
    const nose = (this.stage.nose = new Tow(this.world, h.x - Math.cos(h.angle) * NOSE_BEHIND, h.y - Math.sin(h.angle) * NOSE_BEHIND, h));
    nose.ready = nose.hooked = true;
  }

  /** Not said to anybody. */
  private think(text: string): void {
    void this.pilot(text, 'field', 'thinking');
  }

  /** Whoever was held flies off into the dark. */
  private letGo(): void {
    this.leaving.push(...this.held.map((h) => h.alien));
    this.held = [];
  }

  private retreat(dt: number): void {
    const { player: p, aliens } = this.world;
    this.leaving = this.leaving.filter((a) => a.alive);
    for (const a of this.leaving) {
      const d = Math.max(1, Math.hypot(a.x - p.x, a.y - p.y));
      const [dx, dy] = [(a.x - p.x) / d, (a.y - p.y) / d];
      Object.assign(a, { x: a.x + dx * RETREAT * dt, y: a.y + dy * RETREAT * dt, vx: 0, vy: 0, angle: Math.atan2(dy, dx), attackTimer: 9, actionState: 'idle', age: 0 });
      a.hull = a.maxHull;
      if (d < GONE) continue;
      a.alive = false;
      const i = aliens.indexOf(a);
      if (i >= 0) aliens.splice(i, 1);
      if (a !== this.jewel) continue;
      this.jewel = null;
      this.stage.lamp = null;
    }
  }

  /** Both side by side on the runway, then off, the Hammer a moment late. */
  private takeOff(t: number, dt: number): void {
    const { player: p } = this.world;
    const { hammer, stage } = this;
    const go = (s: Ship, late: number, before: number): void => {
      const since = t - RUNWAY.hold - late;
      const { speed } = s.def;
      let v = since < 0 ? 0 : Math.min(RUNWAY.top, since * RUNWAY.push);
      if (s.y < RUNWAY.edge) v = Math.max(speed, lerp(RUNWAY.top, speed, Math.min(1, (RUNWAY.edge - s.y) / 1500)));
      s.vx = 0;
      s.vy = -v;
      s.y = before - v * dt;
      s.angle = s.aim = -Math.PI / 2;
      s.thrustX = 0;
      s.thrustY = since < -1.6 ? -0.15 : -1;
    };
    hammer.stall = 0.1;
    if (t < 0.05) this.pads = { falcon: p.y, hammer: hammer.y };
    const { pads } = this;
    go(p, 0, pads.falcon);
    go(hammer, RUNWAY.late, pads.hammer);
    pads.falcon = p.y;
    pads.hammer = hammer.y;
    p.x = -RUNWAY.side;
    hammer.x = RUNWAY.side + 20;
    if (t >= RUNWAY.hold && !this.told.has('off')) {
      this.told.add('off');
      this.onMoment('takeoff');
    }
    if (p.y > RUNWAY.edge - 1500) return;
    this.launched = null;
    hammer.stall = 0;
    stage.deck = { edge: RUNWAY.edge };
  }

  private pads = { falcon: 0, hammer: 0 };
  /** Nobody moves. */
  private still = false;

  /** Barrow can't be lost: she stalls, and starts again. */
  private wingman(): void {
    const { hammer: h, stage, world: { player: p } } = this;
    if (!this.weapons) h.jam = 0.2;
    if (h.hull <= h.maxHull * STALL.at + 0.01 && h.stall <= 0) {
      h.stall = STALL.seconds;
      h.shield = STALL.seconds + 1;
      h.hull = h.maxHull * (STALL.at + 0.02);
      this.onMoment('stall');
      this.once('stall', 'panicky', "She's fine! She's just... thinking!");
      this.told.add('stalled');
    } else if (h.stall <= 0 && this.told.delete('stalled')) {
      h.hull = h.maxHull * STALL.back;
      this.onMoment('restart');
    }
    if (this.still) for (const s of [p, h]) s.vx = s.vy = 0;
    // Too far behind to be of any use: she catches up out of sight.
    const d = Math.hypot(h.x - p.x, h.y - p.y);
    if (this.launched === null && d > 1500) {
      h.x = p.x + ((h.x - p.x) / d) * 1500;
      h.y = p.y + ((h.y - p.y) / d) * 1500;
    }
    stage.fumes.set('hammer', { x: h.x - Math.cos(h.angle) * 40, y: h.y - Math.sin(h.angle) * 40, power: h.stall > 0 && this.launched === null ? 1 : 0.32 });
    const cover = stage.fumes.get('cover');
    if (cover) [cover.x, cover.y] = [(h.x + p.x) / 2, (h.y + p.y) / 2];
  }

  /** The lamp hangs on the front of whoever wears it. */
  private wearLamp(): void {
    const { jewel, stage: { lamp } } = this;
    if (!jewel?.alive || !lamp) return;
    lamp.x = jewel.x + Math.cos(jewel.angle) * jewel.def.radius * 0.9;
    lamp.y = jewel.y + Math.sin(jewel.angle) * jewel.def.radius * 0.9;
  }

  private tail(x: number, y: number): Tow {
    const tow = new Tow(this.world, x, y);
    tow.onHook = () => this.onMoment('hook');
    tow.onTaut = () => this.onMoment('taut');
    tow.onHit = () => this.onMoment('smash');
    return tow;
  }

  /** One of them shows what the tail can do. */
  private fallIn(dt: number): void {
    const { demo, stage: { tow } } = this;
    if (!demo?.alive || !tow) return;
    const a = Math.atan2(tow.y - demo.y, tow.x - demo.x);
    Object.assign(demo, { x: demo.x + Math.cos(a) * DEMO_SPEED * dt, y: demo.y + Math.sin(a) * DEMO_SPEED * dt, vx: Math.cos(a) * DEMO_SPEED * 0.5, vy: Math.sin(a) * DEMO_SPEED * 0.5, angle: a, attackTimer: 2 });
  }

  /** Pods keep drifting in between, and it never dies of anything but a full stomach. */
  private feast(dt: number): void {
    const { big, field, lastPod, stage: { tow }, world: { player: p } } = this;
    if (!big?.alive) return;
    // Bullets don't even light it up.
    big.flash = 0;
    big.hull = Math.max(big.hull, big.maxHull * (1 - (0.84 * Math.min(FEAST.pods, this.eaten)) / FEAST.pods));
    const fumes = this.stage.fumes.get('big');
    if (fumes) [fumes.x, fumes.y] = [big.x + Math.cos(big.angle) * 60, big.y + Math.sin(big.angle) * 60];
    if (lastPod) {
      const { pod } = lastPod;
      const [dx, dy] = [big.x - pod.x, big.y - pod.y];
      const d = Math.max(1, Math.hypot(dx, dy));
      pod.fuse = null;
      if (lastPod.flying) {
        pod.x += (dx / d) * Math.min(d, FEAST.throwSpeed * dt);
        pod.y += (dy / d) * Math.min(d, FEAST.throwSpeed * dt);
      } else {
        Object.assign(pod, this.podPlace(big), { vx: 0, vy: 0 });
        if (tow && Math.hypot(tow.x - pod.x, tow.y - pod.y) < 120) this.throwPod();
      }
      return;
    }
    if (!this.fighting) return;
    this.mark = this.nearestPod();
    this.rage(big, dt);
    if ((this.podTimer -= dt) > 0) return;
    this.podTimer = FEAST.every;
    if (this.pods().length >= FEAST.around) return;
    // To the side of the player, never between the two: how one gets into its mouth is up to the player.
    const { rng } = this.world;
    const a = Math.atan2(big.y - p.y, big.x - p.x) + (rng.next() < 0.5 ? 1 : -1) * (1.3 + rng.next() * 1.3);
    const r = FEAST.off[0] + rng.next() * (FEAST.off[1] - FEAST.off[0]);
    field.add('fuel', { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
  }

  private pods(): Device[] {
    return this.field.devices.filter((d) => d.kind === 'fuel');
  }

  private nearestPod(): Device | null {
    const p = this.world.player;
    const off = (d: Device): number => Math.hypot(d.x - p.x, d.y - p.y);
    return this.pods().reduce<Device | null>((best, d) => (best && off(best) <= off(d) ? best : d), null);
  }

  /** Between two bites it spits what it doesn't like at the player, more often the fuller it gets. */
  private rage(big: Alien, dt: number): void {
    const { field, world: { player: p, rng } } = this;
    for (const s of this.scrap) {
      if (s.rock && Math.hypot(s.rock.x - p.x, s.rock.y - p.y) < s.rock.radius + p.def.radius + 6 && p.status === 'active') {
        damageShip(this.world, p, this.monitor.ease > 0 ? TEMPER.hurt * 0.6 : TEMPER.hurt);
        s.left = 0;
      }
      if ((s.left -= dt) <= 0) s.rock = null;
    }
    this.scrap = this.scrap.filter((s) => s.rock);
    if ((this.temper -= dt) > 0 || big.actionState === 'windup') return;
    this.temper = TEMPER.every - this.eaten * 0.5;
    const at = Math.atan2(p.y - big.y, p.x - big.x);
    this.onMoment('hurl');
    for (let i = 0; i < TEMPER.pieces; i++) {
      const a = at + ((i + 0.5) / TEMPER.pieces - 0.5) * TEMPER.spread * 2 + (rng.next() - 0.5) * 0.12;
      const v = TEMPER.speed * (0.85 + rng.next() * 0.3);
      const from = big.def.radius + 30;
      const rock = field.addRock({ x: big.x + Math.cos(a) * from, y: big.y + Math.sin(a) * from, vx: Math.cos(a) * v, vy: Math.sin(a) * v, radius: 17 + rng.next() * 12, look: 'yard', spin: (rng.next() - 0.5) * 6 });
      this.scrap.push({ rock, left: 3 });
    }
  }

  /** What it has thrown, for as long as that hurts. */
  private scrap: { rock: Rock | null; left: number }[] = [];
  private podTimer = 0;

  /** Within reach of the tail, on the way to the jaws. */
  private podPlace(big: Alien): { x: number; y: number } {
    const p = this.world.player;
    const a = Math.atan2(big.y - p.y, big.x - p.x);
    return { x: p.x + Math.cos(a) * 235, y: p.y + Math.sin(a) * 235 };
  }

  /** Knocked by the tail, which comes round in time if the player didn't swing it. */
  private throwPod(): void {
    const { lastPod, stage: { tow } } = this;
    if (!lastPod || lastPod.flying) return;
    lastPod.flying = true;
    this.onMoment('smash');
    if (tow && Math.hypot(tow.x - lastPod.pod.x, tow.y - lastPod.pod.y) > 120) [tow.x, tow.y] = [lastPod.pod.x, lastPod.pod.y];
  }

  /** Off into the dark, not quite in a straight line. */
  private wobbleAway(big: Alien): void {
    const p = this.world.player;
    const way = Math.atan2(big.y - p.y, big.x - p.x);
    let last = this.clock;
    let turn = big.angle;
    this.held = [{ alien: big, at: () => {
      const dt = this.clock - last;
      last = this.clock;
      turn += Math.atan2(Math.sin(way - turn), Math.cos(way - turn)) * Math.min(1, dt * 0.9);
      const wobble = Math.sin(this.clock * 2.6) * 0.35;
      return { x: big.x + Math.cos(turn + wobble) * 260 * dt, y: big.y + Math.sin(turn + wobble) * 260 * dt, angle: turn + wobble };
    } }];
  }

  /** Clears away what has been left behind, and keeps the tail within reach. */
  private stageHands(): void {
    const { stage, world: { player: p } } = this;
    if (stage.deck && this.launched === null && p.y < stage.deck.edge - 2600) stage.deck = null;
    const { tow } = stage;
    if (!tow || tow.hooked) return;
    const d = Math.hypot(tow.x - p.x, tow.y - p.y);
    if (d > GONE) [tow.x, tow.y] = [p.x + ((tow.x - p.x) / d) * GONE, p.y + ((tow.y - p.y) / d) * GONE];
  }
}
