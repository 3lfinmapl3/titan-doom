/**
 * The Commander in battle. Two lesson sets:
 *
 * - Training range (first launch): fly, shoot, heavy shot, comms range, clear
 *   the last group. Waves are held until the Commander releases them.
 * - Squad lesson (first level flown with a wingman in the lineup): call a
 *   wingman in, send it back, and a word on maydays and comms range.
 *
 * Each lesson waits for something the player actually does (distance flown,
 * kills, a heavy shot, a call-in...). The panel never blocks the controls.
 */
import type Phaser from 'phaser';
import type { World } from '../sim/World';
import { CommanderPanel } from './CommanderPanel';

interface Lesson {
  text: string;
  /** Runs when the lesson starts. */
  start?: (w: World) => void;
  /** Lesson is done when this returns true. */
  done: (w: World, t: LessonTracker) => boolean;
}

/** What the player has done since the lesson started. */
interface LessonTracker {
  seconds: number;
  flown: number;
  kills: number;
  heavies: number;
  calls: number;
  docked: number;
}

const TRAINING: Lesson[] = [
  {
    text: 'Training range. Left thumb on the stick, pilot: fly. Feel how the ship carries its speed into the turns.',
    done: (_w, t) => t.flown > 900,
  },
  {
    text: 'Contacts inbound. Hold FIRE. The guns find the nearest target on their own; your job is where you put the ship.',
    start: (w) => (w.trainingHold = false),
    done: (_w, t) => t.kills >= 3,
  },
  {
    text: 'Keep FIRE held past the first shots. When the ring around the button fills, release: heavy shot.',
    done: (_w, t) => t.heavies >= 1,
  },
  {
    text: 'Out past the field there is a faint boundary: comms range. Cross it and you have ten seconds to come back before we lose your signal, and the ship with it.',
    done: (_w, t) => t.seconds > 9,
  },
  {
    text: 'Last group. Clear them and bring that Falcon home.',
    start: (w) => (w.trainingHold = false),
    done: (w) => w.level.phase !== 'combat',
  },
];

const SQUAD: Lesson[] = [
  {
    text: 'You have a wingman on deck now. Kills charge the COMMAND meter around CMD. When it passes the marker, tap CMD and call your wingman in.',
    done: (_w, t) => t.calls >= 1,
  },
  {
    text: 'Wingmen fight on their own and draw fire off you. When the pressure is off, send them home to repair: SEND BACK.',
    done: (_w, t) => t.docked >= 1,
  },
  {
    text: 'Docked ships repair slowly. If your hull drops low, your squad may answer a mayday on its own. And stay inside comms range: anything left out there is lost.',
    done: (_w, t) => t.seconds > 10,
  },
];

export class BattleTutor {
  private lessons: Lesson[];
  private index = -1;
  private panel: CommanderPanel | null = null;
  private track: LessonTracker = { seconds: 0, flown: 0, kills: 0, heavies: 0, calls: 0, docked: 0 };
  private lastX: number;
  private lastY: number;
  private readonly offs: (() => void)[];
  finished = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly world: World,
    kind: 'training' | 'squad',
    private readonly onFinish: () => void,
    /** Player turned the tutorial off. */
    private readonly onSkip: () => void,
  ) {
    this.lessons = kind === 'training' ? TRAINING : SQUAD;
    this.lastX = world.player.x;
    this.lastY = world.player.y;
    this.offs = [
      world.bus.on('alienKilled', (e) => e.byPlayer && this.track.kills++),
      world.bus.on('heavyFired', (e) => e.shipId === world.player.id && this.track.heavies++),
      world.bus.on('shipCalled', (e) => !e.emergency && this.track.calls++),
      world.bus.on('shipDocked', () => this.track.docked++),
    ];
    scene.time.delayedCall(1200, () => this.next());
  }

  update(dt: number): void {
    if (this.finished || this.index < 0) return;
    const p = this.world.player;
    this.track.seconds += dt;
    this.track.flown += Math.hypot(p.x - this.lastX, p.y - this.lastY);
    this.lastX = p.x;
    this.lastY = p.y;
    const lesson = this.lessons[this.index];
    if (lesson && lesson.done(this.world, this.track)) this.next();
  }

  private skip(): void {
    this.finished = true;
    this.world.tutorGuided = false;
    this.world.trainingHold = false;
    this.panel?.destroy();
    this.panel = null;
    this.onSkip();
  }

  destroy(): void {
    this.offs.forEach((off) => off());
    this.panel?.destroy();
  }

  private next(): void {
    this.index++;
    this.track = { seconds: 0, flown: 0, kills: 0, heavies: 0, calls: 0, docked: 0 };
    const lesson = this.lessons[this.index];
    if (!lesson) {
      this.finished = true;
      this.panel?.destroy();
      this.panel = null;
      this.onFinish();
      return;
    }
    lesson.start?.(this.world);
    const { width, height } = this.scene.scale;
    if (!this.panel) {
      // Upper left, under the hull readout: clear of the ship (screen centre), the comms console and the controls.
      const w = Math.min(1000, width * 0.45);
      this.panel = new CommanderPanel(this.scene, lesson.text, {
        x: 40 + w / 2, y: height * 0.33, width: w, portrait: 200, depth: 45, onSkip: () => this.skip(),
      });
    } else {
      this.panel.say(lesson.text);
    }
  }
}
