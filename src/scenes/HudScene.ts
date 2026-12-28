/**
 * HudScene: screen-space layer over the battle.
 *
 * Owns the touch controls (joystick, FIRE, COMMAND, SEND BACK, specials,
 * packed power-ups, zoom), the readouts (hull, revive icons, power-ups, level/wave),
 * the comm panel, edge pointers, the SIGNAL LOST countdown, the pause menu,
 * the pre-boss break (ui/RefitPanel), the ship-down panel, and what
 * happens behind the blast doors: rank ceremonies and the results console.
 *
 * Reads the world through the BattleSession and changes it only through the
 * World's command methods and session methods.
 */
import Phaser from 'phaser';
import { MODE_ORDER, MODES } from '../config/difficulty';
import { COLORS, FONT, HUD_DEPTH } from '../config/display';
import { POWERUPS } from '../config/powerups';
import { music } from '../audio/Music';
import { callsign } from '../platform/pilot';
import { samples } from '../audio/Samples';
import * as sfx from '../audio/sounds';
import { FireButton } from '../input/FireButton';
import { VirtualJoystick } from '../input/VirtualJoystick';
import { nextStep as adviceFor, urgent } from '../meta/advice';
import { readyToFly } from '../meta/fleet';
import { factsOf, orderState } from '../meta/orders';
import { LAUNCH_LIGHT } from '../ui/HangarShip';
import { CommandMenu } from '../ui/CommandMenu';
import { CommPanel } from '../ui/CommPanel';
import { drawHullBar, ReviveIcons, ZoomButton } from '../ui/BattleWidgets';
import { ConsoleDisplay } from '../ui/ConsoleDisplay';
import { Doors } from '../ui/Doors';
import { EdgePointers } from '../ui/EdgePointers';
import { fillResults, type ResultsButton, type ResultsOptions } from '../ui/LevelResults';
import { MetalButton } from '../ui/MetalButton';
import { MomentTitle } from '../ui/MomentTitle';
import { RankCeremony } from '../ui/RankCeremony';
import { RefitPanel } from '../ui/RefitPanel';
import { showAdvice } from '../ui/AdviceCard';
import { HURRY, SpecialButtons, urge } from '../ui/SpecialButtons';
import { ShipDownPanel } from '../ui/ShipDownPanel';
import { openDoors, Toast } from '../ui/screen';
import { BattleTutor } from '../tutorial/BattleTutor';
import { DONE, nextStep, TRAINING_STEP } from '../tutorial/steps';
import type { BattleSession } from './BattleSession';

type OverlayKind = 'pause' | 'decision' | 'results' | 'failed';
/** The blast doors cover everything else in the HUD. */
const DOOR_DEPTH = 200;

export class HudScene extends Phaser.Scene {
  private session!: BattleSession;
  private joystick!: VirtualJoystick;
  private fire!: FireButton;
  private command!: CommandMenu;
  private comm!: CommPanel;
  private pointers!: EdgePointers;
  private hull!: Phaser.GameObjects.Graphics;
  private shipLabel!: Phaser.GameObjects.Text;
  private orderLabel!: Phaser.GameObjects.Text;
  private orderDone = false;
  private buffLabel!: Phaser.GameObjects.Text;
  private levelLabel!: Phaser.GameObjects.Text;
  private signalText!: Phaser.GameObjects.Text;
  private pauseBtn!: Phaser.GameObjects.Text;
  private refit: RefitPanel | null = null;
  private overlay: Phaser.GameObjects.Container | null = null;
  private overlayKind: OverlayKind | null = null;
  private shipDown: ShipDownPanel | null = null;
  private display: ConsoleDisplay | null = null;
  private ceremony: RankCeremony | null = null;
  /** Something was bought between levels: the next one starts from the hangar's records. */
  private bought = false;
  private moment!: MomentTitle;
  private revives!: ReviveIcons;
  private zoom!: ZoomButton;
  private toast!: Toast;
  /** The player is on the way out; the failure screen must not open. */
  private leaving = false;
  private failLatch = 0;
  private specials!: SpecialButtons;
  private supplyButtons: MetalButton[] = [];
  private tutor: BattleTutor | null = null;
  private supplyShown = -1;
  private supplyUrge!: Phaser.GameObjects.Graphics;

  constructor() {
    super('hud');
  }

  create(session: BattleSession): void {
    this.session = session;
    this.overlay = null;
    this.overlayKind = null;
    this.refit = null;
    this.bought = false;
    this.shipDown = null;
    this.display = null;
    this.ceremony = null;
    this.leaving = false;
    this.input.enabled = true;
    this.failLatch = 0;
    this.supplyButtons = [];
    this.supplyShown = -1;
    this.input.addPointer(3);
    this.supplyUrge = this.add.graphics().setDepth(HUD_DEPTH.controls - 1);
    const world = session.world;

    this.pointers = new EdgePointers(this, HUD_DEPTH.pointers);
    this.joystick = new VirtualJoystick(this, HUD_DEPTH.controls);
    this.fire = new FireButton(this, HUD_DEPTH.controls, () => ({
      charge: world.player.charge, cooldown: Math.max(0, world.player.heavyCooldown), offline: Math.max(0, world.player.jam), name: world.player.def.heavy.name,
    }));
    this.command = new CommandMenu(this, world, HUD_DEPTH.controls);
    this.specials = new SpecialButtons(this, world, HUD_DEPTH.controls);
    session.input.add(this.joystick);
    session.input.add(this.fire);

    const text = (size: number, color: string = COLORS.uiText) => this.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${size}px`, color }).setDepth(HUD_DEPTH.panels);
    this.hull = this.add.graphics().setDepth(HUD_DEPTH.panels);
    this.shipLabel = text(24);
    this.buffLabel = text(20, COLORS.warn);
    this.orderLabel = text(17, COLORS.uiDim);
    this.orderDone = false;
    this.levelLabel = text(24).setOrigin(1, 0).setAlign('right');
    this.signalText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '64px', color: COLORS.warn, align: 'center' })
      .setOrigin(0.5).setDepth(HUD_DEPTH.overlay).setVisible(false);
    this.pauseBtn = this.add.text(0, 0, 'II', { fontFamily: FONT, fontSize: '44px', color: COLORS.uiText })
      .setOrigin(0.5).setDepth(HUD_DEPTH.controls).setPadding(24).setInteractive({ useHandCursor: true });
    this.pauseBtn.on('pointerup', () => this.openPause());

    this.revives = new ReviveIcons(this, HUD_DEPTH.panels);
    this.zoom = new ZoomButton(this, HUD_DEPTH.controls, () => session.profile.settings.closeView, () => this.toggleZoom());
    this.toast = new Toast(this, 60, HUD_DEPTH.overlay + 10);

    this.moment = new MomentTitle(this, HUD_DEPTH.overlay - 1);
    this.input.on('pointerdown', () => {
      if (!this.moment.skippable) return;
      this.moment.hide();
      session.skipMoment();
    });
    this.comm = new CommPanel(this, HUD_DEPTH.panels);
    const bus = world.bus;
    const offs = [
      bus.on('comm', (m) => this.comm.say(m.text, m.priority === 'alert')),
      bus.on('shipLost', (e) => {
        const ship = world.ships.find((s) => s.id === e.id);
        if (ship) this.toast.show(`SIGNAL LOST. ${ship.def.name.toUpperCase()} IS GONE.`, false);
      }),
      bus.on('moment', (e) => this.moment.show(e.title, e.note, e.seconds)),
      bus.on('levelComplete', () => this.time.delayedCall(200, () => this.showResults())),
    ];
    this.events.once('shutdown', () => offs.forEach((off) => off()));
    this.input.keyboard?.on('keydown-ESC', () => (this.overlayKind === 'pause' ? this.closePause() : this.openPause()));
    this.input.keyboard?.on('keydown-Z', () => {
      if (!this.overlayKind) this.zoom.toggle();
    });

    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
    this.layout();
    if (session.flyIn) this.cameras.main.fadeIn(520, ...LAUNCH_LIGHT);
    else openDoors(this);
    this.startTutor();
  }

  /** The Commander: training range on the recruit's first launch, the squad lesson once they have a wingman. */
  private startTutor(): void {
    const { world, profile, store } = this.session;
    this.tutor = null;
    const t = profile.tutorial;
    const skipAll = () => {
      profile.tutorial = { ...profile.tutorial, step: DONE, squadLesson: true };
      store.save(profile);
    };
    if (world.training) {
      this.tutor = new BattleTutor(this, world, 'training', () => undefined, skipAll);
    } else if (t.step === DONE && !t.squadLesson && world.ships.length > 1) {
      this.tutor = new BattleTutor(this, world, 'squad', () => {
        t.squadLesson = true;
        store.save(profile);
      }, skipAll);
    }
    this.events.once('shutdown', () => this.tutor?.destroy());
  }

  /** Called by the platform layer when the app is backgrounded. */
  pauseFromSystem(): void {
    this.session.checkpoint();
    this.openPause();
  }

  /** Android back button. Returns 'exit' only when there's nothing left to close. */
  handleBack(): 'exit' | 'handled' {
    if (this.overlayKind === 'pause') this.closePause();
    else if (!this.overlayKind) this.openPause();
    else if (this.display && this.input.enabled) this.exitTo('menu');
    return 'handled';
  }

  override update(time: number, deltaMs: number): void {
    const t = time / 1000;
    const dt = deltaMs / 1000;
    const { world, camera } = this.session;
    const { width, height } = this.scale;

    this.comm.update(dt);
    if (!this.session.paused && !this.overlayKind) this.tutor?.update(dt);
    this.fire.update(t);
    this.specials.update(t);
    this.command.update(t);
    this.pointers.draw(world, camera.worldView, width, height);
    this.drawReadouts();
    this.syncSupply();
    this.urgeSupply(t);

    const s = world.signal.secondsLeft;
    this.signalText.setVisible(s !== null && world.outcome === 'running');
    this.comm.hold(s !== null && world.outcome === 'running' ? 'RECONNECTING' : null);
    if (s !== null) this.signalText.setText(`SIGNAL LOST IN ${Math.ceil(s)}\nRETURN TO COMMS RANGE`);

    // Phase-driven UI.
    this.showRefit(world.level.phase === 'break');
    if (world.revive.decision && !this.overlayKind) this.showDecision();
    if (world.outcome === 'lost' && !this.overlayKind && !this.leaving) {
      this.failLatch += dt;
      if (this.failLatch > 0.9) this.showFailed();
    }
  }

  private layout(): void {
    const { width, height } = this.scale;
    this.joystick.layout(width, height);
    this.fire.layout(width, height);
    this.specials.layout(this.fire.x, this.fire.y);
    this.command.layout(width, height);
    this.comm.layout(width);
    this.shipLabel.setPosition(40, 26);
    this.buffLabel.setPosition(40, 126);
    this.orderLabel.setPosition(40, 97);
    this.levelLabel.setPosition(width - 120, 26);
    this.pauseBtn.setPosition(width - 60, 52);
    this.zoom.layout(width - 60, 140);
    this.revives.layout(width - 120, 88);
    this.signalText.setPosition(width / 2, height * 0.38);
    this.refit?.layout();
    this.supplyShown = -1;
    this.overlay?.setPosition(width / 2, height / 2);
    this.shipDown?.setPosition(width / 2, height / 2);
  }

  private drawReadouts(): void {
    const w = this.session.world;
    const p = w.player;
    drawHullBar(this.hull, p.hull / p.maxHull);

    this.shipLabel.setText(`${p.def.name.toUpperCase()}  ·  ${p.def.role.toUpperCase()}`);
    this.revives.set(w.training ? 0 : w.revive.freeLeft);
    const buffs = [...w.buffs].map(([kind, secs]) => `${POWERUPS[kind].glyph} ${Math.ceil(secs)}s`).join('   ');
    this.buffLabel.setText(buffs);
    this.drawOrder();

    const totalWaves = w.level.waves + (w.level.boss ? 1 : 0);
    this.levelLabel.setText(`LEVEL ${w.level.number}  ·  WAVE ${Math.min(w.wave.number, totalWaves)}/${totalWaves}`);
  }

  /** The picked order and how far along it is, in one quiet line under the hull bar. */
  private drawOrder(): void {
    const { world, profile } = this.session;
    if (world.training || world.level.phase === 'complete' || world.outcome !== 'running') return;
    const state = orderState(profile, factsOf(world), false);
    if (!state) return;
    const { order, value, done } = state;
    const count = order.atClear ? '' : `  ${Math.min(order.target, Math.floor(value))}/${order.target}`;
    this.orderLabel.setText(`${order.text}${done ? '  DONE' : count}`).setColor(done ? COLORS.comm : COLORS.uiDim);
    if (done && !this.orderDone) this.toast.show(`ORDER DONE   +${order.exp} EXP`);
    this.orderDone = done;
  }

  // ---------------------------------------------------------------- packed power-ups

  /** One button per packed power-up, in a row above FIRE and the specials. Rebuilt when the pack changes. */
  private syncSupply(): void {
    const w = this.session.world;
    const key = w.supply.length * 10 + (w.player.status === 'active' ? 1 : 0);
    if (key === this.supplyShown) return;
    this.supplyShown = key;
    this.supplyButtons.forEach((b) => b.destroy());
    this.supplyButtons = [];
    const { width, height } = this.scale;
    const fireX = width - Math.max(230, width * 0.11);
    w.supply.forEach((kind, i) => {
      const def = POWERUPS[kind];
      const b = new MetalButton(this, fireX - 120 + i * 120, height - 535, def.glyph, () => {
        w.useSupply(i);
      }, { width: 104, height: 70, fontSize: 26, accent: def.color });
      b.setDepth(HUD_DEPTH.controls);
      this.supplyButtons.push(b);
    });
  }

  /** Rings around the packed power-ups when the hull runs low. */
  private urgeSupply(t: number): void {
    const p = this.session.world.player;
    this.supplyUrge.clear();
    if (p.status !== 'active' || p.hull >= p.maxHull * HURRY || this.refit || this.overlayKind) return;
    const first = this.supplyButtons[0];
    if (!first) return;
    this.supplyUrge.setPosition(first.x, first.y);
    urge(this.supplyUrge, 46, t);
  }

  // ---------------------------------------------------------------- break / ADVANCE

  private showRefit(show: boolean): void {
    if (!show) {
      this.refit?.destroy();
      this.refit = null;
      return;
    }
    const { profile, store, world } = this.session;
    this.refit ??= new RefitPanel(this, profile, world, HUD_DEPTH.controls + 2, () => store.save(profile), (msg) => this.toast.show(msg, false, true));
    this.refit.refresh();
  }

  private toggleZoom(): void {
    const { profile, store } = this.session;
    profile.settings.closeView = !profile.settings.closeView;
    store.save(profile);
  }

  // ---------------------------------------------------------------- pause & settings

  private openPause(): void {
    if (this.overlayKind || this.leaving) return;
    this.session.setPaused(true);
    this.buildPause();
  }

  private buildPause(): void {
    const { profile, store, world } = this.session;
    const s = profile.settings;
    const mode = MODES[s.mode];
    const save = () => store.save(profile);
    const rebuild = () => {
      this.hideOverlay();
      this.buildPause();
    };
    const onOff = (v: boolean) => (v ? 'ON' : 'OFF');

    const left = -250;
    const right = 250;
    const items: Phaser.GameObjects.GameObject[] = [
      this.add.text(0, -330, 'PAUSED', { fontFamily: FONT, fontSize: '64px', color: COLORS.uiText }).setOrigin(0.5),
      new MetalButton(this, left, -200, 'RESUME', () => this.closePause(), { width: 440, accent: 0xffc21a }),
      new MetalButton(this, left, -100, 'RESTART LEVEL', () => this.quit(() => this.session.restart()), { width: 440 }),
      new MetalButton(this, left, 0, 'EXIT TO FLEET', () => this.exitTo('fleet'), { width: 440, fontSize: 26 }),
      new MetalButton(this, left, 100, 'EXIT TO MENU', () => this.exitTo('menu'), { width: 440, fontSize: 26, accent: 0x44556a }),
      new MetalButton(this, right, -200, `DIFFICULTY: ${mode.name.toUpperCase()}`, () => {
        s.mode = MODE_ORDER[(MODE_ORDER.indexOf(s.mode) + 1) % MODE_ORDER.length]!;
        world.director.setMode(s.mode);
        save();
        rebuild();
      }, { width: 440, fontSize: 24, accent: 0xffc21a }),
      new MetalButton(this, right, -100, `EMERGENCY CALLS: ${mode.emergency === 'never' ? 'OFF' : mode.emergencyToggle ? onOff(s.emergencyCalls) : 'ALWAYS'}`, () => {
        if (!mode.emergencyToggle) return;
        s.emergencyCalls = !s.emergencyCalls;
        world.emergencyCalls = s.emergencyCalls;
        save();
        rebuild();
      }, { width: 440, fontSize: 22 }),
      new MetalButton(this, right, 0, `KILL CAM: ${onOff(s.killCam)}`, () => {
        s.killCam = !s.killCam;
        save();
        rebuild();
      }, { width: 440, fontSize: 24 }),
      new MetalButton(this, right, 100, `HIT-STOP: ${onOff(s.hitStop)}`, () => {
        s.hitStop = !s.hitStop;
        save();
        rebuild();
      }, { width: 440, fontSize: 24 }),
      new MetalButton(this, right, 200, `SCREEN SHAKE: ${onOff(s.screenShake)}`, () => {
        s.screenShake = !s.screenShake;
        save();
        rebuild();
      }, { width: 440, fontSize: 24 }),
    ];
    const warning = world.training
      ? 'You can come back to the range any time from Settings.'
        : 'Leaving or restarting now counts as a loss: no rewards, and Alien Tech spent on revives is gone.';
    items.push(this.add.text(0, 310, `${mode.name}: ${mode.blurb}\n${warning}`, {
      fontFamily: FONT, fontSize: '17px', color: COLORS.uiDim, align: 'center', wordWrap: { width: 1100 },
    }).setOrigin(0.5));
    this.showPauseOverlay(items);
  }

  private closePause(): void {
    if (this.overlayKind !== 'pause') return;
    this.hideOverlay();
    this.session.setPaused(false);
  }

  // ---------------------------------------------------------------- ship down

  private showDecision(): void {
    this.overlayKind = 'decision';
    this.shipDown = new ShipDownPanel(this, this.session.world, HUD_DEPTH.overlay, () => {
      this.shipDown = null; // it takes itself down
      this.overlayKind = null;
      // Save what the revive cost now, so closing the game can't refund it.
      const { profile, store, world } = this.session;
      profile.tech = Math.max(0, Math.min(profile.tech, Math.round(world.tech)));
      store.save(profile);
    });
  }

  // ---------------------------------------------------------------- behind the blast doors

  /**
   * Doors slam shut, `build` sets the next screen up behind them, and they
   * open on it. Input is off while they move, so nothing is pressed twice.
   * `kind` is what the new screen counts as; without it the HUD would think
   * the fight is on again and open the pause menu or a second failure screen.
   */
  private throughDoors(kind: OverlayKind | null, build: () => (() => void) | void): void {
    this.input.enabled = false;
    const doors = new Doors(this, DOOR_DEPTH);
    doors.close(420, () => {
      this.clearStage();
      this.overlayKind = kind;
      const onOpen = build();
      doors.open(640, 220, () => {
        this.input.enabled = true;
        onOpen?.();
      });
    });
  }

  private clearStage(): void {
    this.hideOverlay();
    this.display?.destroy();
    this.display = null;
    this.ceremony?.destroy();
    this.ceremony = null;
    this.shipDown?.destroy();
    this.shipDown = null;
  }

  /** Plays the promotion or demotion this level caused (if any), then goes on. */
  private withCeremony(next: () => void): void {
    const change = this.session.world.result?.verdict.change;
    if (!change) {
      next();
      return;
    }
    this.throughDoors(change.kind === 'demoted' ? 'failed' : 'results', () => {
      const c = (this.ceremony = new RankCeremony(this, HUD_DEPTH.overlay, change, callsign(this.session.profile.pilot), next));
      return () => c.play();
    });
  }

  /** Leaves the battle: close the doors here, then let the next screen open them. */
  private closeAndRun(then: () => void): void {
    this.input.enabled = false;
    samples.fadeStage();
    new Doors(this, DOOR_DEPTH).close(360, then);
  }

  /** Exit or restart. Doing it mid-level gives the level up, which counts as a loss. */
  private quit(then: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    const { world } = this.session;
    const unfinished = !world.result;
    world.forfeit();
    this.session.commit();
    if (unfinished) this.withCeremony(() => this.closeAndRun(then));
    else this.closeAndRun(then);
  }

  private exitTo(to: 'menu' | 'fleet'): void {
    this.quit(() => this.session.leave(to));
  }

  // ---------------------------------------------------------------- results

  private stars(): number {
    const w = this.session.world;
    const hull = w.player.hull / w.player.maxHull;
    if (w.stats.revivesUsed === 0 && w.stats.shipsLost === 0 && hull > 0.5) return 3;
    if (w.stats.revivesUsed <= 1 && w.stats.shipsLost === 0) return 2;
    return 1;
  }

  private showResults(): void {
    if (this.session.world.training) {
      this.showTrainingDone();
      return;
    }
    this.overlayKind = 'results';
    music.play(null);
    sfx.levelCleared();
    this.withCeremony(() => this.openResults());
  }

  private openResults(): void {
    const { world } = this.session;
    this.showConsole({
      title: `LEVEL ${world.level.number} CLEARED`,
      good: true,
      stars: this.stars(),
      buttons: () => [
        { label: 'EXIT TO MENU', accent: 0x44556a, onClick: () => this.exitTo('menu') },
        { label: 'FLEET', accent: 0x38e8ff, onClick: () => this.exitTo('fleet') },
        { label: 'ADVANCE', primary: true, accent: 0xffc21a, sound: sfx.launch, onClick: () => this.advanceFromResults() },
      ],
    });
  }

  private showConsole(o: Omit<ResultsOptions, 'buttons'> & { buttons: () => ResultsButton[] }): void {
    this.throughDoors(o.good ? 'results' : 'failed', () => {
      const screen = (this.display = new ConsoleDisplay(this, HUD_DEPTH.overlay, o.good ? 0x2fd6a4 : 0xd6483f));
      fillResults(this, screen, this.session.world, this.session.profile, { ...o, buttons: o.buttons(), order: this.session.order });
      return () => screen.boot(() => this.advise(o.good));
    });
  }

  /**
   * What would help most, in front of everything, once the figures have been
   * read out: after every lost level, and after a won one if the next needs it.
   */
  private advise(won: boolean): void {
    const { profile, store, world } = this.session;
    if (world.training || !this.display || (won && !urgent(profile))) return;
    const advice = adviceFor(profile);
    if (!advice) return;
    showAdvice(this, advice, {
      profile, depth: HUD_DEPTH.overlay + 20,
      onDone: () => {
        this.bought = true;
        store.save(profile);
      },
    });
  }

  /** End of the training range: straight back to the Fleet with the Commander's debrief. */
  private showTrainingDone(): void {
    music.play(null);
    sfx.levelCleared();
    this.tutor?.destroy();
    this.tutor = null;
    const { profile, store } = this.session;
    this.showConsole({
      title: 'TRAINING COMPLETE',
      good: true,
      stars: null,
      buttons: () => [{
        label: 'CONTINUE',
        accent: 0xffc21a,
        onClick: () => {
          if (profile.tutorial.step === TRAINING_STEP) profile.tutorial.step = nextStep(TRAINING_STEP);
          store.save(profile);
          this.exitTo('menu');
        },
      }],
    });
  }

  private advanceFromResults(): void {
    if (this.bought) {
      this.quit(() => this.session.restart());
      return;
    }
    samples.fadeStage();
    this.throughDoors(null, () => {
      this.session.world.advance();
    });
  }

  private showFailed(): void {
    this.overlayKind = 'failed';
    music.play(null);
    if (!this.session.world.result?.verdict.change) sfx.defeatSting();
    this.withCeremony(() => this.openFailed());
  }

  private openFailed(): void {
    const { world, profile } = this.session;
    // Only said when it's true: most of the level was behind them.
    const close = world.wave.number >= world.level.waves - 1;
    this.showConsole({
      title: `LEVEL ${world.level.number}: ${close ? 'SO CLOSE' : 'ONCE MORE'}`,
      good: false,
      stars: null,
      buttons: () => [
        { label: 'EXIT TO MENU', accent: 0x44556a, onClick: () => this.exitTo('menu') },
        { label: 'FLEET', accent: 0x38e8ff, onClick: () => this.exitTo('fleet') },
        {
          label: 'AGAIN',
          primary: true,
          sound: sfx.launch,
          accent: 0xffc21a,
          // Always flies: the deck crew sees to it that there is a ship (meta/fleet.ts).
          onClick: () => this.quit(() => {
            readyToFly(profile);
            this.session.store.save(profile);
            this.session.restart();
          }),
        },
      ],
    });
  }

  // ---------------------------------------------------------------- overlay plumbing

  private showPauseOverlay(items: Phaser.GameObjects.GameObject[]): void {
    const { width, height } = this.scale;
    const dim = this.add.rectangle(0, 0, width * 2, height * 2, 0x02040a, 0.72).setInteractive();
    this.overlay = this.add.container(width / 2, height / 2, [dim, ...items]).setDepth(HUD_DEPTH.overlay).setAlpha(0);
    this.overlayKind = 'pause';
    this.tweens.add({ targets: this.overlay, alpha: 1, duration: 220 });
  }

  private hideOverlay(): void {
    this.overlay?.destroy();
    this.overlay = null;
    this.overlayKind = null;
  }
}
