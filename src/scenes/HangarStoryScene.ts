/**
 * The hangar as a place in the story, seen through the pilot's own visor: look
 * around by tilting the phone, tap what glows to walk up to it. Shows the visit
 * before mission 2 and the bill after it (story/HangarVisit.ts), and the
 * take-off from the cockpit in between. The very last picture is what Barrow's
 * ship monitor sees, when everyone is gone.
 */
import Phaser from 'phaser';
import { Ambience } from '../audio/Ambience';
import { music } from '../audio/Music';
import * as sfx from '../audio/sounds';
import { COLORS } from '../config/display';
import { callsign } from '../platform/pilot';
import { loadShipModel } from '../render/ship3d/ShipModel';
import { TEX } from '../render/textures';
import type { World } from '../sim/World';
import type { Bill } from '../story/Bill';
import { chapterTitle } from '../story/missions';
import { HangarBill, HangarVisit, type HangarScript, type HangarSound, type Place, type Spot } from '../story/HangarVisit';
import { ActTitle } from '../ui/ActTitle';
import { BillSheet, billRows } from '../ui/BillSheet';
import { showDebrief } from '../ui/debrief';
import { HangarBackdrop } from '../ui/HangarBackdrop';
import { HangarLife } from '../ui/HangarLife';
import { flyOut, HangarShip } from '../ui/HangarShip';
import { HelmetView } from '../ui/HelmetView';
import { MetalButton } from '../ui/MetalButton';
import { goTo, text, type MenuData } from '../ui/screen';
import { ScreenGlitch } from '../ui/ScreenGlitch';
import { ShipMonitor } from '../ui/ShipMonitor';
import { StoryComm } from '../ui/StoryComm';

/** What comes with the bill. */
export interface AfterFlight {
  world: World;
  bill: Bill;
  paid: { exp: number } | null;
}
export type HangarStoryData = MenuData & { after?: AfterFlight };

/** Mission 2 in story/missions.ts. */
const INDEX = 1;
const SHIP_ROOM = 820;
const DEPTH = { close: 10, spots: 20, helmet: 40, comm: 60, over: 100 } as const;

const PICTURES: Readonly<Record<Exclude<Place, 'hall'>, string>> = {
  pads: TEX.hangarPads, window: TEX.hangarWindow, cup: TEX.hangarCup, working: TEX.barrowWorking, drill: TEX.barrowDrill, standing: TEX.barrowStanding, upright: TEX.barrowUpright,
  bill: TEX.barrowBill, wing: TEX.barrowWing,
};
/** A picture is this much bigger than the screen, and moves this far as the player looks around (share of the screen). */
const COVER = 1.12;
const LOOK = 0.05;
const WALK_MS = 700;
/** Pictures taken from the same spot: the view hardly steps between them. */
const AT_THE_SHIP: readonly (Place | null)[] = ['working', 'drill', 'standing', 'upright', 'bill'];
/** The light outside, as a share of the window's picture. */
const STAR = { x: 0.64, y: 0.42 } as const;
/** Where things are in the hangar, as shares of the screen. */
const SPOTS: Readonly<Record<Spot, { x: number; y: number }>> = {
  pads: { x: 0.21, y: 0.8 }, window: { x: 0.5, y: 0.27 }, cup: { x: 0.86, y: 0.7 }, ship: { x: 0.525, y: 0.85 },
};
/** The take-off from the cockpit, in seconds: she climbs under the pilot, lets go, and the light takes the picture. */
const COCKPIT = { catch: 0.4, release: 2.3, light: 3.25 } as const;
const RUSH = 7;
const STREAKS = 26;

export class HangarStoryScene extends Phaser.Scene {
  private data_!: HangarStoryData;
  private script!: HangarScript;
  private backdrop!: HangarBackdrop;
  /** As she stands there now, and as she was before Barrow was done with her. */
  private ship!: HangarShip;
  private battered: HangarShip | null = null;
  private life!: HangarLife;
  private monitor!: ShipMonitor;
  private helmet!: HelmetView;
  private comm!: StoryComm;
  private breakUp!: ScreenGlitch;
  private title: ActTitle | null = null;
  private ambience!: Ambience;
  private dim!: Phaser.GameObjects.Rectangle;
  private star!: Phaser.GameObjects.Image;
  /** Shows only the visor and what is on it, so the hangar can rush past behind. */
  private glass!: Phaser.Cameras.Scene2D.Camera;
  private readonly closeUps = new Map<Place, { img: Phaser.GameObjects.Image; scale: number }>();
  private readonly spots = new Map<Spot, Phaser.GameObjects.Container>();
  private place: Place | null = null;
  private button: MetalButton | null = null;
  private sheet: BillSheet | null = null;
  private skip: Phaser.GameObjects.Text | null = null;
  private workIn = 0;
  private woken = false;
  private idle = 0;
  /** Seconds since the take-off began, or null. */
  private leaving: number | null = null;
  private streaks: Phaser.GameObjects.Image[] = [];
  private hush: () => void = () => undefined;
  private over = false;

  constructor() {
    super('hangarStory');
  }

  preload(): void {
    loadShipModel(this, 'falcon', 0);
    loadShipModel(this, 'falcon', 'damaged');
  }

  create(data: HangarStoryData): void {
    this.data_ = data;
    const { width, height } = this.scale;
    const { after, profile } = data;
    this.input.enabled = true;
    this.closeUps.clear();
    this.spots.clear();
    Object.assign(this, { place: null, title: null, button: null, sheet: null, skip: null, leaving: null, over: false, woken: false, battered: null, workIn: 0.5, idle: after ? 0 : 0.02, streaks: [] });
    this.cameras.main.setBackgroundColor('#000000');
    music.play(null);
    this.ambience = new Ambience();

    this.script = after ? new HangarBill(callsign(profile.pilot), billRows(after.bill)) : new HangarVisit(callsign(profile.pilot));
    this.script.onSound = (s) => this.play(s);

    this.backdrop = new HangarBackdrop(this);
    this.ship = new HangarShip(this, this.backdrop.runway, SHIP_ROOM, 'falcon', 0);
    if (!after) {
      this.battered = new HangarShip(this, this.backdrop.runway, SHIP_ROOM, 'falcon', 'damaged');
      this.ship.show(false);
    }
    this.dim = this.add.rectangle(0, 0, width, height, 0x01020a).setOrigin(0).setAlpha(0).setDepth(DEPTH.close - 1);
    // Her lamps shine on when the hangar's lights go down.
    this.ship.lampsAt(DEPTH.close - 0.5);
    this.battered?.lampsAt(DEPTH.close - 0.5);
    for (const [place, key] of Object.entries(PICTURES)) {
      const img = this.add.image(width / 2, height / 2, key).setDepth(DEPTH.close).setAlpha(0);
      this.closeUps.set(place as Place, { img, scale: Math.max((width * COVER) / img.width, (height * COVER) / img.height) });
    }
    this.star = this.add.image(0, 0, TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc040).setDepth(DEPTH.close + 1).setAlpha(0);
    this.life = new HangarLife(this, DEPTH.close + 1);
    for (const spot of Object.keys(SPOTS) as Spot[]) this.spots.set(spot, this.addSpot(spot));

    const world = [...this.children.list];
    this.monitor = new ShipMonitor(this, DEPTH.helmet - 1);
    this.helmet = new HelmetView(this, DEPTH.helmet);
    this.comm = new StoryComm(this, this.script.dialogue, () => callsign(profile.pilot), DEPTH.comm, true);
    this.comm.onShock = () => this.cameras.main.shake(320, 0.006);
    this.comm.layout(width, height);
    this.breakUp = new ScreenGlitch(this, DEPTH.over - 1);
    if (profile.story.completed > INDEX && !after) {
      this.skip = text(this, width - 70, height - 60, 'SKIP  »', 26, COLORS.uiDim).setOrigin(1, 0.5).setPadding(24).setDepth(DEPTH.comm).setInteractive({ useHandCursor: true });
      this.skip.on('pointerup', () => this.takeOff());
    }
    const visor = this.children.list.filter((o) => !world.includes(o));
    this.glass = this.cameras.add(0, 0, width, height);
    this.glass.ignore(world);
    this.cameras.main.ignore(visor);

    const onResize = (size: Phaser.Structs.Size): void => {
      this.glass.setSize(size.width, size.height);
      this.comm.layout(size.width, size.height);
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      this.ambience.destroy();
      this.hush();
    });
  }

  override update(time: number, deltaMs: number): void {
    const dt = Math.min(0.1, deltaMs / 1000);
    const { script, backdrop, monitor } = this;
    if (script.fixed && this.battered) {
      this.battered.show(false);
      this.battered = null;
      this.ship.show(true);
    }
    const ship = this.battered ?? this.ship;
    if (this.leaving === null && !this.over) script.update(dt);
    this.showTitle();
    this.breakUp.update(dt, script.glitch);
    monitor.update(dt, script.monitor && script.place !== null);
    backdrop.pan = script.monitor ? monitor.pan : null;
    backdrop.update(time, dt);
    const { view } = backdrop;
    this.idle += (Math.max(script.engines * 0.45, this.data_.after ? 0 : 0.02) - this.idle) * Math.min(1, dt * 9);
    ship.idle = this.idle;
    ship.blink = script.lamps;
    ship.update(time, Math.min(0.05, dt), view);
    this.helmet.update(view.x, view.y);
    this.moveCloseUps(view.x, view.y);
    const shown = script.place && script.place !== 'hall' ? this.closeUps.get(script.place)!.img : null;
    this.life.update(dt, script.place, this.leaving === null ? shown : null, script.work > 0);
    this.comm.update(dt);
    this.ambience.update(script.score === null, false);
    if (this.leaving !== null) {
      this.fly(dt);
      return;
    }
    if (this.over) return;
    music.play(script.score);
    if (script.place !== this.place) this.walk(script.place);
    this.showSpots(time / 1000);
    this.showButton();
    this.showSheet();
    this.workOn(script, dt);
    if (script.done) {
      if (this.data_.after) this.debrief(this.data_.after);
      else this.takeOff();
    }
  }

  handleBack(): 'exit' | 'handled' {
    if (this.over || this.leaving !== null) return 'handled';
    this.over = true;
    this.cameras.remove(this.glass);
    goTo(this, 'menu', { store: this.data_.store, profile: this.data_.profile });
    return 'handled';
  }

  /** Hammer, drill and torch, in no order. Up close it is mostly the drill. */
  private workOn(script: HangarScript, dt: number): void {
    if (script.work === 0 || (this.workIn -= dt) > 0) return;
    const near = script.place === 'working';
    const pick = Math.random();
    if (pick < (near ? 0.45 : 0.25)) {
      sfx.drill(script.work);
      this.workIn = 1.1 + Math.random() * (near ? 0.7 : 1.6);
    } else if (pick < 0.65) {
      sfx.weld(script.work);
      this.workIn = 0.9 + Math.random();
    } else {
      sfx.tapMetal(script.work);
      this.workIn = Math.random() < 0.65 ? 0.22 + Math.random() * 0.2 : 1 + Math.random() * 1.4;
    }
  }

  private showTitle(): void {
    if (!this.script.title || this.title) return;
    const before = [...this.children.list];
    this.title = new ActTitle(this, chapterTitle(INDEX), DEPTH.comm - 1, () => undefined);
    this.cameras.main.ignore(this.children.list.filter((o) => !before.includes(o)));
  }

  // ---------------------------------------------------------------- looking around

  /** Up to something, back into the hall, or into the dark. */
  private walk(to: Place | null): void {
    const from = this.place;
    this.place = to;
    if (to === null) {
      this.helmet.fade(1, this.script.hard ? 1 : 1500, !this.script.hard);
      return;
    }
    if (from === null) {
      // Nobody wears it in the last picture.
      if (this.data_.after || this.woken) this.helmet.fade(0, this.script.hard ? (to === 'hall' ? 420 : 1) : 1600, !this.script.hard);
      else this.helmet.wake();
      this.woken = true;
    }
    this.dim.setAlpha(1 - this.script.lights);
    for (const [place, { img }] of this.closeUps) {
      const on = place === to;
      if (!on && img.alpha === 0) continue;
      this.tweens.killTweensOf(img);
      const step = { k: !on ? 1 : AT_THE_SHIP.includes(from) && AT_THE_SHIP.includes(to) ? 0.97 : 0.86 };
      img.setData('step', step);
      if (on) this.tweens.add({ targets: step, k: 1, duration: WALK_MS * 1.5, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: img, alpha: on ? 1 : 0, duration: from === null ? 0 : WALK_MS, ease: 'Sine.easeInOut' });
      const level = Math.round(255 * (0.35 + 0.65 * this.script.lights));
      img.setTint(Phaser.Display.Color.GetColor(level, level, level));
    }
  }

  private moveCloseUps(x: number, y: number): void {
    const { width, height } = this.scale;
    for (const { img, scale } of this.closeUps.values()) {
      if (img.alpha === 0) continue;
      const step = (img.getData('step') as { k: number } | undefined)?.k ?? 1;
      img.setScale(scale * step).setPosition(width / 2 - x * width * LOOK, height / 2 - y * height * LOOK);
    }
    const { img } = this.closeUps.get('window')!;
    const lit = this.script.star * img.alpha;
    this.star.setPosition(img.x + (STAR.x - 0.5) * img.displayWidth, img.y + (STAR.y - 0.5) * img.displayHeight).setAlpha(lit).setDisplaySize(64, 64);
  }

  private addSpot(spot: Spot): Phaser.GameObjects.Container {
    const { width, height } = this.scale;
    const at = SPOTS[spot];
    const glow = this.add.image(0, 0, TEX.glow).setTint(0xffc24a).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(250, 250).setAlpha(0.85);
    const dot = this.add.image(0, 0, TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(54, 54);
    const ring = this.add.image(0, 0, TEX.ring).setTint(0xffe0a0).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(92, 92);
    const root = this.add.container(at.x * width, at.y * height, [glow, ring, dot]).setDepth(DEPTH.spots).setVisible(false).setSize(230, 230).setInteractive({ useHandCursor: true });
    root.on('pointerup', () => {
      if (!this.script.spots.includes(spot)) return;
      sfx.uiClick();
      this.script.look(spot);
    });
    return root;
  }

  private showSpots(t: number): void {
    const { width, height } = this.scale;
    const { shiftX, shiftY } = this.backdrop.view;
    for (const [spot, root] of this.spots) {
      root.setVisible(this.script.spots.includes(spot));
      const at = SPOTS[spot];
      const beat = 0.5 + 0.5 * Math.sin(t * 3 + at.x * 9);
      root.setPosition(at.x * width + shiftX, at.y * height + shiftY).setAlpha(0.65 + 0.35 * beat).setScale(0.92 + 0.16 * beat);
    }
  }

  private showButton(): void {
    if (!this.script.button || this.button) return;
    const { width, height } = this.scale;
    this.button = new MetalButton(this, width / 2, height - 150, 'START ENGINES', () => {
      this.script.press();
      this.button?.destroy();
    }, { width: 620, height: 140, fontSize: 52, accent: 0xffc21a });
    this.button.setDepth(DEPTH.comm);
    this.cameras.main.ignore(this.button);
  }

  private showSheet(): void {
    const { after } = this.data_;
    if (!after) return;
    if (this.script.sheet && !this.sheet) {
      this.sheet = new BillSheet(this, after.bill, this.scale.width * 0.74, DEPTH.comm);
      this.cameras.main.ignore(this.sheet.root);
    } else if (!this.script.sheet && this.sheet) {
      this.sheet.leave();
      this.sheet = null;
    }
  }

  private play(s: HangarSound): void {
    ({ visor: sfx.visorOn, cough: sfx.engineCough, blink: sfx.blink, paper: sfx.paper, thud: sfx.thud })[s]();
    if (s === 'thud') this.cameras.main.shake(260, 0.005);
  }

  // ---------------------------------------------------------------- out

  /** The pilot climbs in: a blink of dark, and the bay is ahead. */
  private takeOff(): void {
    if (this.leaving !== null) return;
    this.leaving = -0.55;
    this.skip?.destroy();
    this.button?.destroy();
    this.script.dialogue.cut();
    this.spots.forEach((s) => s.setVisible(false));
    this.helmet.fade(1, 420);
    this.time.delayedCall(460, () => {
      (this.battered ?? this.ship).show(false);
      this.closeUps.forEach(({ img }) => img.setAlpha(0));
      this.helmet.fade(0, 420);
    });
  }

  private fly(dt: number): void {
    const before = this.leaving!;
    const t = (this.leaving = before + dt);
    const cam = this.cameras.main;
    const { width, height } = this.scale;
    const passed = (at: number): boolean => before < at && t >= at;
    if (passed(0)) {
      this.hush = sfx.engineWake(COCKPIT.catch, COCKPIT.release);
      cam.shake((COCKPIT.release - COCKPIT.catch) * 1000, 0.0035);
    }
    if (passed(COCKPIT.release)) {
      this.hush();
      sfx.liftOff();
      cam.shake(1200, 0.012, true);
      this.glass.shake(1200, 0.006);
      for (let i = 0; i < STREAKS; i++) {
        const img = this.add.image(0, 0, TEX.streak).setBlendMode(Phaser.BlendModes.ADD).setTint(i % 3 ? 0xb890ff : 0xffffff).setOrigin(0, 0.5).setDepth(DEPTH.helmet - 1).setData('from', Math.random());
        img.setRotation((i / STREAKS) * Math.PI * 2 + Math.random() * 0.2);
        cam.ignore(img);
        this.streaks.push(img);
      }
    }
    if (t < COCKPIT.release) return;
    // Slow to let go, then everything at once.
    const k = Math.min(1, (t - COCKPIT.release) / (COCKPIT.light + 0.35 - COCKPIT.release));
    const rush = Math.pow(k, 2.6);
    cam.setZoom(1 + rush * RUSH);
    cam.setScroll((this.backdrop.runway - width / 2) * Math.min(1, rush * 2.2), (0.36 - 0.5) * height * Math.min(1, rush * 2.2));
    for (const s of this.streaks) {
      const r = ((s.getData('from') as number) + rush * 2.4) % 1;
      s.setPosition(width / 2 + Math.cos(s.rotation) * (120 + r * width * 0.6), height * 0.45 + Math.sin(s.rotation) * (120 + r * width * 0.6))
        .setDisplaySize(40 + r * 520 * k, 3 + 9 * r).setAlpha(Math.min(1, k * 2) * r * 0.8);
    }
    if (passed(COCKPIT.light)) {
      const { store, profile } = this.data_;
      flyOut(this, () => this.scene.start('cutscene', { store, profile, index: INDEX }), this.glass);
    }
  }

  private debrief({ world, paid }: AfterFlight): void {
    this.over = true;
    const { store, profile } = this.data_;
    const before = [...this.children.list];
    showDebrief(this, DEPTH.over, { world, profile, index: INDEX, paid, onDone: () => this.scene.start('menu', { store, profile }) });
    this.cameras.main.ignore(this.children.list.filter((o) => !before.includes(o)));
  }
}
