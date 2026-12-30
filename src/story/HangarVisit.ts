/**
 * What happens in the hangar around mission 2: the visit before the flight, and
 * the bill after it. Each is a script that says where the pilot stands, what
 * can be looked at and who speaks; HangarStoryScene shows it. Engine-free.
 *
 * The lines and pauses are written down in docs/story/SCRIPT.md: change both.
 */
import { ACT_TITLE_SECONDS } from './acts';
import { BLINKS_SECONDS, blinking, threeBlinks } from './blinks';
import type { CastId, Mood } from './cast';
import { Dialogue } from './Dialogue';
import { ScriptRunner, until, wait, type Script, type Wait } from './script';

/** Where the pilot stands: in the middle of the hangar, or up close to something. */
export type Place = 'hall' | 'pads' | 'window' | 'cup' | 'working' | 'drill' | 'standing' | 'upright' | 'bill' | 'wing';
/** What glows, and can be walked up to. */
export type Spot = 'pads' | 'window' | 'cup' | 'ship';
export type HangarSound = 'visor' | 'cough' | 'blink' | 'paper' | 'thud';

/** What glows, one after the other: the ship is last, so nobody can walk past a scene. */
const TOUR: readonly Spot[] = ['pads', 'window', 'cup', 'ship'];
/** Seconds to walk up to something, and back. */
const WALK = 0.9;

/** Seconds before the scene may come up behind the melting name. */
const TITLE_SECONDS = ACT_TITLE_SECONDS + 0.7;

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
  /** Hammering, welding and drilling: 0 none .. 1 right here. */
  work = 0;
  /** Barrow is done with the Falcon. */
  fixed = false;
  /** Seen through Barrow's ship monitor instead of the pilot's visor. */
  monitor = false;
  /** The picture breaks up. */
  glitch = false;
  /** Cuts from one picture to the next, without walking or fading. */
  hard = false;
  /** The name of the chapter stands in the dark. */
  title = false;
  score: 'hangar' | 'banter' | 'bill' | null = null;
  done = false;
  onSound: (s: HangarSound) => void = () => undefined;

  protected chosen: Spot | null = null;
  protected pressed = false;
  protected clock = 0;
  private blinkFrom: number | null = null;
  private blinked = 0;
  private readonly runner = new ScriptRunner(this.script());

  constructor(protected readonly name: string) {}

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

  protected say(who: CastId, mood: Mood, text: string): Wait {
    return until(this.dialogue.say({ speaker: { who, mood }, text, layout: 'field' }));
  }

  protected pilot(text: string, mood: Mood = 'calm'): Wait {
    return this.say('pilot', mood, text);
  }

  protected barrow(text: string, mood: Mood = 'calm'): Wait {
    return this.say('barrow', mood, text);
  }

  /** Her lamps, by themselves: once, twice, three times. `short`: until the third one is alight. */
  protected *stillHere(short = false): Script {
    this.lamps = 0;
    this.blinkFrom = this.clock;
    this.blinked = 0;
    if (short) {
      yield until(() => this.blinked === 3);
      yield wait(0.22);
    } else yield wait(BLINKS_SECONDS + 0.5);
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
    this.work = 0.45;
    this.title = true;
    yield wait(TITLE_SECONDS);
    this.title = false;
    yield wait(0.8);
    this.onSound('visor');
    this.score = 'hangar';
    this.place = 'hall';
    yield wait(2.2);
    for (const spot of TOUR) {
      this.chosen = null;
      this.spots = [spot];
      yield until(() => this.chosen !== null);
      this.spots = [];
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
      yield wait(1.5);
      yield this.pilot('Had they made it back with me, these pads would have been occupied today.', 'grief');
      yield this.pilot('Someone still sweeps them... |1|good to see that they still get their due homages.', 'grief');
    } else if (spot === 'window') yield this.pilot('The usual view again. |2|Or maybe I am expecting to see a familiar sign?');
    else {
      yield this.pilot('Sad to know how Lark did not even get to finish his last cup of coffee.', 'grief');
      yield wait(1);
      yield this.pilot('I should probably not touch this...', 'grief');
    }
    yield wait(0.7);
    this.place = 'hall';
    yield wait(WALK);
  }

  private *meetBarrow(): Script {
    this.place = 'working';
    this.work = 1;
    // Someone to laugh with.
    this.score = 'banter';
    yield wait(WALK + 0.8);
    yield this.pilot('... |0.5|WHAT THE-', 'shocked');
    yield this.barrow("Don't touch that. |0.5|Or that. |0.5|Definitely not that.");
    yield this.pilot("What are you even doing? |0.5|...That's my ship... SIR.");
    yield this.barrow("That WAS your ship. Right now it's a very expensive puzzle. Which is now...");
    this.work = 0;
    this.place = 'drill';
    yield wait(WALK);
    yield this.barrow('FIXED...');
    this.onSound('thud');
    yield wait(1);
    yield this.barrow('... "Almost" fixed, I mean.');
    yield this.pilot('I am sorry, who even are you- |1|Wait- I know you. You were there at the training camp.');
    yield this.pilot('I remember your name... Arr- Arrow? Bone Marrow?');
    this.place = 'standing';
    yield wait(WALK + 0.3);
    yield this.barrow(`It's Barrow... Onyx Barrow. Nice to meet you too, ${this.name}.`, 'disappointed');
    // The hanging head belongs to that one line only.
    this.place = 'upright';
    yield wait(WALK);
    yield this.pilot('Barrow... a part-time joker and you also fix ships, I see.');
    yield this.pilot('Speaking of which, did Voss not assign you a ship yet?');
    yield this.barrow('Oh yeah, I fly the Hammer. Well... I flew the Hammer. Half of her... is in your wing now.');
    yield this.barrow("I've fixed ships since before you could fly one. The flying part is new.");
    yield this.pilot('You took your own ship apart to fix mine?', 'alert');
    yield this.pilot('He reminds me so much of Lark...', 'thinking');
    yield this.barrow("Relax, I'm writing it all down.");
    this.onSound('paper');
    this.place = 'bill';
    yield wait(WALK + 0.8);
    yield this.pilot('What the heck is that?', 'shocked');
    yield this.barrow('The co-ordinates of all the places I installed detonators. I keep forgetting them.');
    yield this.pilot('HUH?', 'shocked');
    yield this.barrow("Relax, it's just your bill for the fix.");
    yield this.pilot('THE BILL?', 'shocked');
    yield this.barrow('What, you thought I would just rip off stuff outta my own ship cuz you fly like a beginner?');
    this.place = 'working';
    this.work = 0.7;
    yield wait(WALK);
    yield this.pilot('HEY! You cannot talk to me like that. Last time I checked, I am still your senior up there.', 'offended');
    yield this.pilot('And also... |0.2|IS THAT SOUP!!!', 'shocked');
    yield wait(1);
    yield this.barrow('Huh, oh yeah the soup is free. Eat. You need it more, at least for someone who flies like that.', 'scoffing');
    yield this.pilot("Okay, that's it... I am reporting you to Voss. What's your Base ID...", 'offended');
    yield this.barrow('Dude, chill, will you... alright, here is the deal.');
    yield this.barrow('Fly this Falcon around the testing yard and bring her back without a scratch.');
    yield this.barrow('Do that, and the fixes are on the house.');
    yield this.pilot('Oh, you are on, Bone Marrow.');
    yield wait(0.4);
    this.place = null;
    this.work = 0;
    yield wait(2.6);
    this.fixed = true;
    this.place = 'hall';
    yield wait(1.6);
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
    // And that ends the joking.
    this.score = 'hangar';
    yield* this.stillHere();
    yield wait(0.6);
    yield this.barrow('Huh? That is weird, I did not wire it to blink like that...', 'confused');
    yield this.pilot('No... Lark did. Every ship in our squad had it.');
    yield this.pilot("Each ship had its own colour. Lark's was gold.", 'grief');
    yield this.barrow('What does it mean?');
    yield wait(1);
    yield this.pilot('"Still here." A sort of a distress signal... originally.', 'grief');
    yield this.pilot('Lark wired it so that we could never tell when it would blink. It was an internal joke we had.', 'grief');
    yield wait(1);
    yield this.barrow("...Then I'm not fixing it.", 'grief');
    yield wait(0.6);
    this.done = true;
  }
}

/** After it. */
export class HangarBill extends HangarScript {
  /** `rows`: lines on the bill. */
  constructor(name: string, private readonly rows: number) {
    super(name);
  }

  protected *script(): Script {
    yield wait(1.2);
    this.score = 'bill';
    this.place = 'wing';
    yield wait(1.6);
    this.onSound('paper');
    this.sheet = true;
    yield wait(billSeconds(this.rows) + 5);
    this.sheet = false;
    yield wait(1.4);
    this.score = null;
    this.place = null;
    yield* this.lastPicture();
  }

  /** Everyone is gone. What Barrow's monitor sees, and nobody looks at. */
  private *lastPicture(): Script {
    // The fade, and two seconds of black.
    yield wait(1.5 + 2);
    this.hard = true;
    this.glitch = true;
    this.monitor = true;
    this.lights = 0.3;
    this.place = 'window';
    yield wait(0.45);
    this.glitch = false;
    yield wait(2.8);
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
    this.glitch = true;
    yield wait(0.3);
    this.place = null;
    yield wait(0.25);
    this.glitch = false;
    this.monitor = false;
    yield wait(0.35);
    this.place = 'hall';
    yield wait(1.5);
    // Dark on the third.
    yield* this.stillHere(true);
    this.place = null;
    yield wait(2.4);
    this.done = true;
  }
}

/** How long the bill takes to write itself, by its number of rows. */
export const BILL_ROW_SECONDS = 0.42;
/** After the rows: the total, the line through it, and what is written by hand. */
export const BILL_END = { total: 0.5, strike: 1.5, paid: 2.1 } as const;
export const billSeconds = (rows: number): number => rows * BILL_ROW_SECONDS + BILL_END.paid;
