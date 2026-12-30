/**
 * Mission 3 of ACT I after the flight: the recorder goes to the Commander, what
 * is left of Sable's ship comes back to her pad, and her lamp says good night.
 *
 * The lines and pauses are written down in docs/story/SCRIPT.md: change both.
 */
import { RoomScript } from './Room';
import { wait, type Script } from './script';

/** The lights of the hangar at night, and how dark it is for the second blink. */
const NIGHT = 0.42;
const LATE = 0.12;
/** One blink, and what lies between the two, seconds. */
const BLINK = 0.75;
const BETWEEN = 2.3;

export class VioletHome extends RoomScript {
  protected *script(): Script {
    this.lamp = 0;
    yield wait(1.2);
    yield* this.scene('recorder', this.recorder());
    yield* this.fadeOut(1.8, 1.6);
    yield* this.scene('pad', this.herPad());
    yield* this.lastPictures();
    this.done = true;
  }

  private *recorder(): Script {
    yield* this.fadeIn('deckRecorder', 1.8);
    yield this.pilot('calm', 'The lane is open, Commander.');
    yield this.voss('calm', 'Good.');
    this.onSound('recorder');
    yield wait(1);
    yield this.pilot('grief', "The recorder is Sable's, Commander. She was one of us.");
    yield wait(1.6);
    yield this.voss('grief', 'She was. And she will be remembered.');
    yield wait(1.4);
    yield this.voss('stern', 'The recorder is back. That is what matters today. Well done.');
    yield wait(0.8);
    yield this.voss('stern', 'And these machines. Do we know where they came from?');
    yield wait(2);
    yield this.pilot('calm', '...No, Commander.');
    yield wait(1.5);
    yield this.voss('stern', 'Very well. Dismissed.');
    yield wait(0.4);
  }

  /** Both of them stand in the dark hangar. Then the lights come up on her. */
  private *herPad(): Script {
    yield this.barrow('calm', 'Are you sure about this?');
    yield wait(0.7);
    this.score = 'hangar';
    this.lights = 1;
    yield* this.fadeIn('sablePad', 3.2);
    yield wait(1.8);
    yield this.pilot('calm', 'Yes...');
    yield wait(1.4);
  }

  /** The drawings of the little ones, and the lamp. It blinks twice. */
  private *lastPictures(): Script {
    this.score = 'hangar';
    yield* this.fadeOut(3, 0.9);
    this.lights = 0.8;
    yield* this.fadeIn('galleryDrawing', 2.8);
    yield wait(3.6);
    yield* this.fadeOut(2.8, 0.9);
    this.lights = NIGHT;
    yield* this.fadeIn('sablePad', 3.6);
    yield wait(3.4);
    this.score = null;
    yield* this.dimTo(NIGHT * 0.62, 1.6);
    yield* this.blink();
    yield* this.dimTo(LATE, BETWEEN);
    yield* this.blink();
    yield wait(0.5);
    yield* this.fadeOut(2.6, 1.2);
  }

  private *dimTo(level: number, seconds: number): Script {
    const [from, start] = [this.lights, this.clock];
    yield () => {
      const k = Math.min(1, (this.clock - start) / seconds);
      this.lights = from + (level - from) * k;
      return k >= 1;
    };
  }

  private *blink(): Script {
    this.onSound('blink');
    const from = this.clock;
    yield () => {
      const k = Math.min(1, (this.clock - from) / BLINK);
      this.lamp = Math.min(1, Math.sin(Math.PI * k) * 1.7);
      return k >= 1;
    };
    this.lamp = 0;
  }
}
