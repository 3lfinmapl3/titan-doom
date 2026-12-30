/**
 * Mission 3 of ACT I before the flight: the Commander's deck, the people behind
 * the glass, and the Hammer. The deck can be explored in any order; in the
 * gallery one thing leads to the next.
 *
 * The lines and pauses are written down in docs/story/SCRIPT.md: change both.
 */
import { ACT_TITLE_SECONDS } from './acts';
import type { Standing } from './poses';
import { RoomScript, WALK, type Thing } from './Room';
import { wait, type Script } from './script';

const VOSS: Thing = { id: 'voss', name: 'COMMANDER VOSS', x: 0.5, y: 0.55, size: 0.055 };
const BARROW: Thing = { id: 'barrow', name: 'BARROW', x: 0.865, y: 0.6, size: 0.05 };
const DECK: readonly Thing[] = [
  { id: 'wall', name: 'THE WALL OF NAMES', x: 0.09, y: 0.42, size: 0.06 },
  { id: 'ship', name: 'COVERED SHIP', x: 0.23, y: 0.62, size: 0.075 },
  { id: 'table', name: 'STAR TABLE', x: 0.68, y: 0.64, size: 0.065 },
];
const GALLERY: readonly Thing[] = [
  { id: 'windows', name: 'THE BASE', x: 0.15, y: 0.45, size: 0.08 },
  { id: 'gate', name: 'THE WATCH', x: 0.5, y: 0.55, size: 0.08 },
  { id: 'door', name: 'THE PADS', x: 0.84, y: 0.62, size: 0.07 },
];
/** The Commander in front of the window, with room for the map on his left; Barrow beside the Hammer, and one step nearer for the kick. */
const COMMANDER: Standing = { pose: 'voss_at_ease', x: 0.655, y: 1.02, height: 0.6 };
const MECHANIC: Standing = { pose: 'barrow_crossed', x: 0.19, y: 0.875, height: 0.42 };
const KICK_X = 0.262;
const QUESTIONS = ['"What was my mission again?"', '"About the team."', '"Chit-chat."'] as const;

export class StationVisit extends RoomScript {
  private briefed = false;

  protected *script(): Script {
    this.title = true;
    yield wait(ACT_TITLE_SECONDS + 0.7);
    this.title = false;
    yield wait(0.8);
    this.onSound('visor');
    this.work = 0.3;
    yield* this.walk('deckHub');
    yield wait(0.8);
    yield* this.deck();
    this.picture = null;
    this.work = 0;
    this.score = 'home';
    yield wait(2);
    yield* this.walk('galleryHub');
    yield* this.gallery();
    this.picture = null;
    this.score = 'banter';
    yield wait(1.8);
    yield* this.pads();
    this.done = true;
  }

  // ---------------------------------------------------------------- the Commander's deck

  private *deck(): Script {
    for (;;) {
      let at = '';
      yield* this.look([...DECK, { ...VOSS, main: !this.briefed }, { ...BARROW, main: this.briefed }], (id) => (at = id));
      if (at === 'barrow' && this.briefed) {
        yield* this.walk('deckBarrow');
        yield* this.scene('orders', this.orders());
        return;
      }
      if (at === 'voss') yield* this.commander();
      else {
        const [picture, scene] = ({
          table: ['deckTable', this.table()], ship: ['deckShip', this.ship()], wall: ['deckWall', this.wall()], barrow: ['deckBarrow', this.door()],
        } as const)[at as 'table' | 'ship' | 'wall' | 'barrow'];
        yield* this.walk(picture);
        yield* this.scene(at, scene);
        if (at === 'table') this.starLost = true;
        yield* this.linger();
      }
      yield* this.walk('deckHub');
    }
  }

  private *table(): Script {
    yield wait(0.8);
    yield this.pilot('thinking', 'Every light is a world that still answers.');
    yield wait(1);
    if (!this.starLost) this.onSound('starOut');
    this.starLost = true;
    yield wait(0.8);
    yield this.pilot('grief', '...One less.');
  }

  private *ship(): Script {
    yield wait(0.8);
    yield this.pilot('thinking', "The Commander's own ship. I have never seen her fly.");
    yield wait(1);
    yield this.pilot('thinking', 'By the look of her, nobody has. Not for a long while.');
  }

  private *wall(): Script {
    yield wait(0.8);
    yield this.pilot('grief', 'Lark. Sable. Dace. Corin...');
    yield wait(1.5);
    yield this.pilot('grief', 'Lark would have asked for a bigger one.');
  }

  private *door(): Script {
    this.onSound('squeak');
    yield wait(1.2);
    if (this.seen.has('barrow')) {
      yield this.barrow('calm', "Go on, talk to him. He doesn't bite. I think.");
      return;
    }
    yield this.pilot('confused', 'What are you doing up here?');
    yield this.barrow('calm', "The Commander's door squeaks. Nobody else had the guts to tell him.");
    yield this.pilot('calm', 'And now?');
    yield this.barrow('sighing', 'Now I am the one fixing it.');
  }

  private *commander(): Script {
    if (this.briefed) {
      this.figure = COMMANDER;
      yield* this.walk('deckVoss');
      yield* this.talk(QUESTIONS, (i) => [() => this.missionAgain(), () => this.aboutTheTeam(), () => this.chitChat()][i]!());
      this.figure = null;
      return;
    }
    yield* this.scene('voss', this.briefing());
    this.briefed = true;
    this.map = false;
    this.figure = null;
    this.work = 0;
  }

  private *briefing(): Script {
    yield this.pilot('respectful', `Cadet ${this.name}, at your service, Commander.`);
    this.figure = COMMANDER;
    this.picture = 'deckVoss';
    yield wait(WALK + 0.8);
    this.pose('voss_order');
    yield this.voss('stern', 'At ease, Cadet.');
    this.pose('voss_at_ease');
    yield this.pilot('thinking', 'Man, has he always been this intimidating?');
    yield this.voss('stern', 'I am glad you made it safe to The Base, Cadet.');
    this.pose('voss_bowed');
    yield this.voss('grief', 'You always were a top strategist for our... ex-team.');
    this.pose('voss_at_ease');
    yield this.pilot('respectful', 'Thank you, Commander!');
    this.pose('voss_order');
    yield this.voss('stern', "Let's not waste any time and get into the briefing, Cadet. Barrow... you too.");
    yield wait(0.4);
    this.work = 0;
    yield* this.fadeOut(1.4, 0.9);
    // Barrow stands with them now, and the lights come up on the map.
    this.pose('voss_map');
    yield* this.fadeIn('deckVoss', 1.6);
    yield wait(0.5);
    this.onSound('map');
    this.map = true;
    yield wait(2.8);
    yield this.voss('stern', 'Our supply lane has gone quiet. Three haulers turned back. A fourth had to be towed.');
    yield this.barrow('calm', 'Raiders, Commander?');
    yield this.voss('stern', 'Machines. They strip whatever drifts. Lately, they also strip what does not.');
    this.pose('voss_at_ease');
    yield wait(1);
    yield this.barrow('defensive', 'Machines. Huh. What... kind of machines?');
    yield this.voss('stern', 'The welded kind.');
    yield this.barrow('calm', '...Huh.');
    yield this.voss('stern', 'Everything The Base eats, drinks and burns comes through that lane. I want it open.');
    this.pose('voss_map');
    yield this.voss('stern', 'There is a second matter. A ship of the raid team has drifted into that sector.');
    yield wait(1.5);
    yield this.pilot('alert', 'Whose ship?');
    this.pose('voss_at_ease');
    yield this.voss('calm', 'Unknown. Its flight recorder still transmits, but the signal is too damaged to tell.');
    yield this.voss('stern', 'In the wrong hands, that recorder can prove to be a threat to us.');
    this.pose('voss_order');
    yield this.voss('stern', 'Bring that recorder back before it is taken apart.');
    this.pose('voss_at_ease');
    yield this.pilot('respectful', 'Yes, Commander.');
    yield this.barrow('respectful', 'Yes, Commander.');
    yield wait(1);
    yield this.voss('stern', `Barrow will follow your heading, ${this.name}. Dismissed.`);
    // Nobody switches the map off.
    yield wait(0.5);
    yield* this.fadeOut(1.8, 0.7);
  }

  private *missionAgain(): Script {
    yield this.voss('stern', 'Open the supply lane. Whatever blocks it, remove it.');
    yield this.voss('stern', 'Then the flight recorder. In one piece.');
  }

  private *aboutTheTeam(): Script {
    this.pose('voss_bowed');
    yield this.voss('grief', 'Their fall was indeed a great loss for The Base. The civilians are still processing the news.');
    yield this.pilot('grief', 'I- I am sorry I could not save them.');
    this.pose('voss_at_ease');
    yield this.voss('stern', 'The blame was never yours to bear, Cadet.');
    yield this.voss('stern', 'We still need to protect The Base that they once fought for.');
  }

  private *chitChat(): Script {
    this.pose('voss_order');
    yield this.voss('stern', 'Now is no time for that!');
    this.pose('voss_at_ease');
  }

  private *orders(): Script {
    yield wait(0.5);
    yield this.barrow('confused', 'Did the Commander just put you in cha-');
    yield this.pilot('calm', 'He said "heading".');
    yield this.barrow('scoffing', 'Uh-huh.');
    yield this.barrow('calm', 'Meet me at the pads. I need a moment to get the Hammer ready. And no laughing.');
    yield wait(0.3);
  }

  // ---------------------------------------------------------------- the people behind the glass

  private *gallery(): Script {
    for (;;) {
      let at = '';
      // One after the other: what has been seen, and what comes next. Only that one is lit.
      const next = GALLERY.findIndex((t) => !this.seen.has(t.id));
      const last = this.again ? GALLERY.length - 1 : next;
      yield* this.look(GALLERY.slice(0, last + 1).map((t, i) => ({ ...t, main: i === last })), (id) => (at = id));
      if (at === 'door') {
        yield* this.walk('galleryLittle');
        yield* this.scene('door', this.littleOnes());
        return;
      }
      yield* this.walk(at === 'gate' ? 'galleryGate' : 'galleryGlass');
      yield* this.scene(at, at === 'gate' ? this.guards() : this.windows());
      yield* this.linger();
      yield* this.walk('galleryHub');
    }
  }

  private *windows(): Script {
    yield wait(0.8);
    yield this.pilot('thinking', 'About four thousand of us in here. More, every time a hauler brings in somebody new.');
    yield this.pilot('thinking', 'Everyone behind those windows had a world once. Then a mothership found it.');
    yield wait(2);
    yield this.pilot('thinking', 'Nobody knows who built this place. The first ones found it empty, with the lights on.');
    yield this.pilot('thinking', 'They called it The Base. |1|Not very creative. But it is the only one we have.');
  }

  private *guards(): Script {
    yield wait(0.6);
    yield this.say('watch', 'stern', 'Falcon. Good to see you back on your feet.');
    yield this.pilot('calm', 'Good to see the gate still standing.');
    yield this.say('watch', 'calm', 'It stands. Six patrol ships, two shifts and a lot of bad coffee.');
    yield this.say('watch', 'laughing', 'We hold the door, Falcon. You lot just make sure that nothing big ever reaches it.');
  }

  private *littleOnes(): Script {
    yield wait(0.8);
    yield this.say('little', 'calm', 'Is that one yours? The one with the blue lights?');
    yield this.pilot('calm', "That's her. The Falcon.");
    yield this.say('little', 'calm', 'She came home all broken. Did it hurt?');
    yield wait(1.3);
    yield this.pilot('calm', '...A little. She is better now.');
    yield this.say('little', 'alert', 'Well... where are the other heroes?');
    yield wait(2);
    yield this.pilot('grief', 'Out there. Watching over us, kiddo.');
    yield wait(1.4);
  }

  // ---------------------------------------------------------------- the Hammer

  private *pads(): Script {
    this.figure = MECHANIC;
    yield* this.walk('hammer');
    yield* this.scene('hammer', this.proud());
    yield* this.waitForStart();
    this.onSound('start');
    this.engines.falcon = 1;
    yield wait(0.9);
    // She coughs, bangs, goes dark, and starts after a kick.
    this.onSound('cough');
    for (const [level, rest] of [[0.5, 0.35], [0.05, 0.6], [0.8, 0.4], [0, 1.1]] as const) {
      this.engines.hammer = level;
      yield wait(rest);
    }
    this.fire = 1;
    yield* this.scene('shy', this.shy());
    this.figure = { ...MECHANIC, pose: 'barrow_kick', x: KICK_X };
    yield wait(0.16);
    this.onSound('kick');
    yield wait(0.35);
    this.engines.hammer = 1;
    this.fire = 0;
    this.onSound('start');
    yield wait(0.7);
    this.figure = { ...MECHANIC, pose: 'barrow_laughing' };
    yield wait(0.5);
    yield this.barrow('laughing', 'See? Shy.');
    yield wait(1.2);
  }

  private *shy(): Script {
    this.pose('barrow_shrug');
    yield this.barrow('defensive', "She's just shy.");
    yield this.pilot('confused', "She's on fire.");
    this.pose('barrow_relaxed');
    yield this.barrow('calm', "A little. That's how you know she's awake.");
    yield wait(0.4);
  }

  private *proud(): Script {
    yield wait(1.5);
    yield this.barrow('offended', 'I said no laughing.');
    yield this.pilot('calm', "I didn't say anything.");
    this.pose('barrow_pointing');
    yield this.barrow('offended', 'Your visor did.');
    this.pose('barrow_relaxed');
    yield this.pilot('confused', 'Is she... finished?');
    this.pose('barrow_shrug');
    yield this.barrow('calm', '"Finished" is such a strong word.');
    this.pose('barrow_relaxed');
    this.onSound('box');
    yield wait(0.7);
    yield this.pilot('calm', 'And what is that box?');
    yield this.barrow('calm', 'Translator. It turns most alien transmissions into words that we can read.');
    yield this.barrow('calm', 'Works the other way round as well. We talk, they get it in their own gibberish.');
    yield this.pilot('alert', 'You built that?');
    this.pose('barrow_laughing');
    yield this.barrow('scoffing', 'Me? I hit things until they work. No, this is from one of ours. A real wizard with software.');
    this.pose('barrow_confused');
    yield this.barrow('calm', "Never been tested, though. So if I insult somebody's mother, blame the box.");
  }
}
