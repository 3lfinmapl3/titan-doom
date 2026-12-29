/**
 * What happens in the hangar around mission 2: the visit before the flight, and
 * the bill after it. Each is a script that says where the pilot stands, what
 * can be looked at and who speaks; HangarStoryScene shows it. Engine-free.
 *
 * The lines and pauses are written down in docs/story/SCRIPT.md: change both.
 */
import { BLINKS_SECONDS, blinking, threeBlinks } from './blinks';
import type { CastId, Mood } from './cast';
import { Dialogue, type CommLayout } from './Dialogue';
import { ScriptRunner, until, wait, type Script, type Wait } from './script';

/** Where the pilot stands: in the middle of the hangar, or up close to something. */
export type Place = 'hall' | 'pads' | 'window' | 'cup' | 'working' | 'bill' | 'voss' | 'beads' | 'wing';
/** What glows, and can be walked up to. */
export type Spot = 'pads' | 'window' | 'cup' | 'ship';
export type HangarSound = 'visor' | 'tap' | 'cough' | 'blink' | 'paper' | 'step' | 'salute' | 'beads';

const PAUSE = 1.5;
/** Seconds to walk up to something, and back. */
const WALK = 0.9;
/** The commander's stride, seconds between two steps. */
const STRIDE = 0.78;

export abstract class HangarScript {
  readonly dialogue = new Dialogue();
  /** null: black. */
  place: Place | null = null;
  /** The hangar's lights: 0 out .. 1 as always. */
  lights = 1;
  /** The Falcon's lamps, 0..1, while they do something of their own. */
  lamps: number | null = null;
  /** How far her engines have come up, 0..1. */
  engines = 0;
  /** A light far outside the window, 0..1. */
  star = 0;
  spots: readonly Spot[] = [];
  /** START ENGINES is on the screen. */
  button = false;
  /** Barrow's bill is on the screen. */
  sheet = false;
  /** Someone is at work somewhere. */
  busy = false;
  score: 'hangar' | 'bill' | null = null;
  done = false;
  /** `level`: how near it is, 0..1. */
  onSound: (s: HangarSound, level?: number) => void = () => undefined;

  protected chosen: Spot | null = null;
  protected pressed = false;
  protected clock = 0;
  private blinkFrom: number | null = null;
  private blinked = 0;
  private readonly runner = new ScriptRunner(this.script());

  protected abstract script(): Script;

  update(dt: number): void {
    this.clock += dt;
    this.dialogue.update(dt);
    this.runner.update(dt);
    if (this.blinkFrom !== null) this.follow(this.clock - this.blinkFrom);
  }

  /** The player tapped something that glows. */
  look(spot: Spot): void {
    if (this.spots.includes(spot)) this.chosen = spot;
  }

  press(): void {
    if (this.button) this.pressed = true;
  }

  protected say(who: CastId, mood: Mood, text: string, layout: CommLayout = 'field'): Wait {
    return until(this.dialogue.say({ speaker: { who, mood }, text, layout }));
  }

  protected pilot(text: string, mood: Mood = 'calm'): Wait {
    return this.say('pilot', mood, text);
  }

  protected barrow(text: string, mood: Mood = 'calm'): Wait {
    return this.say('barrow', mood, text);
  }

  protected voss(text: string, mood: Mood = 'stern'): Wait {
    return this.say('voss', mood, text, 'call');
  }

  /** Slow, heavy steps that come nearer or go away. */
  protected *steps(from: number, to: number, count: number): Script {
    for (let i = 0; i < count; i++) {
      this.onSound('step', from + ((to - from) * i) / (count - 1));
      yield wait(STRIDE);
    }
  }

  /** Her lamps, by themselves: once, twice, three times. */
  protected *stillHere(): Script {
    this.lamps = 0;
    this.blinkFrom = this.clock;
    this.blinked = 0;
    yield wait(BLINKS_SECONDS + 0.5);
    this.blinkFrom = null;
    this.lamps = null;
  }

  private follow(t: number): void {
    const lit = threeBlinks(t);
    if (lit > 0.3 && (this.lamps ?? 0) <= 0.3 && this.blinked < 3) {
      this.blinked++;
      this.onSound('blink');
    }
    this.lamps = lit;
  }
}

/** Before the flight. */
export class HangarVisit extends HangarScript {
  protected *script(): Script {
    this.busy = true;
    yield wait(2.4);
    this.onSound('visor');
    this.score = 'hangar';
    this.place = 'hall';
    yield wait(2.2);
    const left = new Set<Spot>(['pads', 'window', 'cup', 'ship']);
    while (left.has('ship')) {
      this.chosen = null;
      this.spots = [...left];
      yield until(() => this.chosen !== null);
      const spot = this.chosen as Spot | null;
      if (!spot) continue;
      this.spots = [];
      left.delete(spot);
      if (spot === 'ship') yield* this.meetBarrow();
      else yield* this.see(spot);
    }
    yield* this.start();
  }

  private *see(spot: 'pads' | 'window' | 'cup'): Script {
    this.place = spot;
    yield wait(WALK + 0.8);
    if (spot === 'pads') {
      yield this.pilot('...', 'grief');
      yield this.pilot('Someone still sweeps them.', 'grief');
    } else if (spot === 'window') yield this.pilot('I keep waiting for the landing. As if I never came down.');
    else yield this.pilot("Lark's cup. Nobody has the heart to move it.", 'grief');
    yield wait(0.7);
    this.place = 'hall';
    yield wait(WALK);
  }

  private *meetBarrow(): Script {
    this.place = 'working';
    yield wait(WALK + 0.8);
    yield this.barrow("Don't touch that. Or that. Definitely not that.");
    yield this.pilot("...That's my ship.");
    yield this.barrow("That WAS your ship. Right now it's a very expensive puzzle.");
    this.busy = false;
    this.onSound('paper');
    this.place = 'bill';
    yield wait(WALK + 0.6);
    yield this.barrow('Onyx Barrow. I fly the Hammer. Well... I flew the Hammer. Half of her is in your wing now.');
    yield this.pilot('You took your own ship apart for mine?', 'alert');
    yield this.barrow("Relax, I'm writing it all down.");
    yield wait(PAUSE);
    yield this.pilot('Is that... soup?');
    yield this.barrow("The soup is free. Eat. You look like you haven't.");
    yield wait(PAUSE);
    yield this.pilot('...Thanks, Barrow.', 'grief');
    yield wait(1);
    yield* this.commander();
    yield this.barrow('The Commander never comes down here. Must think a lot of you, kid.');
    yield wait(1.2);
    yield this.barrow("Hm. Come on. Let's see if she still remembers how to fly.");
    this.place = 'hall';
    yield wait(WALK);
  }

  /** Voss, in person. The only one in the station Barrow stands up for. */
  private *commander(): Script {
    const { dialogue } = this;
    this.score = null;
    yield* this.steps(0.15, 0.4, 3);
    this.barrow("Don't mention it. Really, don't. I have a reputation to ke-");
    let near = 0.45;
    while (!dialogue.spoken && !dialogue.idle) {
      this.onSound('step', Math.min(0.85, (near += 0.06)));
      yield until(() => dialogue.spoken || dialogue.idle, STRIDE);
    }
    dialogue.cut();
    this.busy = false;
    this.onSound('tap');
    this.place = 'voss';
    yield* this.steps(0.95, 1, 2);
    yield wait(1.6);
    yield this.barrow('Commander.', 'stern');
    this.onSound('salute');
    yield wait(0.4);
    yield this.pilot('Commander.', 'stern');
    yield wait(2.2);
    yield this.inPerson('At ease.');
    yield wait(1);
    yield this.inPerson('Cadet. You are grounded until that ship passes a test flight.');
    yield this.pilot('Yes, Commander.');
    yield this.inPerson('And Cadet... you still owe me a report. About the artifact.');
    yield this.pilot('I told you everything I know, Commander.');
    yield this.inPerson('...Very well.');
    yield wait(2);
    yield this.pilot('Are we going to ignore the obvious.... Commander...?', 'grief');
    yield wait(1);
    yield this.inPerson('....', 'grief');
    yield wait(PAUSE);
    yield this.pilot('Lark. Sable. Dace. Corin...', 'grief');
    yield wait(PAUSE);
    this.place = 'beads';
    yield wait(WALK);
    this.onSound('beads');
    yield wait(2);
    yield this.inPerson('They... served us well, Cadet. They will always be on the wall of fame... |and right here.', 'grief');
    yield wait(3.5);
    yield this.pilot('Lark would have hated being a bead.', 'grief');
    yield wait(1.2);
    yield this.inPerson('...Yes. Loudly.', 'grief');
    yield wait(2.5);
    this.place = 'voss';
    yield wait(WALK + 0.6);
    yield this.inPerson('Carry on. Both of you.');
    this.place = 'bill';
    yield* this.steps(0.9, 0.1, 6);
    yield wait(0.8);
    this.score = 'hangar';
  }

  /** Voss without a radio in between. */
  private inPerson(text: string, mood: Mood = 'stern'): Wait {
    return this.say('voss', mood, text);
  }

  private *start(): Script {
    this.button = true;
    yield until(() => this.pressed);
    this.button = false;
    // Coughs, coughs, catches, and rises.
    for (const [level, rest] of [[0.55, 0.32], [0.05, 0.75], [0.75, 0.35], [0.1, 0.9]] as const) {
      if (level > 0.5) this.onSound('cough');
      this.engines = level;
      yield wait(rest);
    }
    this.engines = 1;
    yield wait(1.6);
    yield* this.stillHere();
    yield wait(0.6);
    yield this.barrow("Huh. I didn't wire that.");
    yield this.pilot('No... Lark did. Every ship in our squad does it. Before every flight.');
    yield this.barrow('What does it mean?');
    yield wait(3);
    yield this.pilot('"Still here."', 'grief');
    yield wait(PAUSE);
    yield this.barrow("...Then I'm not fixing it. Off you go, kid.", 'grief');
    yield wait(0.4);
    this.done = true;
  }
}

/** After it. */
export class HangarBill extends HangarScript {
  /** `obeyed`: the player turned home when the commander called. `rows`: lines on the bill. */
  constructor(private readonly obeyed: boolean, private readonly rows: number) {
    super();
  }

  protected *script(): Script {
    yield wait(1.2);
    this.score = 'bill';
    this.place = 'wing';
    yield wait(1.6);
    this.onSound('paper');
    this.sheet = true;
    yield wait(billSeconds(this.rows) + 4);
    this.sheet = false;
    yield wait(0.8);
    yield this.barrow("You fly like someone who's angry at the sky.");
    yield this.pilot('Is that bad?');
    yield this.barrow('Not out there.');
    yield wait(1);
    yield this.voss(this.obeyed ? 'You came back when I called, Cadet.' : '...You disobeyed a direct order, Cadet.');
    yield this.voss('You are cleared to fly. Get some rest.');
    yield this.pilot('Commander. That signal...', 'alert');
    yield this.voss('There was no signal.');
    yield wait(PAUSE + 0.6);
    yield this.barrow('...I saw it too, kid.', 'grief');
    yield wait(1);
    this.score = null;
    this.place = null;
    yield* this.lastPicture();
  }

  /** Everyone is gone. */
  private *lastPicture(): Script {
    this.lights = 0.3;
    yield wait(2.2);
    this.place = 'hall';
    yield wait(5.5);
    this.place = 'cup';
    yield wait(4);
    this.place = 'window';
    yield wait(3);
    // Far away.
    const from = this.clock;
    let lit = false;
    yield (): boolean => {
      const t = this.clock - from;
      this.star = t < BLINKS_SECONDS ? blinking(t) : 0;
      if (this.star > 0.3 && !lit) this.onSound('blink');
      lit = this.star > 0.3;
      return t > BLINKS_SECONDS + 1.6;
    };
    this.place = 'hall';
    yield wait(2.4);
    yield* this.stillHere();
    yield wait(1.4);
    this.place = null;
    yield wait(2.6);
    this.done = true;
  }
}

/** How long the bill takes to write itself, by its number of rows. */
export const BILL_ROW_SECONDS = 0.42;
/** After the rows: the total, the line through it, and what is written by hand. */
export const BILL_END = { total: 0.5, strike: 1.5, paid: 2.1 } as const;
export const billSeconds = (rows: number): number => rows * BILL_ROW_SECONDS + BILL_END.paid;
