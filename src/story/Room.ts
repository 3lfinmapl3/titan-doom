/**
 * A place on the station that the pilot walks through: a large picture, things
 * in it that can be walked up to in any order, and what is said there. A script
 * extends this and says what happens; StationScene shows it. Engine-free.
 */
import type { CastId, Mood } from './cast';
import { Dialogue } from './Dialogue';
import type { Standing } from './poses';
import { ScriptRunner, until, wait, type Script, type Wait } from './script';

export type RoomPicture = 'deckHub' | 'deckVoss' | 'deckBarrow' | 'deckTable' | 'deckShip' | 'deckWall' | 'deckRecorder'
  | 'galleryHub' | 'galleryGlass' | 'galleryGate' | 'galleryLittle' | 'galleryDrawing' | 'hammer' | 'sablePad';
export type RoomSound = 'visor' | 'squeak' | 'map' | 'starOut' | 'box' | 'start' | 'cough' | 'kick' | 'recorder' | 'blink';
export type RoomScore = 'hangar' | 'home' | 'banter';

/** Something the visor picks out. Places are shares of the picture. */
export interface Thing {
  id: string;
  name: string;
  x: number;
  y: number;
  /** Half the width of its brackets, as a share of the picture's width. */
  size: number;
  /** It moves the story on: its brackets are brighter. */
  main?: boolean;
}

/** Seconds to walk up to something, and back. */
export const WALK = 0.9;

export abstract class RoomScript {
  readonly dialogue = new Dialogue();
  /** null: black. */
  picture: RoomPicture | null = null;
  /** Seconds the next fade to or from black takes. */
  fade = 1.4;
  /** Who stands in the picture, and how. */
  figure: Standing | null = null;
  things: readonly Thing[] = [];
  /** What has been visited keeps a small tick. */
  readonly seen = new Set<string>();
  /** BACK is on the screen. */
  canGoBack = false;
  /** SKIP is on the screen: this scene has been seen before. */
  canSkip = false;
  /** Things the pilot could say. */
  choices: readonly string[] = [];
  /** START ENGINES is on the screen. */
  button = false;
  title = false;
  score: RoomScore | null = null;
  /** Barrow's screwdriver: 0 none .. 1 right here. */
  work = 0;
  /** The hologram map between Voss and the pilot is running. */
  map = false;
  /** A world on the star table that no longer answers. */
  starLost = false;
  /** The Falcon's engines and the Hammer's, 0..1. */
  engines = { falcon: 0, hammer: 0 };
  /** The Hammer is on fire. A little. */
  fire = 0;
  /** The violet lamp, 0..1. */
  lamp = 1;
  /** The room's lights: 0 out .. 1 as always. */
  lights = 1;
  done = false;
  onSound: (s: RoomSound) => void = () => undefined;

  protected clock = 0;
  private tapped: string | null = null;
  private left = false;
  private skipped = false;
  private picked: number | null = null;
  private pressed = false;
  private readonly runner: ScriptRunner;

  /** `again`: the mission has been flown before, so everything can be skipped. */
  constructor(protected readonly name: string, protected readonly again = false) {
    this.runner = new ScriptRunner(this.script());
  }

  protected abstract script(): Script;

  update(dt: number): void {
    this.clock += dt;
    this.dialogue.update(dt);
    this.runner.update(dt);
  }

  // ---------------------------------------------------------------- the player

  tap(id: string): void {
    if (this.things.some((t) => t.id === id)) this.tapped = id;
  }

  back(): void {
    if (this.canGoBack) this.left = true;
  }

  skip(): void {
    if (this.canSkip) this.skipped = true;
  }

  choose(index: number): void {
    if (this.choices[index]) this.picked = index;
  }

  press(): void {
    if (this.button) this.pressed = true;
  }

  // ---------------------------------------------------------------- telling it

  protected say(who: CastId, mood: Mood, text: string): Wait {
    return until(this.dialogue.say({ speaker: { who, mood }, text, layout: 'field' }));
  }

  protected pilot(mood: Mood, text: string): Wait {
    return this.say('pilot', mood, text);
  }

  protected barrow(mood: Mood, text: string): Wait {
    return this.say('barrow', mood, text);
  }

  protected voss(mood: Mood, text: string): Wait {
    return this.say('voss', mood, text);
  }

  protected *walk(to: RoomPicture): Script {
    this.fade = 1.4;
    this.picture = to;
    yield wait(WALK);
  }

  /** Somebody takes another pose where they stand. */
  protected pose(pose: Standing['pose']): void {
    if (this.figure) this.figure = { ...this.figure, pose };
  }

  /** To black, slowly. */
  protected *fadeOut(seconds: number, black = 0): Script {
    this.fade = seconds;
    this.picture = null;
    yield wait(seconds + black);
  }

  /** Out of the black, slowly. */
  protected *fadeIn(to: RoomPicture, seconds: number): Script {
    this.fade = seconds;
    this.picture = to;
    yield wait(seconds);
    this.fade = 1.4;
  }

  /** Shows what can be walked up to and waits. Returns through `visit`. */
  protected *look(things: readonly Thing[], visit: (id: string) => void): Script {
    this.tapped = null;
    this.things = things;
    yield until(() => this.tapped !== null);
    this.things = [];
    visit(this.tapped!);
  }

  /** Plays a scene. One that was seen before can be skipped; what it leaves behind is up to the caller. */
  protected *scene(id: string, scene: Script): Script {
    this.canSkip = this.again || this.seen.has(id);
    this.skipped = false;
    const runner = new ScriptRunner(scene);
    yield (dt) => {
      runner.update(dt);
      return runner.done || this.skipped;
    };
    if (this.skipped) this.dialogue.cut();
    this.canSkip = false;
    this.seen.add(id);
  }

  /** The player stays as long as they like. */
  protected *linger(): Script {
    this.left = false;
    this.canGoBack = true;
    yield until(() => this.left);
    this.canGoBack = false;
  }

  /** A list of things to say, until the player walks away. */
  protected *talk(choices: readonly string[], answer: (index: number) => Script): Script {
    this.left = false;
    for (;;) {
      this.picked = null;
      this.choices = choices;
      this.canGoBack = true;
      yield until(() => this.left || this.picked !== null);
      this.choices = [];
      this.canGoBack = false;
      if (this.left) return;
      yield* this.scene(`answer-${this.picked}`, answer(this.picked!));
    }
  }

  protected *waitForStart(): Script {
    this.pressed = false;
    this.button = true;
    yield until(() => this.pressed);
    this.button = false;
  }
}
