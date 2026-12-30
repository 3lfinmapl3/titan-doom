/**
 * The station on foot, in large paintings seen through the pilot's visor: the
 * Commander's deck, the gallery and the pads before mission 3
 * (story/StationVisit.ts), and what happens there after it (story/VioletHome.ts).
 */
import Phaser from 'phaser';
import { Ambience } from '../audio/Ambience';
import { music } from '../audio/Music';
import * as sfx from '../audio/sounds';
import { COLORS } from '../config/display';
import { callsign } from '../platform/pilot';
import { TEX } from '../render/textures';
import type { World } from '../sim/World';
import { chapterTitle } from '../story/missions';
import type { RoomPicture, RoomScript, RoomSound } from '../story/Room';
import { StationVisit } from '../story/StationVisit';
import { VioletHome } from '../story/VioletHome';
import { ActTitle } from '../ui/ActTitle';
import { showDebrief } from '../ui/debrief';
import { Figure } from '../ui/Figure';
import { Gaze } from '../ui/Gaze';
import { HelmetView } from '../ui/HelmetView';
import { MetalButton } from '../ui/MetalButton';
import { RoomLife } from '../ui/RoomLife';
import { goTo, text, type MenuData } from '../ui/screen';
import { StoryComm } from '../ui/StoryComm';
import { VisorSearch, type ToScreen } from '../ui/VisorSearch';

export type StationData = MenuData & { after?: { world: World; paid: { exp: number } | null } };

/** Mission 3 in story/missions.ts. */
const INDEX = 2;
const DEPTH = { picture: 10, figure: 11.2, life: 12, search: 20, helmet: 40, comm: 60, over: 100 } as const;
const PICTURES: Readonly<Record<RoomPicture, string>> = {
  deckHub: TEX.deck('hub'), deckVoss: TEX.deck('voss'), deckBarrow: TEX.deck('barrow'), deckTable: TEX.deck('table'), deckShip: TEX.deck('ship'),
  deckWall: TEX.deck('wall'), deckRecorder: TEX.deck('recorder'), galleryHub: TEX.gallery('hub'), galleryGlass: TEX.gallery('glass'),
  galleryGate: TEX.gallery('gate'), galleryLittle: TEX.gallery('little'), galleryDrawing: TEX.gallery('glass'), hammer: TEX.hammerPads, sablePad: TEX.sablePad,
};
/** A picture is this much bigger than the screen, and moves this far as the player looks around (share of the screen). */
const COVER = 1.14;
const LOOK = 0.055;
const WALK_MS = 700;
/** Where somebody stands in poses. */
const FIGURES: ReadonlySet<RoomPicture> = new Set(['deckVoss', 'hammer']);

export class StationScene extends Phaser.Scene {
  private data_!: StationData;
  private script!: RoomScript;
  private gaze!: Gaze;
  private life!: RoomLife;
  private figure!: Figure;
  private search!: VisorSearch;
  private helmet!: HelmetView;
  private comm!: StoryComm;
  private ambience!: Ambience;
  private picture: RoomPicture | null = null;
  /** What can still be seen while it fades to black. */
  private seen: RoomPicture | null = null;
  /** The painting on the screen, and the one it replaces. */
  private now!: Phaser.GameObjects.Image;
  private before!: Phaser.GameObjects.Image;
  private step = { k: 1 };
  private title: ActTitle | null = null;
  private back!: Phaser.GameObjects.Text;
  private skip!: Phaser.GameObjects.Text;
  private readonly choices: MetalButton[] = [];
  private button: MetalButton | null = null;
  private workIn = 0;
  private woken = false;
  private over = false;

  constructor() {
    super('deckStory');
  }

  create(data: StationData): void {
    this.data_ = data;
    const { width, height } = this.scale;
    const { after, profile } = data;
    Object.assign(this, { picture: null, seen: null, title: null, button: null, workIn: 1, woken: false, over: false, step: { k: 1 } });
    this.choices.length = 0;
    this.input.enabled = true;
    this.cameras.main.setBackgroundColor('#000000');
    music.play(null);
    this.ambience = new Ambience();
    this.gaze = new Gaze(this);
    const name = callsign(profile.pilot);
    // Before the last scenes are shown the mission already counts as flown: `paid` tells the first time.
    this.script = after ? new VioletHome(name, after.paid === null) : new StationVisit(name, profile.story.completed > INDEX);
    this.script.onSound = (s) => this.play(s);

    const image = (): Phaser.GameObjects.Image => this.add.image(width / 2, height / 2, TEX.deck('hub')).setDepth(DEPTH.picture).setAlpha(0);
    this.before = image();
    this.now = image();
    this.life = new RoomLife(this, DEPTH.life);
    this.figure = new Figure(this, DEPTH.figure);
    this.search = new VisorSearch(this, DEPTH.search, (id) => this.script.tap(id));
    this.helmet = new HelmetView(this, DEPTH.helmet);
    this.comm = new StoryComm(this, this.script.dialogue, () => name, DEPTH.comm, true);
    this.comm.onShock = () => this.cameras.main.shake(320, 0.006);
    const corner = (label: string, onTap: () => void): Phaser.GameObjects.Text =>
      text(this, 0, 0, label, 28, COLORS.uiText).setPadding(28).setDepth(DEPTH.comm).setVisible(false).setInteractive({ useHandCursor: true }).on('pointerup', onTap);
    this.back = corner('«  BACK', () => {
      sfx.uiClick();
      this.script.back();
    }).setOrigin(0, 0.5);
    this.skip = corner('SKIP  »', () => this.script.skip()).setOrigin(1, 0.5);
    if (!after && profile.story.completed > INDEX) {
      const all = corner('TO THE LAUNCH  »»', () => this.leave()).setOrigin(1, 0.5).setVisible(true).setFontSize(22).setPosition(width - 50, 60);
      all.setColor(COLORS.uiDim);
    }
    this.layout();

    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.layout, this);
      this.ambience.destroy();
    });
  }

  override update(time: number, deltaMs: number): void {
    const dt = Math.min(0.1, deltaMs / 1000);
    const { script, gaze } = this;
    gaze.update(dt);
    if (!this.over) script.update(dt);
    if (script.title && !this.title) this.title = new ActTitle(this, chapterTitle(INDEX), DEPTH.comm - 1, () => undefined);
    if (script.picture !== this.picture) this.walk(script.picture);
    this.place();
    const at: ToScreen = (x, y) => ({ x: this.now.x + (x - 0.5) * this.now.displayWidth, y: this.now.y + (y - 0.5) * this.now.displayHeight, unit: this.now.displayWidth });
    const level = Math.round(255 * script.lights);
    const tint = Phaser.Display.Color.GetColor(level, level, level);
    this.now.setTint(tint);
    this.life.update(dt, script, this.seen, this.now.alpha, at, gaze);
    const line = script.dialogue.current;
    const theirs = line !== null && script.figure !== null && script.figure.pose.startsWith(line.speaker.who);
    this.figure.update(dt, FIGURES.has(this.seen!) ? script.figure : null, this.now.alpha, tint, theirs, at);
    this.search.update(dt, script.things, script.seen, at, gaze);
    this.helmet.update(gaze.x, gaze.y);
    this.comm.update(dt);
    this.ambience.update(script.score === null, false);
    if (this.over) return;
    music.play(script.score);
    this.back.setVisible(script.canGoBack).setAlpha(0.75 + 0.25 * Math.sin(time / 260));
    this.skip.setVisible(script.canSkip);
    this.showChoices();
    this.showButton();
    if (script.work > 0 && (this.workIn -= dt) <= 0) {
      sfx.tapMetal(script.work * 0.6);
      this.workIn = 1 + Math.random() * 2.4;
    }
    if (!script.done) return;
    if (this.data_.after) this.debrief(this.data_.after);
    else this.leave();
  }

  handleBack(): 'exit' | 'handled' {
    if (this.over) return 'handled';
    if (this.script.canGoBack) {
      this.script.back();
      return 'handled';
    }
    this.over = true;
    goTo(this, 'menu', { store: this.data_.store, profile: this.data_.profile });
    return 'handled';
  }

  private layout(): void {
    const { width, height } = this.scale;
    this.comm.layout(width, height);
    // Clear of the helmet's rim.
    this.back.setPosition(110, height - 190);
    this.skip.setPosition(width - 110, height - 190);
  }

  private walk(to: RoomPicture | null): void {
    const from = this.picture;
    this.picture = to;
    if (to === null) {
      this.helmet.fade(1, this.script.fade * 1000);
      return;
    }
    this.seen = to;
    if (from === null) {
      if (this.woken || this.data_.after) this.helmet.fade(0, this.script.fade * 1000);
      else this.helmet.wake();
      this.woken = true;
    }
    [this.before, this.now] = [this.now, this.before];
    const { width, height } = this.scale;
    this.tweens.killTweensOf([this.now, this.before, this.step]);
    this.now.setTexture(PICTURES[to]).setAlpha(from === null ? 1 : 0).setDepth(DEPTH.picture + 1);
    this.before.setDepth(DEPTH.picture);
    this.now.setData('scale', Math.max((width * COVER) / this.now.width, (height * COVER) / this.now.height));
    // One step nearer; after a slow fade the pilot already stands there.
    this.step.k = from === null && this.woken && this.script.fade > 1.4 ? 0.985 : 0.88;
    this.tweens.add({ targets: this.step, k: 1, duration: WALK_MS * 1.5, ease: 'Cubic.easeOut' });
    if (from !== null) this.tweens.add({ targets: this.now, alpha: 1, duration: WALK_MS, ease: 'Sine.easeInOut', onComplete: () => this.before.setAlpha(0) });
    else this.before.setAlpha(0);
  }

  private place(): void {
    const { width, height } = this.scale;
    const { x, y } = this.gaze;
    for (const img of [this.now, this.before]) {
      const scale = (img.getData('scale') as number | undefined) ?? 1;
      img.setScale(scale * (img === this.now ? this.step.k : 1)).setPosition(width / 2 - x * width * LOOK, height / 2 - y * height * LOOK);
    }
    // Never a black edge while the step is still coming up.
    if (this.now.displayWidth < width || this.now.displayHeight < height) this.now.setScale(Math.max(width / this.now.width, height / this.now.height) * 1.001).setPosition(width / 2, height / 2);
  }

  private showChoices(): void {
    const { choices } = this.script;
    if (choices.length === this.choices.length) return;
    this.choices.splice(0).forEach((b) => b.destroy());
    const { width, height } = this.scale;
    choices.forEach((label, i) => this.choices.push(new MetalButton(this, width * 0.27, height * 0.38 + i * 124, label, () => this.script.choose(i), { width: 700, height: 100, fontSize: 25, accent: 0x38e8ff }).setDepth(DEPTH.comm)));
  }

  private showButton(): void {
    if (!this.script.button || this.button) return;
    const { width, height } = this.scale;
    this.button = new MetalButton(this, width / 2, height - 150, 'START ENGINES', () => {
      this.script.press();
      this.button?.destroy();
    }, { width: 620, height: 140, fontSize: 52, accent: 0xffc21a }).setDepth(DEPTH.comm);
  }

  private play(s: RoomSound): void {
    ({
      visor: sfx.visorOn, squeak: sfx.doorSqueak, map: sfx.beamsUp, starOut: sfx.blink, box: sfx.boxBeep,
      start: sfx.engineCatches, cough: sfx.engineFails, recorder: sfx.buckle, blink: sfx.blink,
      kick: () => {
        sfx.boot();
        this.cameras.main.shake(300, 0.008);
      },
    } satisfies Record<RoomSound, () => void>)[s]();
  }

  /** Out to the ships, and off. */
  private leave(): void {
    if (this.over) return;
    this.over = true;
    this.script.dialogue.cut();
    this.input.enabled = false;
    music.play(null);
    this.helmet.fade(1, 700);
    this.comm.setVisible(false);
    const { store, profile } = this.data_;
    this.time.delayedCall(900, () => this.scene.start('mission', { store, profile, index: INDEX }));
  }

  private debrief({ world, paid }: NonNullable<StationData['after']>): void {
    this.over = true;
    const { store, profile } = this.data_;
    showDebrief(this, DEPTH.over, { world, profile, index: INDEX, paid, onDone: () => this.scene.start('menu', { store, profile }) });
  }
}
